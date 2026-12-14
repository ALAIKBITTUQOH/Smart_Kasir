import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { notifyAdmins } from "@/services/notification.service";

export const createPurchaseSchema = z.object({
  supplierId: z.string().uuid("Supplier tidak valid"),
  invoiceNumber: z.string().trim().min(3, "No. faktur wajib diisi").max(60),
  notes: z.string().trim().max(300).optional(),
  items: z
    .array(
      z.object({
        productId: z.string().uuid("Produk tidak valid"),
        unitId: z.string().uuid("Satuan beli tidak valid"),
        conversionFactor: z.number().positive("Faktor konversi harus > 0").default(1),
        qty: z.number().positive("Kuantitas beli harus > 0"),
        unitCost: z.number().positive("Harga beli satuan harus > 0"),
        batchNumber: z.string().trim().min(2, "Nomor batch wajib diisi").max(60),
        expiryDate: z.string().optional().nullable(),
      })
    )
    .min(1, "Minimal 1 item pembelian harus diisi"),
});

export type CreatePurchaseInput = z.infer<typeof createPurchaseSchema>;

export async function receiveSupplierPurchase(
  rawInput: CreatePurchaseInput,
  adminUserId: string
) {
  const parsed = createPurchaseSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Data pembelian tidak valid.");
  }
  const input = parsed.data;

  return prisma.$transaction(async (tx) => {
    const existingInvoice = await tx.purchase.findUnique({
      where: { invoiceNumber: input.invoiceNumber },
    });
    if (existingInvoice) {
      throw new Error("Nomor faktur pembelian sudah terdaftar.");
    }

    let totalAmount = new Prisma.Decimal(0);
    const preparedItems = input.items.map((item) => {
      const qtyDec = new Prisma.Decimal(item.qty).toDecimalPlaces(3);
      const convDec = new Prisma.Decimal(item.conversionFactor).toDecimalPlaces(3);
      const baseQty = qtyDec.mul(convDec).toDecimalPlaces(3);
      const unitCostDec = new Prisma.Decimal(item.unitCost).toDecimalPlaces(2);
      const subtotal = qtyDec
        .mul(unitCostDec)
        .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
      const unitCostPerBase = unitCostDec
        .div(convDec)
        .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);

      totalAmount = totalAmount.add(subtotal);

      return {
        ...item,
        qtyDec,
        convDec,
        baseQty,
        unitCostDec,
        subtotal,
        unitCostPerBase,
      };
    });

    const purchase = await tx.purchase.create({
      data: {
        supplierId: input.supplierId,
        createdById: adminUserId,
        invoiceNumber: input.invoiceNumber,
        status: "RECEIVED",
        totalAmount,
        notes: input.notes ?? null,
        receivedAt: new Date(),
      },
    });

    for (const item of preparedItems) {
      const product = await tx.product.findUniqueOrThrow({
        where: { id: item.productId },
      });

      const oldStock = Prisma.Decimal.max(
        new Prisma.Decimal(0),
        new Prisma.Decimal(product.currentStock)
      );
      const oldCost = new Prisma.Decimal(product.avgCostPrice);
      const newStock = new Prisma.Decimal(product.currentStock).add(item.baseQty);
      const denom = oldStock.add(item.baseQty);
      const newAvgCost = denom.gt(0)
        ? oldStock
            .mul(oldCost)
            .add(item.baseQty.mul(item.unitCostPerBase))
            .div(denom)
            .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP)
        : item.unitCostPerBase;

      const purchaseItem = await tx.purchaseItem.create({
        data: {
          purchaseId: purchase.id,
          productId: item.productId,
          unitId: item.unitId,
          batchNumber: item.batchNumber,
          expiryDate: item.expiryDate ? new Date(item.expiryDate) : null,
          qty: item.qtyDec,
          conversionFactor: item.convDec,
          baseQty: item.baseQty,
          unitCost: item.unitCostDec,
          subtotal: item.subtotal,
        },
      });

      await tx.stockBatch.create({
        data: {
          productId: item.productId,
          purchaseItemId: purchaseItem.id,
          batchNumber: item.batchNumber,
          expiryDate: item.expiryDate ? new Date(item.expiryDate) : null,
          initialQty: item.baseQty,
          remainingQty: item.baseQty,
          unitCostPerBase: item.unitCostPerBase,
        },
      });

      await tx.product.update({
        where: { id: item.productId },
        data: {
          currentStock: newStock,
          avgCostPrice: newAvgCost,
        },
      });

      await tx.stockMovement.create({
        data: {
          productId: item.productId,
          createdById: adminUserId,
          movementType: "IN_PURCHASE",
          qtyChange: item.baseQty,
          stockBefore: new Prisma.Decimal(product.currentStock),
          stockAfter: newStock,
          referenceType: "PURCHASE",
          referenceId: purchase.id,
          note: `Pembelian ${input.invoiceNumber} (Batch ${item.batchNumber})`,
        },
      });
    }

    await tx.auditLog.create({
      data: {
        userId: adminUserId,
        action: "PURCHASE_RECEIVED",
        entityType: "PURCHASE",
        entityId: purchase.id,
        newValues: {
          invoiceNumber: purchase.invoiceNumber,
          totalAmount: totalAmount.toString(),
        },
      },
    });

    await notifyAdmins(
      {
        type: "PURCHASE_RECEIVED",
        title: "Pembelian Barang Berhasil",
        message: `Faktur ${purchase.invoiceNumber} (${preparedItems.length} item) senilai Rp ${Number(totalAmount).toLocaleString("id-ID")} telah diterima.`,
        link: "/purchases",
        entityType: "PURCHASE",
        entityId: purchase.id,
      },
      { db: tx }
    );

    return purchase;
  });
}

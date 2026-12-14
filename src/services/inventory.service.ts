import { randomBytes } from "node:crypto";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { notifyLowStockIfNeeded } from "@/services/notification.service";

export const stockOpnameSchema = z.object({
  productId: z.string().uuid("Produk tidak valid"),
  physicalStock: z.number().min(0, "Stok fisik tidak boleh negatif"),
  note: z.string().trim().min(3, "Alasan penyesuaian/opname wajib diisi").max(300),
});

export async function recordStockOpname(
  rawInput: z.infer<typeof stockOpnameSchema>,
  adminUserId: string
) {
  const parsed = stockOpnameSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Data opname tidak valid.");
  }
  const { productId, physicalStock, note } = parsed.data;

  return prisma.$transaction(async (tx) => {
    const product = await tx.product.findUniqueOrThrow({
      where: { id: productId },
    });

    const systemStock = new Prisma.Decimal(product.currentStock);
    const physicalDec = new Prisma.Decimal(physicalStock).toDecimalPlaces(3);
    const diff = physicalDec.sub(systemStock).toDecimalPlaces(3);

    const opnameNumber = `OPN-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${randomBytes(2).toString("hex").toUpperCase()}`;

    const opname = await tx.stockOpname.create({
      data: {
        opnameNumber,
        createdById: adminUserId,
        approvedById: adminUserId,
        status: "APPROVED",
        notes: note,
        approvedAt: new Date(),
        items: {
          create: {
            productId,
            systemStock,
            physicalStock: physicalDec,
            difference: diff,
            note,
          },
        },
      },
    });

    if (!diff.eq(0)) {
      await tx.product.update({
        where: { id: productId },
        data: { currentStock: physicalDec },
      });

      if (diff.lt(0)) {
        // Kurangi batch aktif secara FEFO/FIFO jika selisih negatif
        let toDeduct = diff.abs();
        const batches = await tx.stockBatch.findMany({
          where: { productId, remainingQty: { gt: 0 } },
          orderBy: [{ expiryDate: "asc" }, { receivedAt: "asc" }],
        });
        for (const batch of batches) {
          if (toDeduct.lte(0)) break;
          const avail = new Prisma.Decimal(batch.remainingQty);
          const take = Prisma.Decimal.min(avail, toDeduct);
          await tx.stockBatch.update({
            where: { id: batch.id },
            data: { remainingQty: avail.sub(take) },
          });
          toDeduct = toDeduct.sub(take);
        }
      } else {
        // Tambah batch penyesuaian jika selisih positif
        await tx.stockBatch.create({
          data: {
            productId,
            batchNumber: `OPN-${opnameNumber}`,
            initialQty: diff,
            remainingQty: diff,
            unitCostPerBase: product.avgCostPrice,
          },
        });
      }

      await tx.stockMovement.create({
        data: {
          productId,
          createdById: adminUserId,
          movementType: diff.gt(0) ? "OPNAME_IN" : "OPNAME_OUT",
          qtyChange: diff,
          stockBefore: systemStock,
          stockAfter: physicalDec,
          referenceType: "OPNAME",
          referenceId: opname.id,
          note: `${opnameNumber}: ${note}`,
        },
      });

      if (diff.lt(0)) {
        await notifyLowStockIfNeeded([productId], tx);
      }
    }

    await tx.auditLog.create({
      data: {
        userId: adminUserId,
        action: "STOCK_OPNAME_APPROVED",
        entityType: "STOCK_OPNAME",
        entityId: opname.id,
        newValues: {
          opnameNumber,
          systemStock: systemStock.toString(),
          physicalStock: physicalDec.toString(),
        },
      },
    });

    return opname;
  });
}

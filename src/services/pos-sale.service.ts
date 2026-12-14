import { randomBytes } from "node:crypto";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import {
  notifyAdmins,
  notifyLowStockIfNeeded,
} from "@/services/notification.service";

export class PosServiceError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const posCheckoutSchema = z.object({
  idempotencyKey: z.string().uuid("idempotencyKey harus berformat UUID"),
  shiftId: z.string().uuid("shiftId harus berformat UUID").optional(),
  customerId: z.string().uuid().optional().nullable(),
  dueDate: z.string().optional().nullable(),
  discountAmount: z.number().min(0, "Diskon tidak boleh negatif").default(0),
  paymentMethod: z
    .enum(["CASH", "QRIS", "TRANSFER", "DEBIT", "CREDIT_TEMPO"])
    .default("CASH"),
  paidAmount: z.number().min(0, "Nominal bayar tidak boleh negatif"),
  items: z
    .array(
      z.object({
        productUnitId: z.string().uuid("productUnitId tidak valid"),
        qty: z.number().positive("Kuantitas harus lebih dari 0"),
      })
    )
    .min(1, "Keranjang belanja tidak boleh kosong"),
});

export type PosCheckoutInput = z.infer<typeof posCheckoutSchema>;

function generateInvoiceNumber(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
    .format(now)
    .replace(/-/g, "");
  const suffix = randomBytes(3).toString("hex").toUpperCase();
  return `INV-${parts}-${suffix}`;
}

export async function processPosSale(
  rawInput: PosCheckoutInput,
  cashierUserId: string
) {
  const parsed = posCheckoutSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new PosServiceError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Payload transaksi tidak valid."
    );
  }
  const input = parsed.data;

  // Gabungkan item duplikat dengan productUnitId yang sama
  const mergedQtyMap = new Map<string, Prisma.Decimal>();
  for (const item of input.items) {
    const prev = mergedQtyMap.get(item.productUnitId) ?? new Prisma.Decimal(0);
    mergedQtyMap.set(
      item.productUnitId,
      prev.add(new Prisma.Decimal(item.qty)).toDecimalPlaces(3)
    );
  }
  const uniqueUnitIds = Array.from(mergedQtyMap.keys());

  return prisma.$transaction(
    async (tx) => {
      // 1. Cek idempotencyKey agar transaksi ganda tidak pernah terjadi
      const existingSale = await tx.sale.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
        include: {
          items: true,
          payments: true,
        },
      });
      if (existingSale) {
        return { sale: existingSale, idempotentReplay: true };
      }

      // 2. Validasi shift kasir aktif (OPEN)
      const shift = input.shiftId
        ? await tx.cashierShift.findFirst({
            where: {
              id: input.shiftId,
              userId: cashierUserId,
              status: "OPEN",
            },
          })
        : await tx.cashierShift.findFirst({
            where: {
              userId: cashierUserId,
              status: "OPEN",
            },
            orderBy: { openedAt: "desc" },
          });

      if (!shift) {
        throw new PosServiceError(
          400,
          "SHIFT_NOT_OPEN",
          "Tidak ada shift kasir aktif. Buka shift terlebih dahulu sebelum memproses transaksi."
        );
      }

      // 3. Ambil data produk & satuan resmi dari database (jangan percaya harga dari browser)
      const productUnits = await tx.productUnit.findMany({
        where: {
          id: { in: uniqueUnitIds },
          isActive: true,
        },
        include: {
          unit: true,
          product: {
            include: {
              baseUnit: true,
            },
          },
        },
      });

      if (productUnits.length !== uniqueUnitIds.length) {
        throw new PosServiceError(
          404,
          "PRODUCT_UNIT_NOT_FOUND",
          "Satu atau lebih produk/satuan tidak ditemukan atau tidak aktif."
        );
      }

      const unitMap = new Map(productUnits.map((pu) => [pu.id, pu]));

      // 4. Hitung harga server, subtotal, dan baseQty
      let subtotal = new Prisma.Decimal(0);
      const preparedLines = uniqueUnitIds.map((unitId) => {
        const pu = unitMap.get(unitId)!;
        if (!pu.product.isActive) {
          throw new PosServiceError(
            400,
            "PRODUCT_INACTIVE",
            `Produk "${pu.product.name}" sedang dinonaktifkan.`
          );
        }

        const qty = mergedQtyMap.get(unitId)!;
        if (!pu.product.isWeighable && !qty.isInteger()) {
          throw new PosServiceError(
            400,
            "DECIMAL_NOT_ALLOWED",
            `Produk "${pu.product.name}" harus menggunakan kuantitas bilangan bulat.`
          );
        }

        const useWholesale =
          pu.wholesalePrice !== null &&
          pu.wholesaleMinQty !== null &&
          qty.gte(pu.wholesaleMinQty);

        const unitPrice = new Prisma.Decimal(
          useWholesale ? pu.wholesalePrice! : pu.sellPrice
        ).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);

        const lineSubtotal = unitPrice
          .mul(qty)
          .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);

        const conversionFactor = new Prisma.Decimal(pu.conversionFactor);
        const baseQty = qty
          .mul(conversionFactor)
          .toDecimalPlaces(3, Prisma.Decimal.ROUND_HALF_UP);

        subtotal = subtotal.add(lineSubtotal);

        return {
          pu,
          product: pu.product,
          qty,
          conversionFactor,
          baseQty,
          unitPrice,
          lineSubtotal,
        };
      });

      // 5. Validasi diskon & total pembayaran
      const discountAmount = new Prisma.Decimal(input.discountAmount).toDecimalPlaces(
        2,
        Prisma.Decimal.ROUND_HALF_UP
      );
      if (discountAmount.gt(subtotal)) {
        throw new PosServiceError(
          400,
          "INVALID_DISCOUNT",
          "Diskon transaksi tidak boleh melebihi subtotal belanja."
        );
      }

      const totalAmount = subtotal
        .sub(discountAmount)
        .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);

      const inputPaid = new Prisma.Decimal(input.paidAmount).toDecimalPlaces(
        2,
        Prisma.Decimal.ROUND_HALF_UP
      );

      let paidAmount = inputPaid;
      let changeAmount = new Prisma.Decimal(0);
      let remainingDebt = new Prisma.Decimal(0);
      let paymentStatus: "PAID" | "PARTIAL" | "UNPAID" = "PAID";

      if (input.paymentMethod === "CASH") {
        if (inputPaid.lt(totalAmount)) {
          throw new PosServiceError(
            400,
            "INSUFFICIENT_PAYMENT",
            "Uang tunai yang dibayarkan kurang dari total tagihan."
          );
        }
        changeAmount = inputPaid
          .sub(totalAmount)
          .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
      } else if (input.paymentMethod === "CREDIT_TEMPO") {
        if (!input.customerId) {
          throw new PosServiceError(
            400,
            "CUSTOMER_REQUIRED",
            "Pelanggan wajib dipilih untuk transaksi tempo/kasbon."
          );
        }
        const customer = await tx.customer.findUnique({
          where: { id: input.customerId },
        });
        if (!customer || !customer.isActive) {
          throw new PosServiceError(
            404,
            "CUSTOMER_NOT_FOUND",
            "Data pelanggan tidak ditemukan atau nonaktif."
          );
        }
        remainingDebt = Prisma.Decimal.max(
          new Prisma.Decimal(0),
          totalAmount.sub(inputPaid)
        ).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);

        const nextDebt = new Prisma.Decimal(customer.currentDebt).add(remainingDebt);
        if (nextDebt.gt(customer.creditLimit)) {
          throw new PosServiceError(
            400,
            "CREDIT_LIMIT_EXCEEDED",
            `Plafon kasbon pelanggan "${customer.name}" tidak mencukupi.`
          );
        }

        paymentStatus = remainingDebt.eq(0)
          ? "PAID"
          : inputPaid.gt(0)
          ? "PARTIAL"
          : "UNPAID";

        if (remainingDebt.gt(0)) {
          await tx.customer.update({
            where: { id: customer.id },
            data: { currentDebt: nextDebt },
          });
        }
      } else {
        paidAmount = totalAmount;
      }

      // 6. Kurangi stok secara atomik (cegah stok negatif) + alokasi batch FIFO/FEFO
      const sortedLines = [...preparedLines].sort((a, b) =>
        a.product.id.localeCompare(b.product.id)
      );

      const receiptNumber = generateInvoiceNumber();
      const sale = await tx.sale.create({
        data: {
          idempotencyKey: input.idempotencyKey,
          receiptNumber,
          shiftId: shift.id,
          cashierId: cashierUserId,
          customerId: input.customerId ?? null,
          subtotal,
          discountAmount,
          totalAmount,
          paidAmount,
          remainingDebt,
          changeAmount,
          paymentStatus,
          status: "COMPLETED",
          dueDate: input.dueDate ? new Date(input.dueDate) : null,
        },
      });

      const createdItems = [];

      for (const line of sortedLines) {
        const updatedRows = await tx.$queryRaw<
          Array<{ current_stock: Prisma.Decimal }>
        >`
          UPDATE "products"
          SET "current_stock" = "current_stock" - ${line.baseQty.toFixed(3)}::decimal,
              "updated_at" = NOW()
          WHERE "id" = ${line.product.id}::uuid
            AND "current_stock" >= ${line.baseQty.toFixed(3)}::decimal
          RETURNING "current_stock"
        `;

        if (updatedRows.length === 0) {
          throw new PosServiceError(
            409,
            "INSUFFICIENT_STOCK",
            `Stok "${line.product.name}" tidak mencukupi untuk kuantitas yang diminta.`
          );
        }

        const stockAfter = new Prisma.Decimal(updatedRows[0].current_stock);
        const stockBefore = stockAfter.add(line.baseQty);

        // Alokasi batch FIFO/FEFO
        const batches = await tx.stockBatch.findMany({
          where: {
            productId: line.product.id,
            remainingQty: { gt: 0 },
          },
          orderBy: [{ expiryDate: "asc" }, { receivedAt: "asc" }],
        });

        let remainingToAllocate = line.baseQty;
        let totalBatchCost = new Prisma.Decimal(0);
        const batchDeductions: Array<{
          batchId: string;
          qtyDeducted: Prisma.Decimal;
          unitCostAtSale: Prisma.Decimal;
        }> = [];

        for (const batch of batches) {
          if (remainingToAllocate.lte(0)) break;
          const available = new Prisma.Decimal(batch.remainingQty);
          const take = Prisma.Decimal.min(available, remainingToAllocate);
          if (take.lte(0)) continue;

          await tx.stockBatch.update({
            where: { id: batch.id },
            data: {
              remainingQty: available.sub(take),
            },
          });

          const batchCost = new Prisma.Decimal(batch.unitCostPerBase);
          totalBatchCost = totalBatchCost.add(take.mul(batchCost));
          batchDeductions.push({
            batchId: batch.id,
            qtyDeducted: take,
            unitCostAtSale: batchCost,
          });
          remainingToAllocate = remainingToAllocate.sub(take);
        }

        // Jika masih ada sisa tanpa batch (mis. stok awal manual), gunakan avgCostPrice produk
        if (remainingToAllocate.gt(0)) {
          totalBatchCost = totalBatchCost.add(
            remainingToAllocate.mul(new Prisma.Decimal(line.product.avgCostPrice))
          );
        }

        const costPriceSnapshot = line.baseQty.gt(0)
          ? totalBatchCost
              .div(line.baseQty)
              .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP)
          : new Prisma.Decimal(line.product.avgCostPrice);

        const saleItem = await tx.saleItem.create({
          data: {
            saleId: sale.id,
            productId: line.product.id,
            productUnitId: line.pu.id,
            productNameSnapshot: line.product.name,
            unitNameSnapshot: line.pu.unit.name,
            qty: line.qty,
            conversionFactor: line.conversionFactor,
            baseQty: line.baseQty,
            unitPrice: line.unitPrice,
            costPriceSnapshot,
            discountAmount: new Prisma.Decimal(0),
            subtotal: line.lineSubtotal,
          },
        });

        if (batchDeductions.length > 0) {
          await tx.saleItemBatch.createMany({
            data: batchDeductions.map((bd) => ({
              saleItemId: saleItem.id,
              batchId: bd.batchId,
              qtyDeducted: bd.qtyDeducted,
              unitCostAtSale: bd.unitCostAtSale,
            })),
          });
        }

        await tx.stockMovement.create({
          data: {
            productId: line.product.id,
            createdById: cashierUserId,
            movementType: "OUT_SALE",
            qtyChange: line.baseQty.negated(),
            stockBefore,
            stockAfter,
            referenceType: "SALE",
            referenceId: sale.id,
            note: `Penjualan ${receiptNumber}`,
          },
        });

        createdItems.push(saleItem);
      }

      // 7. Catat pembayaran pada tabel `payments`
      const cashRecorded =
        input.paymentMethod === "CASH"
          ? totalAmount
          : input.paymentMethod === "CREDIT_TEMPO"
          ? paidAmount
          : totalAmount;

      const payment = await tx.payment.create({
        data: {
          saleId: sale.id,
          method: input.paymentMethod,
          amount: cashRecorded,
        },
      });

      // 8. Perbarui kas yang diharapkan di shift kasir jika ada uang tunai masuk
      if (input.paymentMethod === "CASH" || (input.paymentMethod === "CREDIT_TEMPO" && paidAmount.gt(0))) {
        await tx.cashierShift.update({
          where: { id: shift.id },
          data: {
            expectedCash: {
              increment: cashRecorded,
            },
          },
        });
      }

      await tx.auditLog.create({
        data: {
          userId: cashierUserId,
          action: "SALE_COMPLETED",
          entityType: "SALE",
          entityId: sale.id,
          newValues: {
            receiptNumber,
            totalAmount: totalAmount.toString(),
            paymentMethod: input.paymentMethod,
          },
        },
      });

      await notifyAdmins(
        {
          type: "SALE_COMPLETED",
          title: "Transaksi Penjualan Berhasil",
          message: `Struk ${receiptNumber} senilai Rp ${Number(totalAmount).toLocaleString("id-ID")} (${input.paymentMethod}) selesai diproses.`,
          link: "/transactions",
          entityType: "SALE",
          entityId: sale.id,
        },
        { db: tx }
      );

      await notifyLowStockIfNeeded(
        createdItems.map((item) => item.productId),
        tx
      );

      return {
        sale: {
          ...sale,
          items: createdItems,
          payments: [payment],
        },
        idempotentReplay: false,
      };
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
      maxWait: 5000,
      timeout: 15000,
    }
  );
}

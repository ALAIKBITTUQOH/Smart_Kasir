import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { after, before } from "node:test";
import { prisma } from "../src/lib/prisma";
import { PosServiceError, processPosSale } from "../src/services/pos-sale.service";

let testCashierId: string;
let testShiftId: string;
let testCategoryId: string;
let testUnitId: string;
let testProductId: string;
let testProductUnitId: string;
let testBatchId: string;

before(async () => {
  const cashier = await prisma.user.findUniqueOrThrow({
    where: { username: "kasir1" },
  });
  testCashierId = cashier.id;

  const category = await prisma.category.findFirstOrThrow();
  testCategoryId = category.id;

  const unit = await prisma.unit.findUniqueOrThrow({ where: { code: "kg" } });
  testUnitId = unit.id;

  const shift = await prisma.cashierShift.create({
    data: {
      userId: testCashierId,
      openingCash: "100000.00",
      expectedCash: "100000.00",
      status: "OPEN",
      notes: "Test shift untuk pengujian transaksi POS",
    },
  });
  testShiftId = shift.id;

  const product = await prisma.product.create({
    data: {
      sku: `TEST-POS-${Date.now()}`,
      name: "Beras Uji Transaksi POS",
      categoryId: testCategoryId,
      baseUnitId: testUnitId,
      currentStock: "10.000",
      minStock: "2.000",
      avgCostPrice: "12000.00",
      isWeighable: true,
    },
  });
  testProductId = product.id;

  const pu = await prisma.productUnit.create({
    data: {
      productId: testProductId,
      unitId: testUnitId,
      barcode: `999${Date.now()}`,
      conversionFactor: "1.000",
      sellPrice: "15000.00",
      wholesalePrice: "14000.00",
      wholesaleMinQty: "5.000",
      isDefaultSale: true,
    },
  });
  testProductUnitId = pu.id;

  const batch = await prisma.stockBatch.create({
    data: {
      productId: testProductId,
      batchNumber: `BCH-TEST-${Date.now()}`,
      expiryDate: new Date("2027-12-31"),
      initialQty: "10.000",
      remainingQty: "10.000",
      unitCostPerBase: "12500.00",
    },
  });
  testBatchId = batch.id;
});

after(async () => {
  // Bersihkan data uji secara berurutan agar database tetap rapi
  const sales = await prisma.sale.findMany({
    where: { shiftId: testShiftId },
    select: { id: true },
  });
  const saleIds = sales.map((s) => s.id);

  if (saleIds.length > 0) {
    const saleItems = await prisma.saleItem.findMany({
      where: { saleId: { in: saleIds } },
      select: { id: true },
    });
    const saleItemIds = saleItems.map((i) => i.id);
    if (saleItemIds.length > 0) {
      await prisma.saleItemBatch.deleteMany({
        where: { saleItemId: { in: saleItemIds } },
      });
    }
    await prisma.payment.deleteMany({ where: { saleId: { in: saleIds } } });
    await prisma.saleItem.deleteMany({ where: { saleId: { in: saleIds } } });
    await prisma.sale.deleteMany({ where: { id: { in: saleIds } } });
  }

  await prisma.stockMovement.deleteMany({ where: { productId: testProductId } });
  await prisma.stockBatch.deleteMany({ where: { id: testBatchId } });
  await prisma.productUnit.deleteMany({ where: { id: testProductUnitId } });
  await prisma.product.deleteMany({ where: { id: testProductId } });
  await prisma.cashierShift.deleteMany({ where: { id: testShiftId } });
  await prisma.$disconnect();
});

test("1. Pembayaran berhasil: hitung harga server, diskon, kembalian, kurangi stok, snapshot & invoice unik", async () => {
  const idempotencyKey = randomUUID();
  // Qty 2.5 kg * Rp15.000 = Rp37.500, diskon Rp2.500 => total Rp35.000, tunai Rp50.000 => kembali Rp15.000
  const result = await processPosSale(
    {
      idempotencyKey,
      shiftId: testShiftId,
      discountAmount: 2500,
      paymentMethod: "CASH",
      paidAmount: 50000,
      items: [{ productUnitId: testProductUnitId, qty: 2.5 }],
    },
    testCashierId
  );

  assert.equal(result.idempotentReplay, false);
  assert.equal(result.sale.status, "COMPLETED");
  assert.equal(result.sale.paymentStatus, "PAID");
  assert.match(result.sale.receiptNumber, /^INV-\d{8}-[A-F0-9]{6}$/);
  assert.equal(Number(result.sale.subtotal), 37500);
  assert.equal(Number(result.sale.discountAmount), 2500);
  assert.equal(Number(result.sale.totalAmount), 35000);
  assert.equal(Number(result.sale.paidAmount), 50000);
  assert.equal(Number(result.sale.changeAmount), 15000);

  // Verifikasi snapshot harga jual & modal pada sale_items
  assert.equal(result.sale.items.length, 1);
  assert.equal(Number(result.sale.items[0].unitPrice), 15000);
  assert.equal(Number(result.sale.items[0].costPriceSnapshot), 12500);

  // Verifikasi stok produk & batch berkurang menjadi 7.500 kg
  const updatedProduct = await prisma.product.findUniqueOrThrow({
    where: { id: testProductId },
  });
  assert.equal(Number(updatedProduct.currentStock), 7.5);

  const updatedBatch = await prisma.stockBatch.findUniqueOrThrow({
    where: { id: testBatchId },
  });
  assert.equal(Number(updatedBatch.remainingQty), 7.5);

  // Verifikasi kartu stok tercatat
  const movement = await prisma.stockMovement.findFirst({
    where: { productId: testProductId, referenceId: result.sale.id },
  });
  assert.ok(movement);
  assert.equal(movement.movementType, "OUT_SALE");
  assert.equal(Number(movement.qtyChange), -2.5);

  // Verifikasi idempotency: submit ulang key yang sama tidak mengurangi stok lagi
  const replay = await processPosSale(
    {
      idempotencyKey,
      shiftId: testShiftId,
      discountAmount: 2500,
      paymentMethod: "CASH",
      paidAmount: 50000,
      items: [{ productUnitId: testProductUnitId, qty: 2.5 }],
    },
    testCashierId
  );
  assert.equal(replay.idempotentReplay, true);
  assert.equal(replay.sale.id, result.sale.id);

  const afterReplayProduct = await prisma.product.findUniqueOrThrow({
    where: { id: testProductId },
  });
  assert.equal(Number(afterReplayProduct.currentStock), 7.5);
});

test("2. Stok tidak cukup: transaksi rollback dan stok tidak boleh negatif", async () => {
  const beforeProduct = await prisma.product.findUniqueOrThrow({
    where: { id: testProductId },
  });
  const stockBefore = Number(beforeProduct.currentStock);

  await assert.rejects(
    () =>
      processPosSale(
        {
          idempotencyKey: randomUUID(),
          shiftId: testShiftId,
          discountAmount: 0,
          paymentMethod: "CASH",
          paidAmount: 20000000,
          items: [{ productUnitId: testProductUnitId, qty: 999 }],
        },
        testCashierId
      ),
    (err: unknown) =>
      err instanceof PosServiceError &&
      err.status === 409 &&
      err.code === "INSUFFICIENT_STOCK"
  );

  const afterProduct = await prisma.product.findUniqueOrThrow({
    where: { id: testProductId },
  });
  assert.equal(Number(afterProduct.currentStock), stockBefore);
});

test("3. Transaksi gagal: uang tunai kurang & diskon melebihi subtotal", async () => {
  const beforeProduct = await prisma.product.findUniqueOrThrow({
    where: { id: testProductId },
  });
  const stockBefore = Number(beforeProduct.currentStock);

  // 3a. Uang tunai kurang (2 kg = Rp30.000, bayar Rp10.000)
  await assert.rejects(
    () =>
      processPosSale(
        {
          idempotencyKey: randomUUID(),
          shiftId: testShiftId,
          discountAmount: 0,
          paymentMethod: "CASH",
          paidAmount: 10000,
          items: [{ productUnitId: testProductUnitId, qty: 2 }],
        },
        testCashierId
      ),
    (err: unknown) =>
      err instanceof PosServiceError &&
      err.status === 400 &&
      err.code === "INSUFFICIENT_PAYMENT"
  );

  // 3b. Diskon melebihi subtotal
  await assert.rejects(
    () =>
      processPosSale(
        {
          idempotencyKey: randomUUID(),
          shiftId: testShiftId,
          discountAmount: 999999,
          paymentMethod: "CASH",
          paidAmount: 100000,
          items: [{ productUnitId: testProductUnitId, qty: 1 }],
        },
        testCashierId
      ),
    (err: unknown) =>
      err instanceof PosServiceError &&
      err.status === 400 &&
      err.code === "INVALID_DISCOUNT"
  );

  const afterProduct = await prisma.product.findUniqueOrThrow({
    where: { id: testProductId },
  });
  assert.equal(Number(afterProduct.currentStock), stockBefore);
});

test("4. Transaksi bersamaan (konkurensi) memperebutkan stok terbatas: tepat 1 berhasil, 1 ditolak, stok tidak negatif", async () => {
  const limitedProduct = await prisma.product.create({
    data: {
      sku: `TEST-CONC-${Date.now()}`,
      name: "Minyak Uji Konkurensi",
      categoryId: testCategoryId,
      baseUnitId: testUnitId,
      currentStock: "1.000",
      minStock: "1.000",
      avgCostPrice: "14000.00",
      isWeighable: false,
    },
  });

  const limitedPu = await prisma.productUnit.create({
    data: {
      productId: limitedProduct.id,
      unitId: testUnitId,
      barcode: `888${Date.now()}`,
      conversionFactor: "1.000",
      sellPrice: "18000.00",
      isDefaultSale: true,
    },
  });

  try {
    const [resA, resB] = await Promise.allSettled([
      processPosSale(
        {
          idempotencyKey: randomUUID(),
          shiftId: testShiftId,
          discountAmount: 0,
          paymentMethod: "CASH",
          paidAmount: 20000,
          items: [{ productUnitId: limitedPu.id, qty: 1 }],
        },
        testCashierId
      ),
      processPosSale(
        {
          idempotencyKey: randomUUID(),
          shiftId: testShiftId,
          discountAmount: 0,
          paymentMethod: "CASH",
          paidAmount: 20000,
          items: [{ productUnitId: limitedPu.id, qty: 1 }],
        },
        testCashierId
      ),
    ]);

    const fulfilled = [resA, resB].filter((r) => r.status === "fulfilled");
    const rejected = [resA, resB].filter((r) => r.status === "rejected");

    assert.equal(fulfilled.length, 1, "Tepat 1 transaksi paralel harus berhasil");
    assert.equal(rejected.length, 1, "Tepat 1 transaksi paralel harus ditolak");

    const rejReason = (rejected[0] as PromiseRejectedResult).reason;
    assert.ok(rejReason instanceof PosServiceError);
    assert.equal(rejReason.status, 409);
    assert.equal(rejReason.code, "INSUFFICIENT_STOCK");

    const finalProd = await prisma.product.findUniqueOrThrow({
      where: { id: limitedProduct.id },
    });
    assert.equal(Number(finalProd.currentStock), 0);
  } finally {
    // Cleanup produk uji konkurensi
    const concItems = await prisma.saleItem.findMany({
      where: { productId: limitedProduct.id },
      select: { saleId: true },
    });
    const concSaleIds = concItems.map((i) => i.saleId);
    if (concSaleIds.length > 0) {
      await prisma.payment.deleteMany({ where: { saleId: { in: concSaleIds } } });
      await prisma.saleItem.deleteMany({ where: { saleId: { in: concSaleIds } } });
      await prisma.sale.deleteMany({ where: { id: { in: concSaleIds } } });
    }
    await prisma.stockMovement.deleteMany({ where: { productId: limitedProduct.id } });
    await prisma.productUnit.deleteMany({ where: { id: limitedPu.id } });
    await prisma.product.deleteMany({ where: { id: limitedProduct.id } });
  }
});

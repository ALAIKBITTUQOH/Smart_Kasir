import "dotenv/config";
import assert from "node:assert/strict";
import test, { after, before } from "node:test";
import { prisma } from "../src/lib/prisma";
import { recordStockOpname } from "../src/services/inventory.service";
import { receiveSupplierPurchase } from "../src/services/purchase.service";
import { getAdminReportsData } from "../src/services/report.service";

let adminId: string;
let supplierId: string;
let categoryId: string;
let unitId: string;
let productId: string;
let purchaseId: string;

before(async () => {
  const admin = await prisma.user.findUniqueOrThrow({ where: { username: "admin" } });
  adminId = admin.id;

  const supplier = await prisma.supplier.findFirstOrThrow();
  supplierId = supplier.id;

  const category = await prisma.category.findFirstOrThrow();
  categoryId = category.id;

  const unit = await prisma.unit.findUniqueOrThrow({ where: { code: "kg" } });
  unitId = unit.id;

  const prod = await prisma.product.create({
    data: {
      sku: `TEST-ADM-${Date.now()}`,
      name: "Gula Uji Pembelian & Opname",
      categoryId,
      baseUnitId: unitId,
      currentStock: "0.000",
      minStock: "5.000",
      avgCostPrice: "0.00",
      isWeighable: true,
    },
  });
  productId = prod.id;
});

after(async () => {
  const opnameItems = await prisma.stockOpnameItem.findMany({
    where: { productId },
    select: { opnameId: true },
  });
  const opnameIds = opnameItems.map((i) => i.opnameId);
  if (opnameIds.length > 0) {
    await prisma.stockOpnameItem.deleteMany({ where: { opnameId: { in: opnameIds } } });
    await prisma.stockOpname.deleteMany({ where: { id: { in: opnameIds } } });
  }
  await prisma.stockMovement.deleteMany({ where: { productId } });
  await prisma.stockBatch.deleteMany({ where: { productId } });
  await prisma.purchaseItem.deleteMany({ where: { productId } });
  if (purchaseId) {
    await prisma.purchase.deleteMany({ where: { id: purchaseId } });
  }
  await prisma.product.deleteMany({ where: { id: productId } });
  await prisma.$disconnect();
});

test("1. Pembelian supplier menambah stok, membuat batch FEFO, dan menghitung HPP", async () => {
  const purchase = await receiveSupplierPurchase(
    {
      supplierId,
      invoiceNumber: `PO-TEST-${Date.now()}`,
      items: [
        {
          productId,
          unitId,
          conversionFactor: 25,
          qty: 2, // 2 karung @25kg = 50 kg
          unitCost: 350000, // Rp350.000/karung => Rp14.000/kg
          batchNumber: `BCH-ADM-${Date.now()}`,
          expiryDate: "2027-08-01",
        },
      ],
    },
    adminId
  );
  purchaseId = purchase.id;

  assert.equal(purchase.status, "RECEIVED");
  assert.equal(Number(purchase.totalAmount), 700000);

  const prod = await prisma.product.findUniqueOrThrow({ where: { id: productId } });
  assert.equal(Number(prod.currentStock), 50);
  assert.equal(Number(prod.avgCostPrice), 14000);

  const batch = await prisma.stockBatch.findFirstOrThrow({ where: { productId } });
  assert.equal(Number(batch.remainingQty), 50);
  assert.equal(Number(batch.unitCostPerBase), 14000);
});

test("2. Stock Opname menyesuaikan stok fisik & batch serta mencatat mutasi OPNAME_OUT", async () => {
  const opname = await recordStockOpname(
    {
      productId,
      physicalStock: 48.5,
      note: "Susut penimbangan uji",
    },
    adminId
  );
  assert.equal(opname.status, "APPROVED");

  const prod = await prisma.product.findUniqueOrThrow({ where: { id: productId } });
  assert.equal(Number(prod.currentStock), 48.5);

  const batch = await prisma.stockBatch.findFirstOrThrow({ where: { productId } });
  assert.equal(Number(batch.remainingQty), 48.5);

  const mov = await prisma.stockMovement.findFirst({
    where: { productId, movementType: "OPNAME_OUT" },
  });
  assert.ok(mov);
  assert.equal(Number(mov.qtyChange), -1.5);
});

test("3. Laporan agregasi live PostgreSQL mengembalikan struktur ringkasan & stok", async () => {
  const report = await getAdminReportsData();
  assert.equal(typeof report.summary.totalRevenue, "number");
  assert.equal(typeof report.summary.grossProfit, "number");
  assert.ok(Array.isArray(report.chartSeries));
  assert.ok(Array.isArray(report.lowStockProducts));
});

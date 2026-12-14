import "dotenv/config";
import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL atau DIRECT_URL harus diisi untuk menjalankan seed.");
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

function daysAgo(n: number, hour = 10): Date {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(hour, 15, 0, 0);
  return d;
}

function daysFromNow(n: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + n);
  d.setHours(0, 0, 0, 0);
  return d;
}

async function main() {
  const adminPasswordHash = await bcrypt.hash("Admin123!", 12);
  const adminPinHash = await bcrypt.hash("123456", 12);
  const cashierPasswordHash = await bcrypt.hash("Kasir123!", 12);

  // 1. Pengaturan Toko Tunggal (shop_settings)
  const existingSetting = await prisma.shopSetting.findFirst();
  if (!existingSetting) {
    await prisma.shopSetting.create({
      data: {
        storeName: "Toko Sembako Berkah Jaya",
        address: "Jl. Raya Pasar Baru No. 42, Sleman, Yogyakarta",
        phone: "0812-0000-1234",
        receiptFooter:
          "Terima kasih telah berbelanja. Barang yang sudah dibeli tidak dapat ditukar kecuali cacat.",
        printerPaperWidth: "58mm",
        printerConnectionMode: "WEBUSB",
        autoPrintReceipt: true,
        expiryAlertDays: 30,
      },
    });
  }

  // 2. Pengguna (users: ADMIN & CASHIER)
  const adminUser = await prisma.user.upsert({
    where: { username: "admin" },
    update: {
      name: "Hendra (Admin Toko)",
      passwordHash: adminPasswordHash,
      adminPinHash,
      role: "ADMIN",
      isActive: true,
    },
    create: {
      name: "Hendra (Admin Toko)",
      username: "admin",
      passwordHash: adminPasswordHash,
      adminPinHash,
      role: "ADMIN",
      isActive: true,
    },
  });

  const kasir1 = await prisma.user.upsert({
    where: { username: "kasir1" },
    update: {
      name: "Rani Oktaviani (Kasir)",
      passwordHash: cashierPasswordHash,
      role: "CASHIER",
      isActive: true,
    },
    create: {
      name: "Rani Oktaviani (Kasir)",
      username: "kasir1",
      passwordHash: cashierPasswordHash,
      role: "CASHIER",
      isActive: true,
    },
  });

  await prisma.user.upsert({
    where: { username: "kasir2" },
    update: {
      name: "Dika Pratama (Kasir)",
      passwordHash: cashierPasswordHash,
      role: "CASHIER",
      isActive: true,
    },
    create: {
      name: "Dika Pratama (Kasir)",
      username: "kasir2",
      passwordHash: cashierPasswordHash,
      role: "CASHIER",
      isActive: true,
    },
  });

  // 3. Master Satuan (units)
  const unitDefs = [
    { code: "pcs", name: "Pcs / Bungkus" },
    { code: "kg", name: "Kilogram (Berat)" },
    { code: "liter", name: "Liter (Volume)" },
    { code: "dus", name: "Dus / Karton" },
    { code: "sak25", name: "Karung 25 Kg" },
    { code: "renteng", name: "Renteng (10 Sachet)" },
    { code: "pak", name: "Pak / Kemasan" },
  ];
  const unitsMap = new Map<string, string>();
  for (const u of unitDefs) {
    const row = await prisma.unit.upsert({
      where: { code: u.code },
      update: { name: u.name },
      create: u,
    });
    unitsMap.set(u.code, row.id);
  }

  // 4. Master Kategori (categories)
  const categoryDefs = [
    { name: "Beras & Biji-bijian", description: "Beras kemasan, beras curah, ketan, kacang hijau" },
    { name: "Minyak & Bumbu Dapur", description: "Minyak goreng curah/kemasan, gula pasir, garam, tepung" },
    { name: "Mie & Makanan Instan", description: "Mie instan, sarden, makanan kaleng" },
    { name: "Minuman & Susu", description: "Kopi sachet, teh, susu kaleng, air mineral" },
    { name: "Kebersihan & Rumah Tangga", description: "Deterjen, sabun cuci, pewangi pakaian" },
    { name: "Telur & Bahan Kue", description: "Telur ayam ras, margarin, ragi" },
  ];
  const categoriesMap = new Map<string, string>();
  for (const c of categoryDefs) {
    const row = await prisma.category.upsert({
      where: { name: c.name },
      update: { description: c.description, isActive: true },
      create: c,
    });
    categoriesMap.set(c.name, row.id);
  }

  // 5. Master Supplier (suppliers)
  const supplierDefs = [
    { name: "PT Sumber Pangan Nusantara", phone: "0274-551200", address: "Kawasan Industri Ringroad Barat, Sleman" },
    { name: "CV Makmur Jaya Grosir", phone: "0813-2890-4411", address: "Jl. Magelang Km 7, Yogyakarta" },
    { name: "UD Berkah Tani Mandiri", phone: "0857-4312-9088", address: "Pasar Induk Beras Delanggu, Klaten" },
    { name: "Distributor Surya Niaga", phone: "0274-884120", address: "Jl. Solo Km 9, Depok, Sleman" },
  ];
  const suppliersMap = new Map<string, string>();
  for (const s of supplierDefs) {
    const existing = await prisma.supplier.findFirst({ where: { name: s.name } });
    const row = existing
      ? await prisma.supplier.update({ where: { id: existing.id }, data: s })
      : await prisma.supplier.create({ data: s });
    suppliersMap.set(s.name, row.id);
  }

  // 6. Pelanggan Tetap / Kasbon (customers)
  const customerDefs = [
    { name: "Warung Makan Bu Sari", phone: "0812-3400-5566", address: "Jl. Melati No. 8", creditLimit: "3000000.00", currentDebt: "350000.00" },
    { name: "Angkringan Mas Joko", phone: "0856-7788-1122", address: "Depan Balai Desa", creditLimit: "1500000.00", currentDebt: "0.00" },
    { name: "Ibu Rina (Pelanggan Tetap)", phone: "0819-0022-3344", address: "Perum Griya Asri Blok C2", creditLimit: "1000000.00", currentDebt: "0.00" },
  ];
  const customersMap = new Map<string, string>();
  for (const c of customerDefs) {
    const row = await prisma.customer.upsert({
      where: { phone: c.phone },
      update: { name: c.name, address: c.address, creditLimit: c.creditLimit },
      create: c,
    });
    customersMap.set(c.name, row.id);
  }

  // 7. Produk Sembako & Multi-Satuan (products + product_units)
  const productDefs = [
    {
      sku: "SMB-BRS-001",
      name: "Beras Pandan Wangi Premium",
      category: "Beras & Biji-bijian",
      baseUnit: "kg",
      currentStock: "125.500",
      minStock: "30.000",
      avgCostPrice: "13800.00",
      isWeighable: true,
      units: [
        { unit: "kg", barcode: "899100100101", factor: "1.000", sell: "16000.00", wholesale: "15500.00", minWholesale: "5.000", isDefault: true },
        { unit: "sak25", barcode: "899100100102", factor: "25.000", sell: "382500.00", wholesale: null, minWholesale: null, isDefault: false },
      ],
    },
    {
      sku: "SMB-MYK-002",
      name: "Minyak Goreng Curah Higienis",
      category: "Minyak & Bumbu Dapur",
      baseUnit: "liter",
      currentStock: "48.750",
      minStock: "15.000",
      avgCostPrice: "14500.00",
      isWeighable: true,
      units: [
        { unit: "liter", barcode: "899200200201", factor: "1.000", sell: "17000.00", wholesale: "16500.00", minWholesale: "5.000", isDefault: true },
      ],
    },
    {
      sku: "SMB-MYK-003",
      name: "Minyak Goreng Kita Pouch 2L",
      category: "Minyak & Bumbu Dapur",
      baseUnit: "pcs",
      currentStock: "8.000", // Sengaja di bawah minStock (15) untuk notifikasi stok menipis
      minStock: "15.000",
      avgCostPrice: "31500.00",
      isWeighable: false,
      units: [
        { unit: "pcs", barcode: "899200300301", factor: "1.000", sell: "35000.00", wholesale: "34000.00", minWholesale: "3.000", isDefault: true },
        { unit: "dus", barcode: "899200300306", factor: "6.000", sell: "201000.00", wholesale: null, minWholesale: null, isDefault: false },
      ],
    },
    {
      sku: "SMB-GUL-004",
      name: "Gula Pasir Putih Curah",
      category: "Minyak & Bumbu Dapur",
      baseUnit: "kg",
      currentStock: "12.250", // Sengaja di bawah minStock (20)
      minStock: "20.000",
      avgCostPrice: "15200.00",
      isWeighable: true,
      units: [
        { unit: "kg", barcode: "899300400401", factor: "1.000", sell: "17500.00", wholesale: "17000.00", minWholesale: "10.000", isDefault: true },
      ],
    },
    {
      sku: "SMB-MIE-005",
      name: "Indomie Goreng Original",
      category: "Mie & Makanan Instan",
      baseUnit: "pcs",
      currentStock: "164.000",
      minStock: "40.000",
      avgCostPrice: "2750.00",
      isWeighable: false,
      units: [
        { unit: "pcs", barcode: "899886620001", factor: "1.000", sell: "3500.00", wholesale: "3200.00", minWholesale: "5.000", isDefault: true },
        { unit: "dus", barcode: "899886620040", factor: "40.000", sell: "122000.00", wholesale: null, minWholesale: null, isDefault: false },
      ],
    },
    {
      sku: "SMB-SUS-006",
      name: "Susu Kental Manis Kaleng 370g",
      category: "Minuman & Susu",
      baseUnit: "pcs",
      currentStock: "19.000",
      minStock: "12.000",
      avgCostPrice: "10800.00",
      isWeighable: false,
      units: [
        { unit: "pcs", barcode: "899500600601", factor: "1.000", sell: "12500.00", wholesale: null, minWholesale: null, isDefault: true },
      ],
    },
    {
      sku: "SMB-KOP-007",
      name: "Kopi Kapal Api Special Mix",
      category: "Minuman & Susu",
      baseUnit: "pcs",
      currentStock: "6.000", // Sengaja di bawah minStock (20)
      minStock: "20.000",
      avgCostPrice: "1450.00",
      isWeighable: false,
      units: [
        { unit: "pcs", barcode: "899600700701", factor: "1.000", sell: "2000.00", wholesale: null, minWholesale: null, isDefault: true },
        { unit: "renteng", barcode: "899600700710", factor: "10.000", sell: "17500.00", wholesale: null, minWholesale: null, isDefault: false },
      ],
    },
    {
      sku: "SMB-DTR-008",
      name: "Deterjen Bubuk Daia 800g",
      category: "Kebersihan & Rumah Tangga",
      baseUnit: "pcs",
      currentStock: "24.000",
      minStock: "10.000",
      avgCostPrice: "15800.00",
      isWeighable: false,
      units: [
        { unit: "pcs", barcode: "899700800801", factor: "1.000", sell: "18500.00", wholesale: null, minWholesale: null, isDefault: true },
      ],
    },
    {
      sku: "SMB-TLR-009",
      name: "Telur Ayam Ras Segar",
      category: "Telur & Bahan Kue",
      baseUnit: "kg",
      currentStock: "22.500",
      minStock: "10.000",
      avgCostPrice: "25500.00",
      isWeighable: true,
      units: [
        { unit: "kg", barcode: "899900900901", factor: "1.000", sell: "28500.00", wholesale: "27500.00", minWholesale: "5.000", isDefault: true },
      ],
    },
  ];

  const productsMap = new Map<string, { id: string; defaultUnitId: string; unitPrice: number; costPrice: number; name: string }>();

  for (const p of productDefs) {
    const existing = await prisma.product.findUnique({
      where: { sku: p.sku },
      include: { productUnits: true },
    });

    if (!existing) {
      const created = await prisma.product.create({
        data: {
          sku: p.sku,
          name: p.name,
          categoryId: categoriesMap.get(p.category)!,
          baseUnitId: unitsMap.get(p.baseUnit)!,
          currentStock: p.currentStock,
          minStock: p.minStock,
          avgCostPrice: p.avgCostPrice,
          isWeighable: p.isWeighable,
          productUnits: {
            create: p.units.map((u) => ({
              unitId: unitsMap.get(u.unit)!,
              barcode: u.barcode,
              conversionFactor: u.factor,
              sellPrice: u.sell,
              wholesalePrice: u.wholesale,
              wholesaleMinQty: u.minWholesale,
              isDefaultSale: u.isDefault,
            })),
          },
        },
        include: { productUnits: true },
      });
      const defUnit = created.productUnits.find((u) => u.isDefaultSale) ?? created.productUnits[0];
      productsMap.set(p.sku, {
        id: created.id,
        defaultUnitId: defUnit.id,
        unitPrice: Number(defUnit.sellPrice),
        costPrice: Number(p.avgCostPrice),
        name: created.name,
      });
    } else {
      const defUnit = existing.productUnits.find((u) => u.isDefaultSale) ?? existing.productUnits[0];
      productsMap.set(p.sku, {
        id: existing.id,
        defaultUnitId: defUnit.id,
        unitPrice: Number(defUnit.sellPrice),
        costPrice: Number(existing.avgCostPrice),
        name: existing.name,
      });
    }
  }

  // 8. Pembelian Supplier + Batch FEFO + Kartu Stok (hanya jika belum ada pembelian)
  const existingPurchaseCount = await prisma.purchase.count();
  if (existingPurchaseCount === 0) {
    const beras = productsMap.get("SMB-BRS-001")!;
    const minyak = productsMap.get("SMB-MYK-003")!;
    const mie = productsMap.get("SMB-MIE-005")!;
    const susu = productsMap.get("SMB-SUS-006")!;

    const po1 = await prisma.purchase.create({
      data: {
        supplierId: suppliersMap.get("UD Berkah Tani Mandiri")!,
        createdById: adminUser.id,
        invoiceNumber: "PO-202612-001",
        status: "RECEIVED",
        totalAmount: "3450000.00",
        notes: "Kulakan beras mingguan",
        purchasedAt: daysAgo(4, 9),
        receivedAt: daysAgo(4, 9),
      },
    });
    const po1Item = await prisma.purchaseItem.create({
      data: {
        purchaseId: po1.id,
        productId: beras.id,
        unitId: unitsMap.get("sak25")!,
        batchNumber: "BCH-BRS-2612",
        expiryDate: daysFromNow(180),
        qty: "10.000",
        conversionFactor: "25.000",
        baseQty: "250.000",
        unitCost: "345000.00",
        subtotal: "3450000.00",
      },
    });
    await prisma.stockBatch.create({
      data: {
        productId: beras.id,
        purchaseItemId: po1Item.id,
        batchNumber: "BCH-BRS-2612",
        expiryDate: daysFromNow(180),
        initialQty: "250.000",
        remainingQty: "125.500",
        unitCostPerBase: "13800.00",
        receivedAt: daysAgo(4, 9),
      },
    });
    await prisma.stockMovement.create({
      data: {
        productId: beras.id,
        createdById: adminUser.id,
        movementType: "IN_PURCHASE",
        qtyChange: "250.000",
        stockBefore: "0.000",
        stockAfter: "250.000",
        referenceType: "PURCHASE",
        referenceId: po1.id,
        note: "Pembelian PO-202612-001 (BCH-BRS-2612)",
        createdAt: daysAgo(4, 9),
      },
    });

    const po2 = await prisma.purchase.create({
      data: {
        supplierId: suppliersMap.get("CV Makmur Jaya Grosir")!,
        createdById: adminUser.id,
        invoiceNumber: "PO-202612-002",
        status: "RECEIVED",
        totalAmount: "1495000.00",
        notes: "Restock minyak goreng & mie instan",
        purchasedAt: daysAgo(2, 14),
        receivedAt: daysAgo(2, 14),
      },
    });
    const po2Item1 = await prisma.purchaseItem.create({
      data: {
        purchaseId: po2.id,
        productId: minyak.id,
        unitId: unitsMap.get("dus")!,
        batchNumber: "BCH-MGK-ED14",
        expiryDate: daysFromNow(14), // Mendekati kedaluwarsa (<= 30 hari)
        qty: "5.000",
        conversionFactor: "6.000",
        baseQty: "30.000",
        unitCost: "189000.00",
        subtotal: "945000.00",
      },
    });
    await prisma.stockBatch.create({
      data: {
        productId: minyak.id,
        purchaseItemId: po2Item1.id,
        batchNumber: "BCH-MGK-ED14",
        expiryDate: daysFromNow(14),
        initialQty: "30.000",
        remainingQty: "8.000",
        unitCostPerBase: "31500.00",
        receivedAt: daysAgo(2, 14),
      },
    });
    const po2Item2 = await prisma.purchaseItem.create({
      data: {
        purchaseId: po2.id,
        productId: mie.id,
        unitId: unitsMap.get("dus")!,
        batchNumber: "BCH-IND-2612",
        expiryDate: daysFromNow(90),
        qty: "5.000",
        conversionFactor: "40.000",
        baseQty: "200.000",
        unitCost: "110000.00",
        subtotal: "550000.00",
      },
    });
    await prisma.stockBatch.create({
      data: {
        productId: mie.id,
        purchaseItemId: po2Item2.id,
        batchNumber: "BCH-IND-2612",
        expiryDate: daysFromNow(90),
        initialQty: "200.000",
        remainingQty: "164.000",
        unitCostPerBase: "2750.00",
        receivedAt: daysAgo(2, 14),
      },
    });
    await prisma.stockMovement.createMany({
      data: [
        {
          productId: minyak.id,
          createdById: adminUser.id,
          movementType: "IN_PURCHASE",
          qtyChange: "30.000",
          stockBefore: "0.000",
          stockAfter: "30.000",
          referenceType: "PURCHASE",
          referenceId: po2.id,
          note: "Pembelian PO-202612-002 (BCH-MGK-ED14)",
          createdAt: daysAgo(2, 14),
        },
        {
          productId: mie.id,
          createdById: adminUser.id,
          movementType: "IN_PURCHASE",
          qtyChange: "200.000",
          stockBefore: "0.000",
          stockAfter: "200.000",
          referenceType: "PURCHASE",
          referenceId: po2.id,
          note: "Pembelian PO-202612-002 (BCH-IND-2612)",
          createdAt: daysAgo(2, 14),
        },
      ],
    });

    // Batch Susu mendekati kedaluwarsa (10 hari lagi)
    await prisma.stockBatch.create({
      data: {
        productId: susu.id,
        batchNumber: "BCH-SKM-ED10",
        expiryDate: daysFromNow(10),
        initialQty: "19.000",
        remainingQty: "19.000",
        unitCostPerBase: "10800.00",
        receivedAt: daysAgo(10, 11),
      },
    });
  }

  // 9. Shift Kasir & Riwayat Transaksi Penjualan (hanya jika belum ada transaksi)
  const existingSalesCount = await prisma.sale.count();
  if (existingSalesCount === 0) {
    const closedShift = await prisma.cashierShift.create({
      data: {
        userId: kasir1.id,
        openingCash: "300000.00",
        expectedCash: "718000.00",
        closingCash: "718000.00",
        cashDifference: "0.00",
        status: "CLOSED",
        notes: "Shift kemarin sore",
        openedAt: daysAgo(1, 8),
        closedAt: daysAgo(1, 17),
      },
    });

    const activeShift = await prisma.cashierShift.create({
      data: {
        userId: adminUser.id,
        openingCash: "300000.00",
        expectedCash: "485000.00",
        status: "OPEN",
        notes: "Shift aktif hari ini",
        openedAt: daysAgo(0, 7),
      },
    });

    await prisma.cashierShift.create({
      data: {
        userId: kasir1.id,
        openingCash: "300000.00",
        expectedCash: "300000.00",
        status: "OPEN",
        notes: "Shift kasir1 aktif hari ini",
        openedAt: daysAgo(0, 7),
      },
    });

    const beras = productsMap.get("SMB-BRS-001")!;
    const minyak = productsMap.get("SMB-MYK-003")!;
    const mie = productsMap.get("SMB-MIE-005")!;
    const telur = productsMap.get("SMB-TLR-009")!;

    const sampleSales = [
      {
        receiptNumber: "INV-20261204-SEED01",
        shiftId: closedShift.id,
        cashierId: kasir1.id,
        customerId: null,
        method: "CASH" as const,
        paymentStatus: "PAID" as const,
        createdAt: daysAgo(3, 10),
        items: [
          { prod: beras, qty: 5, price: 15500 },
          { prod: mie, qty: 10, price: 3200 },
        ],
        paidAmount: 150000,
      },
      {
        receiptNumber: "INV-20261205-SEED02",
        shiftId: closedShift.id,
        cashierId: kasir1.id,
        customerId: null,
        method: "QRIS" as const,
        paymentStatus: "PAID" as const,
        createdAt: daysAgo(2, 15),
        items: [
          { prod: minyak, qty: 2, price: 35000 },
          { prod: telur, qty: 2, price: 28500 },
        ],
        paidAmount: 127000,
      },
      {
        receiptNumber: "INV-20261206-SEED03",
        shiftId: closedShift.id,
        cashierId: kasir1.id,
        customerId: customersMap.get("Warung Makan Bu Sari")!,
        method: "CREDIT_TEMPO" as const,
        paymentStatus: "PARTIAL" as const,
        createdAt: daysAgo(1, 13),
        items: [
          { prod: beras, qty: 20, price: 15500 },
          { prod: minyak, qty: 4, price: 34000 },
        ],
        paidAmount: 96000, // sisa tempo 350.000
      },
      {
        receiptNumber: "INV-20261207-SEED04",
        shiftId: activeShift.id,
        cashierId: adminUser.id,
        customerId: null,
        method: "CASH" as const,
        paymentStatus: "PAID" as const,
        createdAt: daysAgo(0, 9),
        items: [
          { prod: beras, qty: 3, price: 16000 },
          { prod: minyak, qty: 1, price: 35000 },
          { prod: mie, qty: 5, price: 3200 },
        ],
        paidAmount: 100000,
      },
      {
        receiptNumber: "INV-20261207-SEED05",
        shiftId: activeShift.id,
        cashierId: adminUser.id,
        customerId: null,
        method: "TRANSFER" as const,
        paymentStatus: "PAID" as const,
        createdAt: daysAgo(0, 11),
        items: [
          { prod: telur, qty: 3, price: 28500 },
          { prod: mie, qty: 4, price: 3500 },
        ],
        paidAmount: 99500,
      },
    ];

    for (const s of sampleSales) {
      const subtotal = s.items.reduce((sum, i) => sum + i.qty * i.price, 0);
      const remainingDebt =
        s.method === "CREDIT_TEMPO" ? Math.max(0, subtotal - s.paidAmount) : 0;
      const changeAmount =
        s.method === "CASH" ? Math.max(0, s.paidAmount - subtotal) : 0;

      const createdSale = await prisma.sale.create({
        data: {
          idempotencyKey: randomUUID(),
          receiptNumber: s.receiptNumber,
          shiftId: s.shiftId,
          cashierId: s.cashierId,
          customerId: s.customerId,
          subtotal,
          discountAmount: 0,
          totalAmount: subtotal,
          paidAmount: s.paidAmount,
          remainingDebt,
          changeAmount,
          paymentStatus: s.paymentStatus,
          status: "COMPLETED",
          createdAt: s.createdAt,
          items: {
            create: s.items.map((i) => ({
              productId: i.prod.id,
              productUnitId: i.prod.defaultUnitId,
              productNameSnapshot: i.prod.name,
              unitNameSnapshot: "unit",
              qty: i.qty,
              conversionFactor: 1,
              baseQty: i.qty,
              unitPrice: i.price,
              costPriceSnapshot: i.prod.costPrice,
              discountAmount: 0,
              subtotal: i.qty * i.price,
            })),
          },
          payments: {
            create: {
              method: s.method,
              amount: s.method === "CASH" ? subtotal : s.paidAmount,
            },
          },
        },
      });

      await prisma.stockMovement.create({
        data: {
          productId: s.items[0].prod.id,
          createdById: s.cashierId,
          movementType: "OUT_SALE",
          qtyChange: -s.items[0].qty,
          stockBefore: 100,
          stockAfter: 100 - s.items[0].qty,
          referenceType: "SALE",
          referenceId: createdSale.id,
          note: `Penjualan ${s.receiptNumber}`,
          createdAt: s.createdAt,
        },
      });
    }
  }

  console.log("Seed lengkap SmartKasir (Inventori, Kulakan, Keuangan) berhasil.");
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

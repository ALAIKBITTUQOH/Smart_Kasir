// ============================================================================
// DATA SIMULASI KHUSUS PRATINJAU DESAIN UI/UX
// Catatan: Data di file ini BUKAN transaksi atau stok toko sungguhan.
// Semua tampilan wajib menandai data ini sebagai [SIMULASI].
// ============================================================================

export interface SimProductUnit {
  id: string;
  unitCode: string;
  unitName: string;
  barcode: string;
  conversionFactor: number;
  sellPrice: number;
  wholesalePrice?: number;
  wholesaleMinQty?: number;
  isDefault: boolean;
}

export interface SimProduct {
  id: string;
  sku: string;
  name: string;
  category: string;
  baseUnit: string;
  currentStock: number;
  minStock: number;
  avgCostPrice: number;
  isWeighable: boolean;
  isActive: boolean;
  nearestExpiry?: string | null;
  units: SimProductUnit[];
}

export interface SimStockBatch {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  baseUnit: string;
  batchNumber: string;
  receivedAt: string;
  expiryDate: string | null;
  initialQty: number;
  remainingQty: number;
  unitCostPerBase: number;
  status: "AMAN" | "MENDEKATI_ED" | "KEDALUWARSA";
}

export interface SimCategory {
  id: string;
  name: string;
  description: string;
  productCount: number;
  isActive: boolean;
}

export interface SimSupplier {
  id: string;
  name: string;
  phone: string;
  address: string;
  totalOrders: number;
  lastOrderAt: string;
  isActive: boolean;
}

export interface SimPurchase {
  id: string;
  invoiceNumber: string;
  supplierName: string;
  purchasedAt: string;
  itemCount: number;
  totalAmount: number;
  status: "RECEIVED" | "DRAFT";
  createdBy: string;
}

export interface SimCustomer {
  id: string;
  name: string;
  phone: string;
  address: string;
  creditLimit: number;
  currentDebt: number;
}

export interface SimTransaction {
  id: string;
  receiptNumber: string;
  dateTime: string;
  cashierName: string;
  customerName: string | null;
  itemCount: number;
  totalAmount: number;
  paidAmount: number;
  remainingDebt: number;
  paymentMethod: "CASH" | "QRIS" | "TRANSFER" | "CREDIT_TEMPO";
  paymentStatus: "PAID" | "PARTIAL" | "UNPAID";
  status: "COMPLETED" | "VOIDED";
  dueDate?: string | null;
}

export interface SimUser {
  id: string;
  name: string;
  username: string;
  role: "ADMIN" | "CASHIER";
  hasAdminPin: boolean;
  isActive: boolean;
  lastLogin: string;
}

export interface SimStockMovement {
  id: string;
  createdAt: string;
  productName: string;
  type: "IN_PURCHASE" | "OUT_SALE" | "IN_VOID" | "OPNAME_OUT" | "ADJUSTMENT_IN";
  qtyChange: number;
  unit: string;
  stockBefore: number;
  stockAfter: number;
  reference: string;
  actor: string;
}

export const SIM_STORE_INFO = {
  storeName: "Toko Sembako Berkah Jaya (Simulasi)",
  address: "Jl. Raya Pasar Baru No. 42, Sleman, Yogyakarta",
  phone: "0812-0000-1234",
  receiptFooter: "Terima kasih sudah berbelanja. Simpan struk sebagai bukti pembelian.",
  paperWidth: "58mm" as "58mm" | "80mm",
  printerMode: "WEBUSB" as "WEBUSB" | "WEBSERIAL" | "BROWSER",
  autoPrint: true,
  expiryAlertDays: 30,
};

export const SIM_SALES_CHART_7D = [
  { label: "Sen", revenue: 3250000, profit: 520000, transactions: 44 },
  { label: "Sel", revenue: 2890000, profit: 465000, transactions: 39 },
  { label: "Rab", revenue: 3780000, profit: 610000, transactions: 51 },
  { label: "Kam", revenue: 3540000, profit: 575000, transactions: 47 },
  { label: "Jum", revenue: 4420000, profit: 720000, transactions: 62 },
  { label: "Sab", revenue: 5680000, profit: 910000, transactions: 78 },
  { label: "Min", revenue: 4950000, profit: 805000, transactions: 68 },
];

export const SIM_CATEGORIES: SimCategory[] = [
  { id: "cat-1", name: "Beras & Biji-bijian", description: "Beras kemasan, curah, ketan, kacang hijau", productCount: 14, isActive: true },
  { id: "cat-2", name: "Minyak & Bumbu Dapur", description: "Minyak goreng, gula pasir, garam, kecap, tepung", productCount: 28, isActive: true },
  { id: "cat-3", name: "Mie & Makanan Instan", description: "Mie instan, sarden, kornet, biskuit", productCount: 32, isActive: true },
  { id: "cat-4", name: "Minuman & Susu", description: "Air mineral, teh, kopi sachet, susu UHT/kental", productCount: 24, isActive: true },
  { id: "cat-5", name: "Kebersihan & Rumah Tangga", description: "Sabun cuci, deterjen, tisu, gas LPG", productCount: 19, isActive: true },
  { id: "cat-6", name: "Telur & Produk Segar", description: "Telur ayam ras, telur asin (non-aktif contoh)", productCount: 4, isActive: false },
];

export const SIM_PRODUCTS: SimProduct[] = [
  {
    id: "prod-1",
    sku: "SMB-BRS-001",
    name: "Beras Pandan Wangi Premium",
    category: "Beras & Biji-bijian",
    baseUnit: "kg",
    currentStock: 125.5,
    minStock: 30,
    avgCostPrice: 13800,
    isWeighable: true,
    isActive: true,
    nearestExpiry: "2027-06-15",
    units: [
      { id: "pu-1a", unitCode: "kg", unitName: "Kilogram (Ecer)", barcode: "899100100101", conversionFactor: 1, sellPrice: 16000, wholesalePrice: 15500, wholesaleMinQty: 5, isDefault: true },
      { id: "pu-1b", unitCode: "sak25", unitName: "Karung 25 Kg", barcode: "899100100102", conversionFactor: 25, sellPrice: 382500, isDefault: false },
    ],
  },
  {
    id: "prod-2",
    sku: "SMB-MYK-002",
    name: "Minyak Goreng Kita Pouch 2L",
    category: "Minyak & Bumbu Dapur",
    baseUnit: "pcs",
    currentStock: 8,
    minStock: 15,
    avgCostPrice: 31500,
    isWeighable: false,
    isActive: true,
    nearestExpiry: "2026-12-28",
    units: [
      { id: "pu-2a", unitCode: "pcs", unitName: "Pouch 2L", barcode: "899200200201", conversionFactor: 1, sellPrice: 35000, wholesalePrice: 34000, wholesaleMinQty: 3, isDefault: true },
      { id: "pu-2b", unitCode: "dus", unitName: "Dus (6 Pouch)", barcode: "899200200202", conversionFactor: 6, sellPrice: 201000, isDefault: false },
    ],
  },
  {
    id: "prod-3",
    sku: "SMB-GUL-003",
    name: "Gula Pasir Putih Curah",
    category: "Minyak & Bumbu Dapur",
    baseUnit: "kg",
    currentStock: 12.25,
    minStock: 20,
    avgCostPrice: 15200,
    isWeighable: true,
    isActive: true,
    nearestExpiry: null,
    units: [
      { id: "pu-3a", unitCode: "kg", unitName: "Kilogram", barcode: "899300300301", conversionFactor: 1, sellPrice: 17500, wholesalePrice: 17000, wholesaleMinQty: 10, isDefault: true },
    ],
  },
  {
    id: "prod-4",
    sku: "SMB-MIE-004",
    name: "Indomie Goreng Original",
    category: "Mie & Makanan Instan",
    baseUnit: "pcs",
    currentStock: 164,
    minStock: 40,
    avgCostPrice: 2750,
    isWeighable: false,
    isActive: true,
    nearestExpiry: "2027-02-10",
    units: [
      { id: "pu-4a", unitCode: "pcs", unitName: "Bungkus", barcode: "899886620001", conversionFactor: 1, sellPrice: 3500, wholesalePrice: 3200, wholesaleMinQty: 5, isDefault: true },
      { id: "pu-4b", unitCode: "dus", unitName: "Dus (40 Pcs)", barcode: "899886620040", conversionFactor: 40, sellPrice: 122000, isDefault: false },
    ],
  },
  {
    id: "prod-5",
    sku: "SMB-SUS-005",
    name: "Susu Kental Manis Kaleng 370g",
    category: "Minuman & Susu",
    baseUnit: "pcs",
    currentStock: 19,
    minStock: 12,
    avgCostPrice: 10800,
    isWeighable: false,
    isActive: true,
    nearestExpiry: "2026-12-20",
    units: [
      { id: "pu-5a", unitCode: "pcs", unitName: "Kaleng", barcode: "899500500501", conversionFactor: 1, sellPrice: 12500, isDefault: true },
      { id: "pu-5b", unitCode: "dus", unitName: "Karton (48 Klg)", barcode: "899500500548", conversionFactor: 48, sellPrice: 570000, isDefault: false },
    ],
  },
  {
    id: "prod-6",
    sku: "SMB-KOP-006",
    name: "Kopi Kapal Api Special Mix",
    category: "Minuman & Susu",
    baseUnit: "pcs",
    currentStock: 6,
    minStock: 20,
    avgCostPrice: 1450,
    isWeighable: false,
    isActive: true,
    nearestExpiry: "2027-08-01",
    units: [
      { id: "pu-6a", unitCode: "pcs", unitName: "Sachet", barcode: "899600600601", conversionFactor: 1, sellPrice: 2000, isDefault: true },
      { id: "pu-6b", unitCode: "renteng", unitName: "Renteng (10 Pcs)", barcode: "899600600610", conversionFactor: 10, sellPrice: 17500, isDefault: false },
    ],
  },
  {
    id: "prod-7",
    sku: "SMB-DTR-007",
    name: "Deterjen Bubuk Daia 800g",
    category: "Kebersihan & Rumah Tangga",
    baseUnit: "pcs",
    currentStock: 24,
    minStock: 10,
    avgCostPrice: 15800,
    isWeighable: false,
    isActive: true,
    nearestExpiry: "2028-01-15",
    units: [
      { id: "pu-7a", unitCode: "pcs", unitName: "Bag 800g", barcode: "899700700701", conversionFactor: 1, sellPrice: 18500, isDefault: true },
    ],
  },
  {
    id: "prod-8",
    sku: "SMB-TEP-008",
    name: "Tepung Terigu Segitiga Biru 1kg",
    category: "Minyak & Bumbu Dapur",
    baseUnit: "pcs",
    currentStock: 42,
    minStock: 15,
    avgCostPrice: 11200,
    isWeighable: false,
    isActive: true,
    nearestExpiry: "2027-04-20",
    units: [
      { id: "pu-8a", unitCode: "pcs", unitName: "Pak 1 Kg", barcode: "899800800801", conversionFactor: 1, sellPrice: 13500, isDefault: true },
    ],
  },
];

export const SIM_STOCK_BATCHES: SimStockBatch[] = [
  {
    id: "bat-1",
    productId: "prod-5",
    productName: "Susu Kental Manis Kaleng 370g",
    sku: "SMB-SUS-005",
    baseUnit: "pcs",
    batchNumber: "BCH-SKM-2512",
    receivedAt: "2026-06-12",
    expiryDate: "2026-12-20",
    initialQty: 48,
    remainingQty: 7,
    unitCostPerBase: 10500,
    status: "MENDEKATI_ED",
  },
  {
    id: "bat-2",
    productId: "prod-5",
    productName: "Susu Kental Manis Kaleng 370g",
    sku: "SMB-SUS-005",
    baseUnit: "pcs",
    batchNumber: "BCH-SKM-2604",
    receivedAt: "2026-10-18",
    expiryDate: "2027-09-30",
    initialQty: 12,
    remainingQty: 12,
    unitCostPerBase: 11000,
    status: "AMAN",
  },
  {
    id: "bat-3",
    productId: "prod-2",
    productName: "Minyak Goreng Kita Pouch 2L",
    sku: "SMB-MYK-002",
    baseUnit: "pcs",
    batchNumber: "BCH-MGK-2601",
    receivedAt: "2026-08-05",
    expiryDate: "2026-12-28",
    initialQty: 30,
    remainingQty: 8,
    unitCostPerBase: 31500,
    status: "MENDEKATI_ED",
  },
  {
    id: "bat-4",
    productId: "prod-1",
    productName: "Beras Pandan Wangi Premium",
    sku: "SMB-BRS-001",
    baseUnit: "kg",
    batchNumber: "BCH-BRS-2611",
    receivedAt: "2026-11-25",
    expiryDate: "2027-06-15",
    initialQty: 250,
    remainingQty: 125.5,
    unitCostPerBase: 13800,
    status: "AMAN",
  },
  {
    id: "bat-5",
    productId: "prod-4",
    productName: "Indomie Goreng Original",
    sku: "SMB-MIE-004",
    baseUnit: "pcs",
    batchNumber: "BCH-IND-2610",
    receivedAt: "2026-11-10",
    expiryDate: "2027-02-10",
    initialQty: 200,
    remainingQty: 164,
    unitCostPerBase: 2750,
    status: "AMAN",
  },
];

export const SIM_SUPPLIERS: SimSupplier[] = [
  { id: "sup-1", name: "PT Sumber Pangan Nusantara", phone: "0274-551200", address: "Kawasan Industri Ringroad Barat, Sleman", totalOrders: 24, lastOrderAt: "2026-12-03", isActive: true },
  { id: "sup-2", name: "CV Makmur Jaya Grosir", phone: "0813-2890-4411", address: "Jl. Magelang Km 7, Yogyakarta", totalOrders: 18, lastOrderAt: "2026-12-05", isActive: true },
  { id: "sup-3", name: "UD Berkah Tani Mandiri", phone: "0857-4312-9088", address: "Pasar Induk Beras Delanggu, Klaten", totalOrders: 12, lastOrderAt: "2026-11-25", isActive: true },
  { id: "sup-4", name: "Distributor Surya Niaga", phone: "0274-884120", address: "Jl. Solo Km 9, Depok, Sleman", totalOrders: 9, lastOrderAt: "2026-11-29", isActive: true },
];

export const SIM_PURCHASES: SimPurchase[] = [
  { id: "pur-1", invoiceNumber: "PO-202612-018", supplierName: "CV Makmur Jaya Grosir", purchasedAt: "2026-12-05 09:30", itemCount: 5, totalAmount: 4850000, status: "RECEIVED", createdBy: "Admin Demo" },
  { id: "pur-2", invoiceNumber: "PO-202612-017", supplierName: "PT Sumber Pangan Nusantara", purchasedAt: "2026-12-03 14:15", itemCount: 3, totalAmount: 6200000, status: "RECEIVED", createdBy: "Admin Demo" },
  { id: "pur-3", invoiceNumber: "PO-202612-019", supplierName: "UD Berkah Tani Mandiri", purchasedAt: "2026-12-06 08:10", itemCount: 2, totalAmount: 3450000, status: "DRAFT", createdBy: "Admin Demo" },
];

export const SIM_CUSTOMERS: SimCustomer[] = [
  { id: "cust-1", name: "Warung Makan Bu Sari", phone: "0812-3400-5566", address: "Jl. Melati No. 8", creditLimit: 3000000, currentDebt: 850000 },
  { id: "cust-2", name: "Angkringan Mas Joko", phone: "0856-7788-1122", address: "Depan Balai Desa", creditLimit: 1500000, currentDebt: 420000 },
  { id: "cust-3", name: "Ibu Rina (Pelanggan Tetap)", phone: "0819-0022-3344", address: "Perum Griya Asri Blok C2", creditLimit: 1000000, currentDebt: 0 },
];

export const SIM_TRANSACTIONS: SimTransaction[] = [
  {
    id: "trx-1",
    receiptNumber: "INV-20261206-0042",
    dateTime: "06 Des 2026, 11:42",
    cashierName: "Rani (Kasir)",
    customerName: null,
    itemCount: 4,
    totalAmount: 148500,
    paidAmount: 150000,
    remainingDebt: 0,
    paymentMethod: "CASH",
    paymentStatus: "PAID",
    status: "COMPLETED",
  },
  {
    id: "trx-2",
    receiptNumber: "INV-20261206-0041",
    dateTime: "06 Des 2026, 11:25",
    cashierName: "Rani (Kasir)",
    customerName: "Warung Makan Bu Sari",
    itemCount: 6,
    totalAmount: 650000,
    paidAmount: 200000,
    remainingDebt: 450000,
    paymentMethod: "CREDIT_TEMPO",
    paymentStatus: "PARTIAL",
    status: "COMPLETED",
    dueDate: "13 Des 2026",
  },
  {
    id: "trx-3",
    receiptNumber: "INV-20261206-0040",
    dateTime: "06 Des 2026, 10:58",
    cashierName: "Dika (Kasir)",
    customerName: null,
    itemCount: 3,
    totalAmount: 87500,
    paidAmount: 87500,
    remainingDebt: 0,
    paymentMethod: "QRIS",
    paymentStatus: "PAID",
    status: "COMPLETED",
  },
  {
    id: "trx-4",
    receiptNumber: "INV-20261206-0039",
    dateTime: "06 Des 2026, 10:15",
    cashierName: "Rani (Kasir)",
    customerName: "Angkringan Mas Joko",
    itemCount: 5,
    totalAmount: 420000,
    paidAmount: 0,
    remainingDebt: 420000,
    paymentMethod: "CREDIT_TEMPO",
    paymentStatus: "UNPAID",
    status: "COMPLETED",
    dueDate: "10 Des 2026",
  },
  {
    id: "trx-5",
    receiptNumber: "INV-20261206-0038",
    dateTime: "06 Des 2026, 09:40",
    cashierName: "Dika (Kasir)",
    customerName: null,
    itemCount: 2,
    totalAmount: 70000,
    paidAmount: 70000,
    remainingDebt: 0,
    paymentMethod: "CASH",
    paymentStatus: "PAID",
    status: "VOIDED",
  },
  {
    id: "trx-6",
    receiptNumber: "INV-20261206-0037",
    dateTime: "06 Des 2026, 08:50",
    cashierName: "Rani (Kasir)",
    customerName: null,
    itemCount: 7,
    totalAmount: 264000,
    paidAmount: 264000,
    remainingDebt: 0,
    paymentMethod: "TRANSFER",
    paymentStatus: "PAID",
    status: "COMPLETED",
  },
];

export const SIM_STOCK_MOVEMENTS: SimStockMovement[] = [
  { id: "mov-1", createdAt: "06 Des 2026, 11:42", productName: "Beras Pandan Wangi Premium", type: "OUT_SALE", qtyChange: -2.5, unit: "kg", stockBefore: 128, stockAfter: 125.5, reference: "INV-20261206-0042", actor: "Rani (Kasir)" },
  { id: "mov-2", createdAt: "06 Des 2026, 11:25", productName: "Minyak Goreng Kita Pouch 2L", type: "OUT_SALE", qtyChange: -6, unit: "pcs", stockBefore: 14, stockAfter: 8, reference: "INV-20261206-0041", actor: "Rani (Kasir)" },
  { id: "mov-3", createdAt: "06 Des 2026, 09:45", productName: "Minyak Goreng Kita Pouch 2L", type: "IN_VOID", qtyChange: 2, unit: "pcs", stockBefore: 12, stockAfter: 14, reference: "VOID INV-0038", actor: "Admin Demo" },
  { id: "mov-4", createdAt: "05 Des 2026, 09:30", productName: "Indomie Goreng Original", type: "IN_PURCHASE", qtyChange: 200, unit: "pcs", stockBefore: 24, stockAfter: 224, reference: "PO-202612-018", actor: "Admin Demo" },
  { id: "mov-5", createdAt: "04 Des 2026, 18:10", productName: "Gula Pasir Putih Curah", type: "OPNAME_OUT", qtyChange: -0.75, unit: "kg", stockBefore: 13, stockAfter: 12.25, reference: "OPN-202612-01", actor: "Admin Demo" },
];

export const SIM_USERS: SimUser[] = [
  { id: "usr-1", name: "Bapak Hendra (Pemilik)", username: "admin", role: "ADMIN", hasAdminPin: true, isActive: true, lastLogin: "06 Des 2026, 07:30" },
  { id: "usr-2", name: "Rani Oktaviani", username: "kasir1", role: "CASHIER", hasAdminPin: false, isActive: true, lastLogin: "06 Des 2026, 07:45" },
  { id: "usr-3", name: "Dika Pratama", username: "kasir2", role: "CASHIER", hasAdminPin: false, isActive: true, lastLogin: "06 Des 2026, 08:00" },
  { id: "usr-4", name: "Sinta Dewi", username: "kasir3", role: "CASHIER", hasAdminPin: false, isActive: false, lastLogin: "19 Nov 2026, 17:10" },
];

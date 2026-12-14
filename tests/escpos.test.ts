import assert from "node:assert/strict";
import test from "node:test";
import {
  buildEscPosReceiptBytes,
  formatEscPosTextLines,
  getColumnsForPaper,
  type EscPosReceiptData,
} from "../src/lib/printer/escpos";

const BASE_RECEIPT: EscPosReceiptData = {
  storeName: "Toko Sembako Berkah Jaya",
  address: "Jl. Raya Pasar Baru No. 42, Sleman",
  phone: "0812-0000-1234",
  receiptNumber: "INV-20261207-AABBCC",
  dateTime: "07 Des 2026, 18:10",
  cashierName: "Rani (Kasir)",
  items: [
    {
      name: "Beras Pandan Wangi Premium",
      qty: 2.5,
      unit: "kg",
      unitPrice: 16000,
      subtotal: 40000,
    },
  ],
  subtotal: 40000,
  discountAmount: 2000,
  totalAmount: 38000,
  paidAmount: 50000,
  changeAmount: 12000,
  paymentMethod: "CASH",
  footer: "Terima kasih sudah berbelanja.",
  paperWidth: "58mm",
};

test("1. Format struk 58mm tidak melebihi 32 karakter per baris dan memuat seluruh info wajib", () => {
  assert.equal(getColumnsForPaper("58mm"), 32);
  const lines = formatEscPosTextLines(BASE_RECEIPT);
  for (const line of lines) {
    assert.ok(line.length <= 32, `Baris melebihi 32 karakter: "${line}"`);
  }
  const fullText = lines.join("\n");
  assert.match(fullText, /TOKO SEMBAKO BERKAH JAYA/);
  assert.match(fullText, /INV-20261207-AABBCC/);
  assert.match(fullText, /Rani \(Kasir\)/);
  assert.match(fullText, /Subtotal/);
  assert.match(fullText, /Diskon/);
  assert.match(fullText, /TOTAL/);
  assert.match(fullText, /Kembali/);
  assert.match(fullText, /Terima kasih/);
});

test("2. Format struk 80mm mendukung 48 karakter dan menandai CETAK ULANG (COPY)", () => {
  assert.equal(getColumnsForPaper("80mm"), 48);
  const lines = formatEscPosTextLines({
    ...BASE_RECEIPT,
    paperWidth: "80mm",
    isReprint: true,
  });
  for (const line of lines) {
    assert.ok(line.length <= 48, `Baris melebihi 48 karakter: "${line}"`);
  }
  assert.match(lines.join("\n"), /CETAK ULANG \(COPY\)/);
});

test("3. Payload biner ESC/POS menyertakan ESC @, ESC p (drawer), dan GS V (cut)", () => {
  const bytes = buildEscPosReceiptBytes(BASE_RECEIPT, { openCashDrawer: true });
  assert.ok(bytes.length > 50);
  // ESC @ = 0x1b 0x40 di awal buffer
  assert.equal(bytes[0], 0x1b);
  assert.equal(bytes[1], 0x40);
  // GS V B 0 = 0x1d 0x56 0x42 0x00 di akhir buffer
  assert.deepEqual(Array.from(bytes.slice(-4)), [0x1d, 0x56, 0x42, 0x00]);
  // ESC p = 0x1b 0x70 sebelum cut
  assert.deepEqual(Array.from(bytes.slice(-9, -4)), [0x1b, 0x70, 0x00, 0x19, 0xfa]);
});

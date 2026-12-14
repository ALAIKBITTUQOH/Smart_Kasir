/**
 * Abstraksi & Encoder ESC/POS untuk Printer Thermal (58mm / 80mm).
 * Dirancang agar dapat diuji tanpa perangkat printer fisik terhubung,
 * serta siap disambungkan ke WebUSB / WebSerial API pada tahap lanjutan.
 */

export type PaperWidth = "58mm" | "80mm";

export interface EscPosReceiptItem {
  name: string;
  qty: number;
  unit: string;
  unitPrice: number;
  subtotal: number;
}

export interface EscPosReceiptData {
  storeName: string;
  address: string;
  phone: string;
  receiptNumber: string;
  dateTime: string;
  cashierName: string;
  customerName?: string | null;
  items: EscPosReceiptItem[];
  subtotal: number;
  discountAmount: number;
  totalAmount: number;
  paidAmount: number;
  changeAmount: number;
  remainingDebt?: number;
  paymentMethod: string;
  footer: string;
  isReprint?: boolean;
  paperWidth: PaperWidth;
}

export const ESC_POS_COMMANDS = {
  INIT: [0x1b, 0x40], // ESC @
  ALIGN_LEFT: [0x1b, 0x61, 0x00],
  ALIGN_CENTER: [0x1b, 0x61, 0x01],
  BOLD_ON: [0x1b, 0x45, 0x01],
  BOLD_OFF: [0x1b, 0x45, 0x00],
  CUT_PARTIAL: [0x1d, 0x56, 0x42, 0x00], // GS V B 0
  KICK_DRAWER: [0x1b, 0x70, 0x00, 0x19, 0xfa], // ESC p 0 25 250
} as const;

export function getColumnsForPaper(paperWidth: PaperWidth): number {
  return paperWidth === "80mm" ? 48 : 32;
}

function formatMoneyPlain(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

function padTwoColumns(left: string, right: string, width: number): string {
  const cleanLeft = left.slice(0, Math.max(1, width - right.length - 1));
  const spaces = Math.max(1, width - cleanLeft.length - right.length);
  return `${cleanLeft}${" ".repeat(spaces)}${right}`;
}

function wrapCenter(text: string, width: number): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const w of words) {
    if (!current) {
      current = w.slice(0, width);
    } else if (current.length + 1 + w.length <= width) {
      current += ` ${w}`;
    } else {
      lines.push(current);
      current = w.slice(0, width);
    }
  }
  if (current) lines.push(current);
  return lines.map((line) => {
    const padLeft = Math.max(0, Math.floor((width - line.length) / 2));
    return " ".repeat(padLeft) + line;
  });
}

export function formatEscPosTextLines(data: EscPosReceiptData): string[] {
  const width = getColumnsForPaper(data.paperWidth);
  const divider = "-".repeat(width);
  const lines: string[] = [];

  lines.push(...wrapCenter(data.storeName.toUpperCase(), width));
  lines.push(...wrapCenter(data.address, width));
  lines.push(...wrapCenter(`Telp: ${data.phone}`, width));
  lines.push(divider);

  if (data.isReprint) {
    lines.push(...wrapCenter("*** CETAK ULANG (COPY) ***", width));
    lines.push(divider);
  }

  lines.push(padTwoColumns("No", data.receiptNumber, width));
  lines.push(padTwoColumns("Tgl", data.dateTime, width));
  lines.push(padTwoColumns("Kasir", data.cashierName, width));
  if (data.customerName) {
    lines.push(padTwoColumns("Pelanggan", data.customerName, width));
  }
  lines.push(divider);

  for (const item of data.items) {
    lines.push(item.name.slice(0, width));
    const qtyDetail = `  ${item.qty} ${item.unit} x ${formatMoneyPlain(item.unitPrice)}`;
    lines.push(padTwoColumns(qtyDetail, formatMoneyPlain(item.subtotal), width));
  }

  lines.push(divider);
  lines.push(padTwoColumns("Subtotal", formatMoneyPlain(data.subtotal), width));
  if (data.discountAmount > 0) {
    lines.push(
      padTwoColumns("Diskon", `-${formatMoneyPlain(data.discountAmount)}`, width)
    );
  }
  lines.push(padTwoColumns("TOTAL", formatMoneyPlain(data.totalAmount), width));
  lines.push(
    padTwoColumns(
      `Bayar (${data.paymentMethod})`,
      formatMoneyPlain(data.paidAmount),
      width
    )
  );
  if ((data.remainingDebt ?? 0) > 0) {
    lines.push(
      padTwoColumns("Sisa Tempo", formatMoneyPlain(data.remainingDebt ?? 0), width)
    );
  } else {
    lines.push(padTwoColumns("Kembali", formatMoneyPlain(data.changeAmount), width));
  }

  lines.push(divider);
  lines.push(...wrapCenter(data.footer, width));
  lines.push("");
  lines.push("");

  return lines;
}

/**
 * Menghasilkan buffer biner ESC/POS (Uint8Array) yang siap dikirim ke
 * WebUSB / WebSerial / Print Bridge pada tahap lanjutan.
 */
export function buildEscPosReceiptBytes(
  data: EscPosReceiptData,
  options: { openCashDrawer?: boolean } = {}
): Uint8Array {
  const encoder = new TextEncoder();
  const chunks: number[] = [...ESC_POS_COMMANDS.INIT];

  const lines = formatEscPosTextLines(data);
  for (const line of lines) {
    chunks.push(...encoder.encode(`${line}\n`));
  }

  if (options.openCashDrawer && data.paymentMethod === "CASH") {
    chunks.push(...ESC_POS_COMMANDS.KICK_DRAWER);
  }
  chunks.push(...ESC_POS_COMMANDS.CUT_PARTIAL);

  return new Uint8Array(chunks);
}

export function checkBrowserPrinterSupport(): {
  webUsbSupported: boolean;
  webSerialSupported: boolean;
  browserPrintSupported: boolean;
} {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return {
      webUsbSupported: false,
      webSerialSupported: false,
      browserPrintSupported: false,
    };
  }
  const nav = navigator as Navigator & { usb?: unknown; serial?: unknown };
  return {
    webUsbSupported: Boolean(nav.usb),
    webSerialSupported: Boolean(nav.serial),
    browserPrintSupported: typeof window.print === "function",
  };
}

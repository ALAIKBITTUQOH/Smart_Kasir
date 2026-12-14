"use client";

import { useState } from "react";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatRupiah } from "@/lib/format";
import { SIM_STORE_INFO } from "@/lib/simulation-data";

export interface ReceiptLineItem {
  name: string;
  qty: number;
  unit: string;
  price: number;
  subtotal: number;
}

export interface ThermalReceiptStoreInfo {
  storeName: string;
  address: string;
  phone: string;
  receiptFooter: string;
}

interface ThermalReceiptPreviewProps {
  receiptNumber: string;
  dateTime: string;
  cashierName: string;
  customerName?: string | null;
  items: ReceiptLineItem[];
  subtotal?: number;
  discountAmount?: number;
  totalAmount: number;
  paidAmount: number;
  changeAmount: number;
  remainingDebt?: number;
  paymentMethod: string;
  isReprint?: boolean;
  isSimulation?: boolean;
  paperWidth?: "58mm" | "80mm";
  allowPaperSwitch?: boolean;
  showPrintButton?: boolean;
  storeInfo?: ThermalReceiptStoreInfo;
}

export function ThermalReceiptPreview({
  receiptNumber,
  dateTime,
  cashierName,
  customerName,
  items,
  subtotal,
  discountAmount = 0,
  totalAmount,
  paidAmount,
  changeAmount,
  remainingDebt = 0,
  paymentMethod,
  isReprint = false,
  isSimulation = false,
  paperWidth: initialPaperWidth = "58mm",
  allowPaperSwitch = false,
  showPrintButton = true,
  storeInfo,
}: ThermalReceiptPreviewProps) {
  const [selectedWidth, setSelectedWidth] = useState<"58mm" | "80mm">(initialPaperWidth);
  const activeWidth = allowPaperSwitch ? selectedWidth : initialPaperWidth;
  const computedSubtotal =
    subtotal ?? items.reduce((sum, item) => sum + item.subtotal, 0);

  const store = storeInfo ?? {
    storeName: SIM_STORE_INFO.storeName.replace(" (Simulasi)", ""),
    address: SIM_STORE_INFO.address,
    phone: SIM_STORE_INFO.phone,
    receiptFooter: SIM_STORE_INFO.receiptFooter,
  };

  return (
    <div className="flex flex-col items-center gap-3">
      {allowPaperSwitch && (
        <div className="no-print inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
          <Button
            type="button"
            size="xs"
            variant={activeWidth === "58mm" ? "default" : "ghost"}
            className={activeWidth === "58mm" ? "bg-blue-600 text-white" : "text-slate-600"}
            onClick={() => setSelectedWidth("58mm")}
          >
            58 mm
          </Button>
          <Button
            type="button"
            size="xs"
            variant={activeWidth === "80mm" ? "default" : "ghost"}
            className={activeWidth === "80mm" ? "bg-blue-600 text-white" : "text-slate-600"}
            onClick={() => setSelectedWidth("80mm")}
          >
            80 mm
          </Button>
        </div>
      )}

      <div
        data-paper-width={activeWidth}
        className={`thermal-print-area box-border rounded-lg border border-dashed border-slate-300 bg-white p-3 font-mono text-[11px] leading-snug text-slate-900 shadow-xs print:rounded-none print:border-0 print:shadow-none ${
          activeWidth === "58mm"
            ? "w-[58mm] max-w-full"
            : "w-[80mm] max-w-full"
        }`}
      >
        <div className="text-center break-words">
          <div className="text-xs font-bold uppercase">{store.storeName}</div>
          <div className="text-[10px] text-slate-700">{store.address}</div>
          <div className="text-[10px] text-slate-700">Telp: {store.phone}</div>
        </div>

        <div className="my-2 border-t border-dashed border-slate-400" />
        {isSimulation && (
          <div className="text-center text-[10px] font-bold text-blue-700">
            [CONTOH STRUK SIMULASI]
          </div>
        )}
        {isReprint && (
          <div className="text-center text-[10px] font-bold">
            *** CETAK ULANG (COPY) ***
          </div>
        )}

        <div className="mt-1 space-y-0.5 text-[10px]">
          <div className="flex justify-between gap-2">
            <span>Invoice</span>
            <span className="font-semibold text-right break-all">{receiptNumber}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span>Waktu</span>
            <span className="text-right">{dateTime}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span>Kasir</span>
            <span className="text-right">{cashierName}</span>
          </div>
          {customerName && (
            <div className="flex justify-between gap-2">
              <span>Pelanggan</span>
              <span className="text-right">{customerName}</span>
            </div>
          )}
        </div>

        <div className="my-2 border-t border-dashed border-slate-400" />

        <div className="space-y-1.5">
          {items.map((item, idx) => (
            <div key={idx} className="break-words">
              <div className="font-semibold">{item.name}</div>
              <div className="flex justify-between gap-2 text-[10px]">
                <span>
                  {item.qty} {item.unit} x {formatRupiah(item.price)}
                </span>
                <span className="shrink-0 tabular-nums">{formatRupiah(item.subtotal)}</span>
              </div>
            </div>
          ))}
        </div>

        <div className="my-2 border-t border-dashed border-slate-400" />

        <div className="space-y-0.5 text-[11px]">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span className="tabular-nums">{formatRupiah(computedSubtotal)}</span>
          </div>
          {discountAmount > 0 && (
            <div className="flex justify-between">
              <span>Diskon</span>
              <span className="tabular-nums">-{formatRupiah(discountAmount)}</span>
            </div>
          )}
          <div className="flex justify-between border-t border-dashed border-slate-300 pt-1 font-bold">
            <span>TOTAL</span>
            <span className="tabular-nums">{formatRupiah(totalAmount)}</span>
          </div>
          <div className="flex justify-between">
            <span>Diterima ({paymentMethod})</span>
            <span className="tabular-nums">{formatRupiah(paidAmount)}</span>
          </div>
          {remainingDebt > 0 ? (
            <div className="flex justify-between font-semibold text-amber-800">
              <span>Sisa Tempo</span>
              <span className="tabular-nums">{formatRupiah(remainingDebt)}</span>
            </div>
          ) : (
            <div className="flex justify-between font-semibold">
              <span>Kembalian</span>
              <span className="tabular-nums">{formatRupiah(changeAmount)}</span>
            </div>
          )}
        </div>

        <div className="my-2 border-t border-dashed border-slate-400" />
        <p className="text-center text-[10px] text-slate-700 break-words">
          {store.receiptFooter}
        </p>
      </div>

      {showPrintButton && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="no-print gap-1.5 border-blue-200 text-blue-700 hover:bg-blue-50"
          onClick={() => window.print()}
        >
          <Printer className="size-4" />
          Cetak Struk ({activeWidth})
        </Button>
      )}
    </div>
  );
}

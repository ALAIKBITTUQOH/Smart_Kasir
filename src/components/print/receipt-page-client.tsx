"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Cpu, Printer, Usb } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ThermalReceiptPreview } from "@/components/shared/thermal-receipt-preview";
import {
  buildEscPosReceiptBytes,
  checkBrowserPrinterSupport,
  formatEscPosTextLines,
  type PaperWidth,
} from "@/lib/printer/escpos";

interface ReceiptPageClientProps {
  receiptNumber: string;
  dateTime: string;
  cashierName: string;
  customerName: string | null;
  items: Array<{
    name: string;
    qty: number;
    unit: string;
    price: number;
    subtotal: number;
  }>;
  subtotal: number;
  discountAmount: number;
  totalAmount: number;
  paidAmount: number;
  changeAmount: number;
  remainingDebt: number;
  paymentMethod: string;
  isReprint: boolean;
  defaultPaperWidth: PaperWidth;
  storeInfo: {
    storeName: string;
    address: string;
    phone: string;
    receiptFooter: string;
  };
}

export function ReceiptPageClient(props: ReceiptPageClientProps) {
  const [paperWidth, setPaperWidth] = useState<PaperWidth>(props.defaultPaperWidth);
  const [showEscPos, setShowEscPos] = useState(false);

  const escPosPreview = useMemo(() => {
    const data = {
      storeName: props.storeInfo.storeName,
      address: props.storeInfo.address,
      phone: props.storeInfo.phone,
      receiptNumber: props.receiptNumber,
      dateTime: props.dateTime,
      cashierName: props.cashierName,
      customerName: props.customerName,
      items: props.items.map((i) => ({
        name: i.name,
        qty: i.qty,
        unit: i.unit,
        unitPrice: i.price,
        subtotal: i.subtotal,
      })),
      subtotal: props.subtotal,
      discountAmount: props.discountAmount,
      totalAmount: props.totalAmount,
      paidAmount: props.paidAmount,
      changeAmount: props.changeAmount,
      remainingDebt: props.remainingDebt,
      paymentMethod: props.paymentMethod,
      footer: props.storeInfo.receiptFooter,
      isReprint: props.isReprint,
      paperWidth,
    };
    const lines = formatEscPosTextLines(data);
    const bytes = buildEscPosReceiptBytes(data, { openCashDrawer: true });
    return {
      text: lines.join("\n"),
      byteLength: bytes.length,
    };
  }, [props, paperWidth]);

  const support = checkBrowserPrinterSupport();

  return (
    <div className="min-h-screen bg-slate-100 py-6 px-4 print:min-h-0 print:bg-white print:p-0">
      {/* Control Toolbar - Hidden saat mencetak */}
      <div className="no-print mx-auto mb-6 flex max-w-2xl flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
        <div className="flex items-center gap-2">
          <Link href="/transactions">
            <Button variant="outline" size="sm" className="gap-1.5">
              <ArrowLeft className="size-4" />
              Riwayat
            </Button>
          </Link>
          <Link href="/pos">
            <Button variant="ghost" size="sm">
              Ke Kasir
            </Button>
          </Link>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            <Button
              type="button"
              size="xs"
              variant={paperWidth === "58mm" ? "default" : "ghost"}
              className={paperWidth === "58mm" ? "bg-blue-600 text-white" : "text-slate-600"}
              onClick={() => setPaperWidth("58mm")}
            >
              Kertas 58 mm
            </Button>
            <Button
              type="button"
              size="xs"
              variant={paperWidth === "80mm" ? "default" : "ghost"}
              className={paperWidth === "80mm" ? "bg-blue-600 text-white" : "text-slate-600"}
              onClick={() => setPaperWidth("80mm")}
            >
              Kertas 80 mm
            </Button>
          </div>

          <Button
            type="button"
            size="sm"
            variant="outline"
            className="gap-1.5 border-blue-200 text-blue-700 hover:bg-blue-50"
            onClick={() => setShowEscPos((s) => !s)}
          >
            <Cpu className="size-4" />
            Uji ESC/POS
          </Button>

          <Button
            type="button"
            size="sm"
            className="gap-1.5 bg-blue-600 text-white hover:bg-blue-700"
            onClick={() => window.print()}
          >
            <Printer className="size-4" />
            Cetak Struk ({paperWidth})
          </Button>
        </div>
      </div>

      {/* Receipt Area */}
      <div className="flex justify-center">
        <ThermalReceiptPreview
          receiptNumber={props.receiptNumber}
          dateTime={props.dateTime}
          cashierName={props.cashierName}
          customerName={props.customerName}
          items={props.items}
          subtotal={props.subtotal}
          discountAmount={props.discountAmount}
          totalAmount={props.totalAmount}
          paidAmount={props.paidAmount}
          changeAmount={props.changeAmount}
          remainingDebt={props.remainingDebt}
          paymentMethod={props.paymentMethod}
          isReprint={props.isReprint}
          paperWidth={paperWidth}
          showPrintButton={false}
          storeInfo={props.storeInfo}
        />
      </div>

      {/* ESC/POS Advanced Staging Panel (Tidak ikut tercetak) */}
      {showEscPos && (
        <Card className="no-print mx-auto mt-6 max-w-2xl border-blue-200 bg-white shadow-xs">
          <CardHeader className="border-b border-slate-100 pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Usb className="size-4 text-blue-600" />
                Simulasi Payload ESC/POS ({paperWidth} • {escPosPreview.byteLength} bytes)
              </CardTitle>
              <div className="flex gap-1.5">
                <Badge variant="outline" className="text-[10px]">
                  WebUSB: {support.webUsbSupported ? "Didukung Browser" : "Tidak Tersedia"}
                </Badge>
                <Badge variant="outline" className="text-[10px]">
                  WebSerial: {support.webSerialSupported ? "Didukung Browser" : "Tidak Tersedia"}
                </Badge>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 pt-4">
            <p className="text-xs text-slate-600">
              Buffer perintah biner ESC/POS (`ESC @` + teks rata kolom + `ESC p` buka laci kasir +
              `GS V` potong kertas) sudah terbentuk dan siap dikirim ke printer thermal USB/Bluetooth
              saat perangkat disambungkan.
            </p>
            <pre className="max-h-72 overflow-auto rounded-lg bg-slate-900 p-3 font-mono text-[11px] leading-relaxed text-slate-100">
              {escPosPreview.text}
            </pre>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

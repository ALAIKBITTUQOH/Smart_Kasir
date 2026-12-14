"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CreditCard, ExternalLink, Printer, Search, Wallet } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader } from "@/components/shared/page-header";
import { SimulationBadge } from "@/components/shared/simulation-badge";
import { ThermalReceiptPreview } from "@/components/shared/thermal-receipt-preview";
import { formatDateTimeWIB, formatRupiah } from "@/lib/format";
import { SIM_CUSTOMERS } from "@/lib/simulation-data";

interface DbSaleListRow {
  id: string;
  receiptNumber: string;
  createdAt: string;
  subtotal: string | number;
  discountAmount: string | number;
  totalAmount: string | number;
  paidAmount: string | number;
  changeAmount: string | number;
  remainingDebt: string | number;
  paymentStatus: "PAID" | "PARTIAL" | "UNPAID";
  status: "COMPLETED" | "VOIDED";
  cashier: { name: string };
  payments: Array<{ method: string; amount: string | number }>;
  items: Array<{
    id: string;
    productNameSnapshot: string;
    unitNameSnapshot: string;
    qty: string | number;
    unitPrice: string | number;
    subtotal: string | number;
  }>;
}

export default function TransactionsPage() {
  const [sales, setSales] = useState<DbSaleListRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedSale, setSelectedSale] = useState<DbSaleListRow | null>(null);
  const [payDebtCustomer, setPayDebtCustomer] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/pos/sales")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data?.sales) {
          setSales(data.sales);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const filtered = sales.filter(
    (t) =>
      t.receiptNumber.toLowerCase().includes(search.toLowerCase()) ||
      t.cashier.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Riwayat Transaksi & Cetak Ulang Struk"
        description="Daftar transaksi penjualan dari PostgreSQL dengan cetak ulang struk thermal 58mm / 80mm [COPY]."
        showSimulationBadge={false}
      />

      <Tabs defaultValue="sales" className="space-y-4">
        <TabsList className="bg-blue-50/80 p-1">
          <TabsTrigger value="sales">Transaksi Penjualan (DB Live)</TabsTrigger>
          <TabsTrigger value="kasbon">Piutang / Kasbon (Simulasi UI)</TabsTrigger>
        </TabsList>

        <TabsContent value="sales">
          <Card className="border-slate-200 bg-white shadow-xs">
            <CardHeader className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <CardTitle className="text-base font-semibold">
                  Daftar Transaksi ({filtered.length})
                </CardTitle>
                <Badge className="bg-emerald-50 text-emerald-700 hover:bg-emerald-50">
                  PostgreSQL Live
                </Badge>
              </div>
              <div className="relative w-full sm:w-72">
                <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari no. invoice atau kasir..."
                  className="pl-9"
                />
              </div>
            </CardHeader>

            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50/80">
                    <TableHead>No. Invoice</TableHead>
                    <TableHead>Waktu</TableHead>
                    <TableHead>Kasir</TableHead>
                    <TableHead>Metode</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Cetak Ulang</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell colSpan={7} className="py-8 text-center text-xs text-slate-500">
                        Memuat riwayat transaksi dari PostgreSQL...
                      </TableCell>
                    </TableRow>
                  ) : filtered.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="py-8 text-center text-xs text-slate-500">
                        Belum ada transaksi tercatat. Lakukan transaksi di halaman Kasir POS.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filtered.map((trx) => {
                      const method = trx.payments[0]?.method ?? "CASH";
                      return (
                        <TableRow key={trx.id}>
                          <TableCell className="font-mono text-xs font-semibold text-blue-700">
                            {trx.receiptNumber}
                          </TableCell>
                          <TableCell className="text-xs text-slate-600">
                            {formatDateTimeWIB(trx.createdAt)}
                          </TableCell>
                          <TableCell className="text-xs">{trx.cashier.name}</TableCell>
                          <TableCell>
                            <Badge variant="outline" className="border-blue-200 bg-blue-50 text-blue-700">
                              {method === "CREDIT_TEMPO" ? "Tempo" : method}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right font-semibold tabular-nums">
                            {formatRupiah(Number(trx.totalAmount))}
                          </TableCell>
                          <TableCell>
                            {trx.status === "VOIDED" ? (
                              <Badge className="bg-rose-50 text-rose-700 hover:bg-rose-50">
                                VOID
                              </Badge>
                            ) : trx.paymentStatus !== "PAID" ? (
                              <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100">
                                {trx.paymentStatus}
                              </Badge>
                            ) : (
                              <Badge className="bg-emerald-50 text-emerald-700 hover:bg-emerald-50">
                                Lunas
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-1.5">
                              <Button
                                variant="outline"
                                size="xs"
                                className="gap-1 border-blue-200 text-blue-700 hover:bg-blue-50"
                                onClick={() => setSelectedSale(trx)}
                              >
                                <Printer className="size-3.5" />
                                Pratinjau
                              </Button>
                              <Link href={`/receipts/${trx.id}?reprint=1`}>
                                <Button size="xs" className="gap-1 bg-blue-600 text-white hover:bg-blue-700">
                                  <ExternalLink className="size-3.5" />
                                  Struk [COPY]
                                </Button>
                              </Link>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="kasbon">
          <Card className="border-slate-200 bg-white shadow-xs">
            <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-2">
                <CardTitle className="flex items-center gap-2 text-base font-semibold">
                  <CreditCard className="size-4 text-blue-600" />
                  Buku Piutang / Kasbon Pelanggan
                </CardTitle>
                <SimulationBadge />
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50/80">
                    <TableHead>Pelanggan</TableHead>
                    <TableHead>Telepon & Alamat</TableHead>
                    <TableHead className="text-right">Plafon Kredit</TableHead>
                    <TableHead className="text-right">Piutang Berjalan</TableHead>
                    <TableHead className="text-right">Sisa Limit</TableHead>
                    <TableHead className="text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {SIM_CUSTOMERS.map((cust) => (
                    <TableRow key={cust.id}>
                      <TableCell className="font-semibold text-slate-900">{cust.name}</TableCell>
                      <TableCell className="text-xs text-slate-600">
                        <div>{cust.phone}</div>
                        <div className="text-slate-400">{cust.address}</div>
                      </TableCell>
                      <TableCell className="text-right text-xs tabular-nums">
                        {formatRupiah(cust.creditLimit)}
                      </TableCell>
                      <TableCell className="text-right font-bold text-amber-700 tabular-nums">
                        {formatRupiah(cust.currentDebt)}
                      </TableCell>
                      <TableCell className="text-right text-xs font-medium text-emerald-700 tabular-nums">
                        {formatRupiah(cust.creditLimit - cust.currentDebt)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="xs"
                          disabled={cust.currentDebt === 0}
                          onClick={() => setPayDebtCustomer(cust.name)}
                          className="gap-1 bg-blue-600 text-white hover:bg-blue-700"
                        >
                          <Wallet className="size-3.5" />
                          Catat Bayar
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Reprint Thermal Modal */}
      <Dialog open={!!selectedSale} onOpenChange={(o) => !o && setSelectedSale(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Cetak Ulang Struk Thermal [COPY]</DialogTitle>
            <DialogDescription>
              Pilih ukuran kertas 58 mm atau 80 mm, atau buka halaman struk khusus untuk pencetakan bersih.
            </DialogDescription>
          </DialogHeader>
          {selectedSale && (
            <div className="space-y-3">
              <ThermalReceiptPreview
                receiptNumber={selectedSale.receiptNumber}
                dateTime={formatDateTimeWIB(selectedSale.createdAt)}
                cashierName={selectedSale.cashier.name}
                items={selectedSale.items.map((item) => ({
                  name: item.productNameSnapshot,
                  qty: Number(item.qty),
                  unit: item.unitNameSnapshot,
                  price: Number(item.unitPrice),
                  subtotal: Number(item.subtotal),
                }))}
                subtotal={Number(selectedSale.subtotal)}
                discountAmount={Number(selectedSale.discountAmount)}
                totalAmount={Number(selectedSale.totalAmount)}
                paidAmount={Number(selectedSale.paidAmount)}
                changeAmount={Number(selectedSale.changeAmount)}
                remainingDebt={Number(selectedSale.remainingDebt)}
                paymentMethod={selectedSale.payments[0]?.method ?? "CASH"}
                isReprint
                allowPaperSwitch
              />
              <Link href={`/receipts/${selectedSale.id}?reprint=1`} className="block">
                <Button variant="secondary" size="sm" className="w-full">
                  Buka Halaman Struk Khusus
                </Button>
              </Link>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Collect Kasbon Modal */}
      <Dialog open={!!payDebtCustomer} onOpenChange={(o) => !o && setPayDebtCustomer(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Pelunasan / Cicilan Kasbon — {payDebtCustomer}</DialogTitle>
            <DialogDescription>
              Pratinjau UI pencatatan pelunasan piutang pelanggan.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Nominal Pembayaran</Label>
              <Input type="number" defaultValue="250000" />
            </div>
            <div className="space-y-1.5">
              <Label>Metode Pembayaran</Label>
              <Select defaultValue="CASH">
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="CASH">Tunai (Masuk Laci Shift)</SelectItem>
                  <SelectItem value="TRANSFER">Transfer Bank</SelectItem>
                  <SelectItem value="QRIS">QRIS</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPayDebtCustomer(null)}>
              Batal
            </Button>
            <Button
              className="bg-blue-600 text-white hover:bg-blue-700"
              onClick={() => setPayDebtCustomer(null)}
            >
              Catat Pelunasan (Simulasi UI)
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

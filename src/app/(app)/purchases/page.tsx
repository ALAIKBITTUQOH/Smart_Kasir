"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Plus, ShoppingBag } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
  DialogTrigger,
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
import { PageHeader } from "@/components/shared/page-header";
import { formatDateTimeWIB, formatRupiah } from "@/lib/format";

interface PurchaseRow {
  id: string;
  invoiceNumber: string;
  supplierName: string;
  purchasedAt: string;
  itemCount: number;
  totalAmount: number;
  status: "RECEIVED" | "DRAFT" | "CANCELLED";
  createdBy: string;
}

interface OptionItem {
  id: string;
  name: string;
  code?: string;
}

export default function PurchasesPage() {
  const [purchases, setPurchases] = useState<PurchaseRow[]>([]);
  const [suppliers, setSuppliers] = useState<OptionItem[]>([]);
  const [products, setProducts] = useState<OptionItem[]>([]);
  const [units, setUnits] = useState<OptionItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [productId, setProductId] = useState("");
  const [unitId, setUnitId] = useState("");
  const [conversionFactor, setConversionFactor] = useState("1");
  const [qty, setQty] = useState("10");
  const [unitCost, setUnitCost] = useState("13500");
  const [batchNumber, setBatchNumber] = useState("");
  const [expiryDate, setExpiryDate] = useState("");

  const reload = useCallback(async () => {
    const res = await fetch("/api/admin/purchases");
    if (res.ok) {
      const data = await res.json();
      setPurchases(data.purchases ?? []);
      setSuppliers(data.suppliers ?? []);
      setProducts(data.products ?? []);
      setUnits(data.units ?? []);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/purchases")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        setPurchases(data.purchases ?? []);
        setSuppliers(data.suppliers ?? []);
        setProducts(data.products ?? []);
        setUnits(data.units ?? []);
        if (data.suppliers?.[0]?.id) setSupplierId(data.suppliers[0].id);
        if (data.products?.[0]?.id) setProductId(data.products[0].id);
        if (data.units?.[0]?.id) setUnitId(data.units[0].id);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function openNewDialog() {
    setError(null);
    setInvoiceNumber(`PO-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${Math.floor(100 + Math.random() * 900)}`);
    setBatchNumber(`BCH-${Math.floor(1000 + Math.random() * 9000)}`);
    setOpen(true);
  }

  async function handleReceivePurchase(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/admin/purchases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          supplierId,
          invoiceNumber,
          items: [
            {
              productId,
              unitId,
              conversionFactor: Number(conversionFactor) || 1,
              qty: Number(qty) || 0,
              unitCost: Number(unitCost) || 0,
              batchNumber,
              expiryDate: expiryDate || null,
            },
          ],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Gagal mencatat pembelian.");
        return;
      }
      setOpen(false);
      await reload();
    } finally {
      setSaving(false);
    }
  }

  const totalPurchaseAmount = purchases.reduce((sum, p) => sum + p.totalAmount, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pembelian & Restock Supplier"
        description="Catat penerimaan barang masuk dalam satuan beli beserta nomor batch & tanggal kedaluwarsa untuk stok FIFO/FEFO."
        showSimulationBadge={false}
        actions={
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger
              render={
                <Button
                  size="sm"
                  onClick={openNewDialog}
                  className="gap-1.5 bg-blue-600 text-white hover:bg-blue-700"
                />
              }
            >
              <Plus className="size-4" />
              Buat Nota Pembelian
            </DialogTrigger>
            <DialogContent className="sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>Terima Barang / Pembelian Supplier</DialogTitle>
                <DialogDescription>
                  Menambah stok produk secara atomik, memperbarui HPP rata-rata, dan membuat baris Batch FEFO baru.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleReceivePurchase} className="space-y-4 py-2">
                {error && (
                  <Alert variant="destructive" className="border-rose-200 bg-rose-50 text-rose-800">
                    <AlertCircle className="size-4" />
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                )}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>No. Faktur Supplier</Label>
                    <Input
                      required
                      value={invoiceNumber}
                      onChange={(e) => setInvoiceNumber(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Supplier</Label>
                    <Select value={supplierId} onValueChange={(v) => setSupplierId(v ?? "")}>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Pilih supplier" />
                      </SelectTrigger>
                      <SelectContent>
                        {suppliers.map((s) => (
                          <SelectItem key={s.id} value={s.id}>
                            {s.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-3 rounded-xl border border-blue-100 bg-blue-50/40 p-3">
                  <div className="text-xs font-semibold text-blue-900">
                    Detail Item & Batch Kedaluwarsa
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Produk</Label>
                    <Select value={productId} onValueChange={(v) => setProductId(v ?? "")}>
                      <SelectTrigger className="w-full bg-white">
                        <SelectValue placeholder="Pilih produk" />
                      </SelectTrigger>
                      <SelectContent>
                        {products.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="space-y-1">
                      <Label className="text-xs">Qty Beli</Label>
                      <Input
                        required
                        type="number"
                        step="0.1"
                        value={qty}
                        onChange={(e) => setQty(e.target.value)}
                        className="bg-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Satuan Beli</Label>
                      <Select value={unitId} onValueChange={(v) => setUnitId(v ?? "")}>
                        <SelectTrigger className="w-full bg-white">
                          <SelectValue placeholder="Satuan" />
                        </SelectTrigger>
                        <SelectContent>
                          {units.map((u) => (
                            <SelectItem key={u.id} value={u.id}>
                              {u.code} ({u.name})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Konversi ke Dasar</Label>
                      <Input
                        required
                        type="number"
                        step="0.1"
                        value={conversionFactor}
                        onChange={(e) => setConversionFactor(e.target.value)}
                        className="bg-white"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="space-y-1">
                      <Label className="text-xs">Harga Beli/Satuan</Label>
                      <Input
                        required
                        type="number"
                        value={unitCost}
                        onChange={(e) => setUnitCost(e.target.value)}
                        className="bg-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Nomor Batch</Label>
                      <Input
                        required
                        value={batchNumber}
                        onChange={(e) => setBatchNumber(e.target.value)}
                        className="bg-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Kedaluwarsa (ED)</Label>
                      <Input
                        type="date"
                        value={expiryDate}
                        onChange={(e) => setExpiryDate(e.target.value)}
                        className="bg-white"
                      />
                    </div>
                  </div>
                </div>

                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                    Batal
                  </Button>
                  <Button
                    type="submit"
                    disabled={saving}
                    className="bg-blue-600 text-white hover:bg-blue-700"
                  >
                    {saving ? "Memproses..." : "Terima Barang & Buat Batch"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="border-slate-200 bg-white">
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs text-slate-500">Total Pembelian Tercatat</p>
              <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
                {formatRupiah(totalPurchaseAmount)}
              </p>
            </div>
            <div className="flex size-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <ShoppingBag className="size-5" />
            </div>
          </CardContent>
        </Card>
        <Card className="border-slate-200 bg-white">
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs text-slate-500">Faktur Diterima (RECEIVED)</p>
              <p className="mt-1 text-2xl font-bold text-emerald-700">
                {purchases.filter((p) => p.status === "RECEIVED").length} Faktur
              </p>
            </div>
            <div className="flex size-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="size-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="border-slate-200 bg-white shadow-xs">
        <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-4">
          <CardTitle className="text-base font-semibold">Riwayat Faktur Pembelian</CardTitle>
          <Badge className="bg-emerald-50 text-emerald-700 hover:bg-emerald-50">
            PostgreSQL Live
          </Badge>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/80">
                <TableHead>No. Faktur</TableHead>
                <TableHead>Tanggal</TableHead>
                <TableHead>Supplier</TableHead>
                <TableHead className="text-right">Jumlah Item</TableHead>
                <TableHead className="text-right">Total Nilai</TableHead>
                <TableHead>Dicatat Oleh</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-8 text-center text-xs text-slate-500">
                    Memuat data pembelian...
                  </TableCell>
                </TableRow>
              ) : purchases.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-8 text-center text-xs text-slate-500">
                    Belum ada faktur pembelian. Klik &quot;Buat Nota Pembelian&quot; untuk restock barang.
                  </TableCell>
                </TableRow>
              ) : (
                purchases.map((pur) => (
                  <TableRow key={pur.id}>
                    <TableCell className="font-mono text-xs font-semibold text-blue-700">
                      {pur.invoiceNumber}
                    </TableCell>
                    <TableCell className="text-xs text-slate-600">
                      {formatDateTimeWIB(pur.purchasedAt)}
                    </TableCell>
                    <TableCell className="font-medium text-slate-900">{pur.supplierName}</TableCell>
                    <TableCell className="text-right text-xs tabular-nums">
                      {pur.itemCount} jenis
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">
                      {formatRupiah(pur.totalAmount)}
                    </TableCell>
                    <TableCell className="text-xs text-slate-600">{pur.createdBy}</TableCell>
                    <TableCell>
                      <Badge className="bg-emerald-50 text-emerald-700 hover:bg-emerald-50">
                        {pur.status === "RECEIVED" ? "Diterima + Batch" : pur.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

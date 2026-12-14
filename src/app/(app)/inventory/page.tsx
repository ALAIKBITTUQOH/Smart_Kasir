"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, AlertTriangle, Boxes, ClipboardCheck, Clock, Layers } from "lucide-react";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { formatDateTimeWIB, formatDateWIB, formatRupiah } from "@/lib/format";

interface InventoryProduct {
  id: string;
  sku: string;
  name: string;
  baseUnit: string;
  currentStock: number;
  minStock: number;
  avgCostPrice: number;
  isLow: boolean;
}

interface InventoryBatch {
  id: string;
  batchNumber: string;
  productName: string;
  sku: string;
  baseUnit: string;
  receivedAt: string;
  expiryDate: string | null;
  initialQty: number;
  remainingQty: number;
  unitCostPerBase: number;
  status: "AMAN" | "MENDEKATI_ED" | "KEDALUWARSA";
}

interface InventoryMovement {
  id: string;
  createdAt: string;
  productName: string;
  unit: string;
  type: string;
  qtyChange: number;
  stockBefore: number;
  stockAfter: number;
  reference: string;
  actor: string;
}

export default function InventoryPage() {
  const [summary, setSummary] = useState({
    totalInventoryValue: 0,
    activeBatchesCount: 0,
    lowStockCount: 0,
    nearExpiryCount: 0,
  });
  const [products, setProducts] = useState<InventoryProduct[]>([]);
  const [batches, setBatches] = useState<InventoryBatch[]>([]);
  const [movements, setMovements] = useState<InventoryMovement[]>([]);
  const [loading, setLoading] = useState(true);

  const [opnameOpen, setOpnameOpen] = useState(false);
  const [selectedProdId, setSelectedProdId] = useState("");
  const [physicalStock, setPhysicalStock] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const res = await fetch("/api/admin/inventory");
    if (res.ok) {
      const data = await res.json();
      setSummary(data.summary);
      setProducts(data.products ?? []);
      setBatches(data.batches ?? []);
      setMovements(data.movements ?? []);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/inventory")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        setSummary(data.summary);
        setProducts(data.products ?? []);
        setBatches(data.batches ?? []);
        setMovements(data.movements ?? []);
        if (data.products?.[0]?.id) {
          setSelectedProdId(data.products[0].id);
          setPhysicalStock(String(data.products[0].currentStock));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const selectedProduct = products.find((p) => p.id === selectedProdId);

  async function handleSubmitOpname(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/admin/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: selectedProdId,
          physicalStock: Number(physicalStock) || 0,
          note,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Gagal menyimpan stock opname.");
        return;
      }
      setOpnameOpen(false);
      setNote("");
      await reload();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Stok & Batch Kedaluwarsa (FIFO/FEFO)"
        description="Pantau saldo stok real-time dari PostgreSQL, batch kedaluwarsa ketat (FEFO/FIFO), kartu stok, dan stock opname fisik."
        showSimulationBadge={false}
        actions={
          <Dialog open={opnameOpen} onOpenChange={setOpnameOpen}>
            <DialogTrigger
              render={
                <Button size="sm" className="gap-1.5 bg-blue-600 text-white hover:bg-blue-700" />
              }
            >
              <ClipboardCheck className="size-4" />
              Input Stock Opname
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Penyesuaian / Stock Opname</DialogTitle>
                <DialogDescription>
                  Catat hasil hitung fisik barang. Selisih otomatis memperbarui stok dan Kartu Stok.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleSubmitOpname} className="space-y-4 py-2">
                {error && (
                  <Alert variant="destructive" className="border-rose-200 bg-rose-50 text-rose-800">
                    <AlertCircle className="size-4" />
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                )}
                <div className="space-y-1.5">
                  <Label>Pilih Produk</Label>
                  <Select
                    value={selectedProdId}
                    onValueChange={(v) => {
                      const nextId = v ?? "";
                      setSelectedProdId(nextId);
                      const prod = products.find((p) => p.id === nextId);
                      if (prod) setPhysicalStock(String(prod.currentStock));
                    }}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Pilih produk" />
                    </SelectTrigger>
                    <SelectContent>
                      {products.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name} (Sistem: {p.currentStock} {p.baseUnit})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Stok Sistem</Label>
                    <Input
                      value={
                        selectedProduct
                          ? `${selectedProduct.currentStock} ${selectedProduct.baseUnit}`
                          : "-"
                      }
                      disabled
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Stok Fisik Aktual</Label>
                    <Input
                      required
                      type="number"
                      step="0.001"
                      value={physicalStock}
                      onChange={(e) => setPhysicalStock(e.target.value)}
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Alasan Selisih (Wajib)</Label>
                  <Textarea
                    required
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Contoh: Susut penimbangan beras eceran mingguan"
                  />
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setOpnameOpen(false)}>
                    Batal
                  </Button>
                  <Button
                    type="submit"
                    disabled={saving}
                    className="bg-blue-600 text-white hover:bg-blue-700"
                  >
                    {saving ? "Menyimpan..." : "Simpan Opname"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Valuasi Aset Stok"
          value={formatRupiah(summary.totalInventoryValue)}
          subtitle="Total nilai modal barang di rak toko"
          icon={Boxes}
          tone="blue"
          badgeText="Live DB"
        />
        <StatCard
          title="Batch Aktif Dilacak"
          value={`${summary.activeBatchesCount} Batch`}
          subtitle="Urutan pengeluaran FEFO / FIFO otomatis"
          icon={Layers}
          tone="sky"
          badgeText="Live DB"
        />
        <StatCard
          title="Stok di Bawah Minimum"
          value={`${summary.lowStockCount} Produk`}
          subtitle="Perlu segera dibuatkan nota pembelian"
          icon={AlertTriangle}
          tone="amber"
          badgeText="Live DB"
        />
        <StatCard
          title="Batch Mendekati ED"
          value={`${summary.nearExpiryCount} Batch`}
          subtitle="Kedaluwarsa dalam ≤ 30 hari"
          icon={Clock}
          tone="amber"
          badgeText="Live DB"
        />
      </div>

      <Tabs defaultValue="batches" className="space-y-4">
        <TabsList className="bg-blue-50/80 p-1">
          <TabsTrigger value="batches">Batch & Kedaluwarsa (FEFO)</TabsTrigger>
          <TabsTrigger value="alerts">Stok Menipis</TabsTrigger>
          <TabsTrigger value="movements">Kartu Stok (Mutasi)</TabsTrigger>
        </TabsList>

        <TabsContent value="batches">
          <Card className="border-slate-200 bg-white shadow-xs">
            <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-4">
              <CardTitle className="text-base font-semibold">
                Daftar Batch Stok Aktif (Prioritas FEFO)
              </CardTitle>
              <Badge className="bg-emerald-50 text-emerald-700 hover:bg-emerald-50">
                PostgreSQL Live
              </Badge>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50/80">
                    <TableHead>No. Batch</TableHead>
                    <TableHead>Produk</TableHead>
                    <TableHead>Tgl Masuk</TableHead>
                    <TableHead>Tgl Kedaluwarsa (ED)</TableHead>
                    <TableHead className="text-right">Sisa / Awal</TableHead>
                    <TableHead className="text-right">Modal/Unit</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell colSpan={7} className="py-8 text-center text-xs text-slate-500">
                        Memuat data batch...
                      </TableCell>
                    </TableRow>
                  ) : batches.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="py-8 text-center text-xs text-slate-500">
                        Belum ada batch aktif.
                      </TableCell>
                    </TableRow>
                  ) : (
                    batches.map((b) => (
                      <TableRow key={b.id}>
                        <TableCell className="font-mono text-xs font-semibold text-blue-700">
                          {b.batchNumber}
                        </TableCell>
                        <TableCell>
                          <div className="font-medium text-slate-900">{b.productName}</div>
                          <div className="font-mono text-[11px] text-slate-400">{b.sku}</div>
                        </TableCell>
                        <TableCell className="text-xs text-slate-600">
                          {formatDateWIB(b.receivedAt)}
                        </TableCell>
                        <TableCell className="text-xs font-semibold text-slate-800">
                          {b.expiryDate ? formatDateWIB(b.expiryDate) : "Non-ED (FIFO)"}
                        </TableCell>
                        <TableCell className="text-right text-xs tabular-nums">
                          <span className="font-bold text-slate-900">{b.remainingQty}</span> /{" "}
                          {b.initialQty} {b.baseUnit}
                        </TableCell>
                        <TableCell className="text-right text-xs tabular-nums">
                          {formatRupiah(b.unitCostPerBase)}
                        </TableCell>
                        <TableCell>
                          <Badge
                            className={
                              b.status === "KEDALUWARSA"
                                ? "bg-rose-100 text-rose-800 hover:bg-rose-100"
                                : b.status === "MENDEKATI_ED"
                                ? "bg-amber-100 text-amber-800 hover:bg-amber-100"
                                : "bg-emerald-50 text-emerald-700 hover:bg-emerald-50"
                            }
                          >
                            {b.status === "KEDALUWARSA"
                              ? "Kedaluwarsa"
                              : b.status === "MENDEKATI_ED"
                              ? "Mendekati ED"
                              : "Aman"}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="alerts">
          <Card className="border-slate-200 bg-white shadow-xs">
            <CardHeader className="border-b border-slate-100 pb-4">
              <CardTitle className="text-base font-semibold">
                Daftar Produk Perlu Restock Segera
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50/80">
                    <TableHead>SKU</TableHead>
                    <TableHead>Nama Barang</TableHead>
                    <TableHead className="text-right">Stok Saat Ini</TableHead>
                    <TableHead className="text-right">Batas Minimum</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {products.filter((p) => p.isLow).length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="py-8 text-center text-xs text-slate-500">
                        Semua produk memiliki stok di atas batas minimum.
                      </TableCell>
                    </TableRow>
                  ) : (
                    products
                      .filter((p) => p.isLow)
                      .map((p) => (
                        <TableRow key={p.id}>
                          <TableCell className="font-mono text-xs text-blue-700">{p.sku}</TableCell>
                          <TableCell className="font-medium text-slate-900">{p.name}</TableCell>
                          <TableCell className="text-right font-bold text-amber-700 tabular-nums">
                            {p.currentStock} {p.baseUnit}
                          </TableCell>
                          <TableCell className="text-right text-xs text-slate-600 tabular-nums">
                            {p.minStock} {p.baseUnit}
                          </TableCell>
                          <TableCell>
                            <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100">
                              Stok Menipis
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="movements">
          <Card className="border-slate-200 bg-white shadow-xs">
            <CardHeader className="border-b border-slate-100 pb-4">
              <CardTitle className="text-base font-semibold">
                Kartu Stok (Ledger Mutasi Append-Only)
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50/80">
                    <TableHead>Waktu</TableHead>
                    <TableHead>Produk</TableHead>
                    <TableHead>Tipe Mutasi</TableHead>
                    <TableHead className="text-right">Perubahan</TableHead>
                    <TableHead className="text-right">Saldo Akhir</TableHead>
                    <TableHead>Referensi</TableHead>
                    <TableHead>Oleh</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {movements.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="py-8 text-center text-xs text-slate-500">
                        Belum ada mutasi stok tercatat.
                      </TableCell>
                    </TableRow>
                  ) : (
                    movements.map((m) => (
                      <TableRow key={m.id}>
                        <TableCell className="text-xs text-slate-600">
                          {formatDateTimeWIB(m.createdAt)}
                        </TableCell>
                        <TableCell className="font-medium text-slate-900">{m.productName}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="border-blue-200 bg-blue-50 text-blue-700">
                            {m.type}
                          </Badge>
                        </TableCell>
                        <TableCell
                          className={`text-right font-bold tabular-nums ${
                            m.qtyChange > 0 ? "text-emerald-600" : "text-rose-600"
                          }`}
                        >
                          {m.qtyChange > 0 ? `+${m.qtyChange}` : m.qtyChange} {m.unit}
                        </TableCell>
                        <TableCell className="text-right text-xs font-semibold tabular-nums">
                          {m.stockAfter} {m.unit}
                        </TableCell>
                        <TableCell className="font-mono text-xs text-slate-600">
                          {m.reference}
                        </TableCell>
                        <TableCell className="text-xs text-slate-600">{m.actor}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

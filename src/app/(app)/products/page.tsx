"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, Edit, PackagePlus, Search, Trash2 } from "lucide-react";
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
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PageHeader } from "@/components/shared/page-header";
import { formatRupiah } from "@/lib/format";

interface ProductRow {
  id: string;
  sku: string;
  name: string;
  category: { id: string; name: string };
  baseUnit: { id: string; code: string; name: string };
  currentStock: number;
  minStock: number;
  avgCostPrice: number;
  isWeighable: boolean;
  units: Array<{
    id: string;
    unitId: string;
    unitCode: string;
    unitName: string;
    barcode: string | null;
    conversionFactor: number;
    sellPrice: number;
    wholesalePrice: number | null;
    wholesaleMinQty: number | null;
    isDefaultSale: boolean;
  }>;
}

interface OptionItem {
  id: string;
  name: string;
  code?: string;
}

export default function ProductsPage() {
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [categories, setCategories] = useState<OptionItem[]>([]);
  const [units, setUnits] = useState<OptionItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");

  const [openAdd, setOpenAdd] = useState(false);
  const [editTarget, setEditTarget] = useState<ProductRow | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Add/Edit form fields
  const [sku, setSku] = useState("");
  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [baseUnitId, setBaseUnitId] = useState("");
  const [minStock, setMinStock] = useState("10");
  const [avgCostPrice, setAvgCostPrice] = useState("0");
  const [sellPrice, setSellPrice] = useState("0");
  const [barcode, setBarcode] = useState("");
  const [isWeighable, setIsWeighable] = useState(false);

  const reloadProducts = useCallback(async () => {
    const res = await fetch("/api/admin/products");
    if (res.ok) {
      const data = await res.json();
      setProducts(data.products ?? []);
      setCategories(data.categories ?? []);
      setUnits(data.units ?? []);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/products")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        setProducts(data.products ?? []);
        setCategories(data.categories ?? []);
        setUnits(data.units ?? []);
        if (data.categories?.[0]?.id) setCategoryId(data.categories[0].id);
        if (data.units?.[0]?.id) setBaseUnitId(data.units[0].id);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const matchCat = categoryFilter === "ALL" || p.category.id === categoryFilter;
      const matchSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.units.some((u) => (u.barcode ?? "").toLowerCase().includes(q));
      return matchCat && matchSearch;
    });
  }, [products, search, categoryFilter]);

  function openCreateDialog() {
    setFormError(null);
    setEditTarget(null);
    setSku("");
    setName("");
    setCategoryId(categories[0]?.id ?? "");
    setBaseUnitId(units[0]?.id ?? "");
    setMinStock("10");
    setAvgCostPrice("0");
    setSellPrice("0");
    setBarcode("");
    setIsWeighable(false);
    setOpenAdd(true);
  }

  function openEditDialog(p: ProductRow) {
    setFormError(null);
    setEditTarget(p);
    setSku(p.sku);
    setName(p.name);
    setCategoryId(p.category.id);
    setBaseUnitId(p.baseUnit.id);
    setMinStock(String(p.minStock));
    setAvgCostPrice(String(p.avgCostPrice));
    setSellPrice(String(p.units[0]?.sellPrice ?? 0));
    setBarcode(p.units[0]?.barcode ?? "");
    setIsWeighable(p.isWeighable);
    setOpenAdd(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setSaving(true);

    try {
      const res = editTarget
        ? await fetch(`/api/admin/products/${editTarget.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name,
              categoryId,
              minStock: Number(minStock) || 0,
              isWeighable,
              sellPrice: Number(sellPrice) || 0,
              barcode: barcode || null,
            }),
          })
        : await fetch("/api/admin/products", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              sku,
              name,
              categoryId,
              baseUnitId,
              minStock: Number(minStock) || 0,
              avgCostPrice: Number(avgCostPrice) || 0,
              sellPrice: Number(sellPrice) || 0,
              barcode: barcode || null,
              isWeighable,
            }),
          });

      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error ?? "Gagal menyimpan produk.");
        return;
      }
      setOpenAdd(false);
      await reloadProducts();
    } finally {
      setSaving(false);
    }
  }

  async function handleDeactivate(p: ProductRow) {
    const res = await fetch(`/api/admin/products/${p.id}`, { method: "DELETE" });
    if (res.ok) {
      await reloadProducts();
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Master Produk Sembako"
        description="Kelola barang, barcode, harga jual/grosir, batas stok minimum, dan status timbangan langsung di PostgreSQL."
        showSimulationBadge={false}
        actions={
          <Dialog open={openAdd} onOpenChange={setOpenAdd}>
            <DialogTrigger
              render={
                <Button
                  size="sm"
                  onClick={openCreateDialog}
                  className="gap-1.5 bg-blue-600 text-white hover:bg-blue-700"
                />
              }
            >
              <PackagePlus className="size-4" />
              Tambah Produk
            </DialogTrigger>
            <DialogContent className="sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>
                  {editTarget ? `Edit Produk (${editTarget.sku})` : "Tambah Produk Baru"}
                </DialogTitle>
                <DialogDescription>
                  Perubahan langsung tersimpan ke PostgreSQL dan dicatat pada Audit Log.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="grid gap-4 py-2">
                {formError && (
                  <Alert variant="destructive" className="border-rose-200 bg-rose-50 text-rose-800">
                    <AlertCircle className="size-4" />
                    <AlertDescription>{formError}</AlertDescription>
                  </Alert>
                )}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Kode SKU</Label>
                    <Input
                      required
                      disabled={!!editTarget}
                      value={sku}
                      onChange={(e) => setSku(e.target.value)}
                      placeholder="SMB-BRS-010"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Kategori</Label>
                    <Select value={categoryId} onValueChange={(v) => setCategoryId(v ?? "")}>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Pilih kategori" />
                      </SelectTrigger>
                      <SelectContent>
                        {categories.map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label>Nama Produk</Label>
                  <Input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Contoh: Gula Pasir Curah 1 Kg"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Satuan Dasar</Label>
                    <Select
                      disabled={!!editTarget}
                      value={baseUnitId}
                      onValueChange={(v) => setBaseUnitId(v ?? "")}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Pilih satuan" />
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
                  <div className="space-y-1.5">
                    <Label>Barcode</Label>
                    <Input
                      value={barcode}
                      onChange={(e) => setBarcode(e.target.value)}
                      placeholder="899xxxxxxxxxx"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <Label>Min. Stok</Label>
                    <Input
                      type="number"
                      step="0.1"
                      value={minStock}
                      onChange={(e) => setMinStock(e.target.value)}
                    />
                  </div>
                  {!editTarget && (
                    <div className="space-y-1.5">
                      <Label>Est. Modal (HPP)</Label>
                      <Input
                        type="number"
                        value={avgCostPrice}
                        onChange={(e) => setAvgCostPrice(e.target.value)}
                      />
                    </div>
                  )}
                  <div className="space-y-1.5">
                    <Label>Harga Jual (Rp)</Label>
                    <Input
                      required
                      type="number"
                      value={sellPrice}
                      onChange={(e) => setSellPrice(e.target.value)}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
                  <div>
                    <div className="text-xs font-semibold text-slate-800">
                      Produk Curah / Timbangan
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Izinkan input kuantitas desimal di kasir (mis. 1.5 kg)
                    </div>
                  </div>
                  <Switch checked={isWeighable} onCheckedChange={setIsWeighable} />
                </div>

                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setOpenAdd(false)}>
                    Batal
                  </Button>
                  <Button
                    type="submit"
                    disabled={saving}
                    className="bg-blue-600 text-white hover:bg-blue-700"
                  >
                    {saving ? "Menyimpan..." : editTarget ? "Simpan Perubahan" : "Simpan Produk"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        }
      />

      <Card className="border-slate-200 bg-white shadow-xs">
        <CardHeader className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <CardTitle className="text-base font-semibold text-slate-900">
              Daftar Produk ({filtered.length})
            </CardTitle>
            <Badge className="bg-emerald-50 text-emerald-700 hover:bg-emerald-50">
              PostgreSQL Live
            </Badge>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative w-full sm:w-64">
              <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama, SKU, barcode..."
                className="pl-9"
              />
            </div>
            <Select value={categoryFilter} onValueChange={(v) => setCategoryFilter(v ?? "ALL")}>
              <SelectTrigger className="w-full sm:w-48">
                <SelectValue placeholder="Filter Kategori" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Kategori</SelectItem>
                {categories.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/80">
                <TableHead>SKU & Barcode</TableHead>
                <TableHead>Nama Barang</TableHead>
                <TableHead>Kategori</TableHead>
                <TableHead>Satuan & Harga</TableHead>
                <TableHead className="text-right">Stok Dasar</TableHead>
                <TableHead className="text-right">Est. HPP</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={8} className="py-8 text-center text-xs text-slate-500">
                    Memuat data produk dari PostgreSQL...
                  </TableCell>
                </TableRow>
              ) : filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="py-8 text-center text-xs text-slate-500">
                    Belum ada produk.
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((p) => {
                  const isLow = p.currentStock <= p.minStock;
                  return (
                    <TableRow key={p.id}>
                      <TableCell className="align-top">
                        <div className="font-mono text-xs font-semibold text-blue-700">
                          {p.sku}
                        </div>
                        <div className="font-mono text-[11px] text-slate-400">
                          {p.units[0]?.barcode ?? "-"}
                        </div>
                      </TableCell>
                      <TableCell className="align-top">
                        <div className="font-medium text-slate-900">{p.name}</div>
                        {p.isWeighable && (
                          <Badge
                            variant="outline"
                            className="mt-1 border-sky-200 bg-sky-50 text-[10px] text-sky-700"
                          >
                            Timbangan (Desimal)
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="align-top text-xs text-slate-600">
                        {p.category.name}
                      </TableCell>
                      <TableCell className="align-top">
                        <div className="space-y-1 text-xs">
                          {p.units.map((u) => (
                            <div key={u.id} className="flex items-center justify-between gap-3">
                              <span className="text-slate-600">
                                {u.unitName} ({u.conversionFactor} {p.baseUnit.code})
                              </span>
                              <span className="font-semibold text-slate-900 tabular-nums">
                                {formatRupiah(u.sellPrice)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell className="align-top text-right tabular-nums">
                        <span className={`font-semibold ${isLow ? "text-amber-700" : "text-slate-900"}`}>
                          {p.currentStock} {p.baseUnit.code}
                        </span>
                        <div className="text-[11px] text-slate-400">
                          Min: {p.minStock} {p.baseUnit.code}
                        </div>
                      </TableCell>
                      <TableCell className="align-top text-right text-xs font-medium text-slate-700 tabular-nums">
                        {formatRupiah(p.avgCostPrice)}/{p.baseUnit.code}
                      </TableCell>
                      <TableCell className="align-top">
                        <Badge
                          className={
                            isLow
                              ? "bg-amber-100 text-amber-800 hover:bg-amber-100"
                              : "bg-emerald-50 text-emerald-700 hover:bg-emerald-50"
                          }
                        >
                          {isLow ? "Stok Menipis" : "Aman"}
                        </Badge>
                      </TableCell>
                      <TableCell className="align-top text-right">
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            className="text-blue-600 hover:bg-blue-50"
                            onClick={() => openEditDialog(p)}
                          >
                            <Edit className="size-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            className="text-rose-600 hover:bg-rose-50"
                            onClick={() => void handleDeactivate(p)}
                          >
                            <Trash2 className="size-4" />
                          </Button>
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
    </div>
  );
}

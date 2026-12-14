"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, FolderPlus, Tags } from "lucide-react";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader } from "@/components/shared/page-header";

interface CategoryRow {
  id: string;
  name: string;
  description: string;
  productCount: number;
  isActive: boolean;
}

export default function CategoriesPage() {
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const reload = useCallback(async () => {
    const res = await fetch("/api/admin/categories");
    if (res.ok) {
      const data = await res.json();
      setCategories(data.categories ?? []);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/categories")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data) setCategories(data.categories ?? []);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, description }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Gagal menambah kategori.");
        return;
      }
      setOpen(false);
      setName("");
      setDescription("");
      await reload();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Kategori Produk"
        description="Pengelompokan barang sembako di PostgreSQL untuk filter kasir POS, stok opname, dan laporan."
        showSimulationBadge={false}
        actions={
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger
              render={
                <Button size="sm" className="gap-1.5 bg-blue-600 text-white hover:bg-blue-700" />
              }
            >
              <FolderPlus className="size-4" />
              Tambah Kategori
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Tambah Kategori Sembako</DialogTitle>
                <DialogDescription>
                  Kategori aktif otomatis muncul sebagai tombol filter di layar Kasir POS.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleCreate} className="space-y-4 py-2">
                {error && (
                  <Alert variant="destructive" className="border-rose-200 bg-rose-50 text-rose-800">
                    <AlertCircle className="size-4" />
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                )}
                <div className="space-y-1.5">
                  <Label>Nama Kategori</Label>
                  <Input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Contoh: Makanan Ringan & Biskuit"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Keterangan</Label>
                  <Textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Deskripsi singkat barang dalam kategori ini..."
                  />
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
                    {saving ? "Menyimpan..." : "Simpan"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="border-slate-200 bg-white">
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs text-slate-500">Total Kategori</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">{categories.length}</p>
            </div>
            <div className="flex size-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <Tags className="size-5" />
            </div>
          </CardContent>
        </Card>
        <Card className="border-slate-200 bg-white">
          <CardContent className="p-5">
            <p className="text-xs text-slate-500">Kategori Aktif</p>
            <p className="mt-1 text-2xl font-bold text-blue-700">
              {categories.filter((c) => c.isActive).length}
            </p>
          </CardContent>
        </Card>
        <Card className="border-slate-200 bg-white">
          <CardContent className="p-5">
            <p className="text-xs text-slate-500">Total SKU Terdaftar</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">
              {categories.reduce((s, c) => s + c.productCount, 0)}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card className="border-slate-200 bg-white shadow-xs">
        <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-4">
          <CardTitle className="text-base font-semibold">Daftar Kategori</CardTitle>
          <Badge className="bg-emerald-50 text-emerald-700 hover:bg-emerald-50">
            PostgreSQL Live
          </Badge>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/80">
                <TableHead>Nama Kategori</TableHead>
                <TableHead>Deskripsi</TableHead>
                <TableHead className="text-right">Jumlah Produk</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={4} className="py-8 text-center text-xs text-slate-500">
                    Memuat kategori...
                  </TableCell>
                </TableRow>
              ) : (
                categories.map((cat) => (
                  <TableRow key={cat.id}>
                    <TableCell className="font-semibold text-slate-900">{cat.name}</TableCell>
                    <TableCell className="text-xs text-slate-600">{cat.description || "-"}</TableCell>
                    <TableCell className="text-right font-medium tabular-nums">
                      {cat.productCount} SKU
                    </TableCell>
                    <TableCell>
                      <Badge
                        className={
                          cat.isActive
                            ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-50"
                            : "bg-slate-100 text-slate-500 hover:bg-slate-100"
                        }
                      >
                        {cat.isActive ? "Aktif" : "Nonaktif"}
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

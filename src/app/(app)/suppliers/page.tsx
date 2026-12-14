"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, MapPin, Phone, Plus, Truck } from "lucide-react";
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

interface SupplierRow {
  id: string;
  name: string;
  phone: string;
  address: string;
  totalOrders: number;
  isActive: boolean;
}

export default function SuppliersPage() {
  const [suppliers, setSuppliers] = useState<SupplierRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const reload = useCallback(async () => {
    const res = await fetch("/api/admin/suppliers");
    if (res.ok) {
      const data = await res.json();
      setSuppliers(data.suppliers ?? []);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/suppliers")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data) setSuppliers(data.suppliers ?? []);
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
      const res = await fetch("/api/admin/suppliers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, phone, address }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Gagal menambah supplier.");
        return;
      }
      setOpen(false);
      setName("");
      setPhone("");
      setAddress("");
      await reload();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Data Supplier / Distributor"
        description="Kelola pemasok sembako di PostgreSQL untuk pencatatan faktur pembelian."
        showSimulationBadge={false}
        actions={
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger
              render={
                <Button size="sm" className="gap-1.5 bg-blue-600 text-white hover:bg-blue-700" />
              }
            >
              <Plus className="size-4" />
              Tambah Supplier
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Tambah Supplier Baru</DialogTitle>
                <DialogDescription>
                  Data distributor atau agen grosir pemasok barang toko sembako.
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
                  <Label>Nama Supplier</Label>
                  <Input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Contoh: PT Indofood Sukses Makmur"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>No. Telepon / WhatsApp Sales</Label>
                  <Input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0812-xxxx-xxxx"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Alamat Gudang / Kantor</Label>
                  <Textarea
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Alamat lengkap supplier..."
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
                    {saving ? "Menyimpan..." : "Simpan Supplier"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {suppliers.map((sup) => (
          <Card key={sup.id} className="border-slate-200 bg-white shadow-xs">
            <CardContent className="space-y-3 p-5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex size-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <Truck className="size-4" />
                </div>
                <Badge className="bg-blue-50 text-blue-700 hover:bg-blue-50">
                  {sup.totalOrders} PO
                </Badge>
              </div>
              <div>
                <h3 className="font-semibold text-slate-900">{sup.name}</h3>
                <div className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-600">
                  <Phone className="size-3.5 text-slate-400" />
                  <span>{sup.phone}</span>
                </div>
                <div className="mt-1 flex items-start gap-1.5 text-xs text-slate-500">
                  <MapPin className="mt-0.5 size-3.5 shrink-0 text-slate-400" />
                  <span>{sup.address}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="border-slate-200 bg-white shadow-xs">
        <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-4">
          <CardTitle className="text-base font-semibold">Tabel Supplier</CardTitle>
          <Badge className="bg-emerald-50 text-emerald-700 hover:bg-emerald-50">
            PostgreSQL Live
          </Badge>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/80">
                <TableHead>Nama Supplier</TableHead>
                <TableHead>Telepon</TableHead>
                <TableHead>Alamat</TableHead>
                <TableHead className="text-right">Total Kulakan</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={5} className="py-8 text-center text-xs text-slate-500">
                    Memuat data supplier...
                  </TableCell>
                </TableRow>
              ) : (
                suppliers.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-semibold text-slate-900">{s.name}</TableCell>
                    <TableCell className="text-xs text-slate-600">{s.phone}</TableCell>
                    <TableCell className="text-xs text-slate-600">{s.address}</TableCell>
                    <TableCell className="text-right font-medium tabular-nums">
                      {s.totalOrders} faktur
                    </TableCell>
                    <TableCell>
                      <Badge className="bg-emerald-50 text-emerald-700 hover:bg-emerald-50">
                        Aktif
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

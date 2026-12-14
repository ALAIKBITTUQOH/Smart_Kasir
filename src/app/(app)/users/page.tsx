"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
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
import { formatDateTimeWIB } from "@/lib/format";

interface DbUserRow {
  id: string;
  name: string;
  username: string;
  role: "ADMIN" | "CASHIER";
  status: "PENDING" | "ACTIVE" | "REJECTED";
  isActive: boolean;
  createdAt: string;
}

function getStatusBadge(user: DbUserRow) {
  if (user.status === "PENDING") {
    return (
      <Badge className="bg-amber-50 text-amber-700 hover:bg-amber-50">
        Menunggu Persetujuan
      </Badge>
    );
  }
  if (user.status === "REJECTED") {
    return (
      <Badge className="bg-rose-50 text-rose-700 hover:bg-rose-50">
        Ditolak
      </Badge>
    );
  }
  if (user.isActive) {
    return (
      <Badge className="bg-emerald-50 text-emerald-700 hover:bg-emerald-50">
        Aktif
      </Badge>
    );
  }
  return (
    <Badge className="bg-slate-100 text-slate-500 hover:bg-slate-100">
      Nonaktif
    </Badge>
  );
}

const RBAC_MATRIX = [
  { feature: "Transaksi Penjualan POS & Cetak Struk", admin: true, cashier: true },
  { feature: "Buka & Tutup Shift Kasir Sendiri", admin: true, cashier: true },
  { feature: "Terima Cicilan / Pelunasan Kasbon", admin: true, cashier: true },
  { feature: "Void / Pembatalan Transaksi", admin: true, cashier: false, note: "CASHIER butuh PIN ADMIN" },
  { feature: "Kelola Produk, Harga & Multi-Satuan", admin: true, cashier: false },
  { feature: "Pembelian Supplier & Batch Kedaluwarsa", admin: true, cashier: false },
  { feature: "Stock Opname & Penyesuaian Stok", admin: true, cashier: false },
  { feature: "Laporan Laba Kotor, HPP & Selisih Shift", admin: true, cashier: false },
  { feature: "Manajemen Akun & Pengaturan Toko", admin: true, cashier: false },
];

export default function UsersPage() {
  const [users, setUsers] = useState<DbUserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DbUserRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"ADMIN" | "CASHIER">("CASHIER");

  async function refreshUsers() {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/users");
      if (res.ok) {
        const data = await res.json();
        setUsers(data.users ?? []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch("/api/admin/users").then((res) => (res.ok ? res.json() : null)),
      fetch("/api/auth/me").then((res) => (res.ok ? res.json() : null)),
    ])
      .then(([usersData, meData]) => {
        if (!cancelled) {
          if (usersData) setUsers(usersData.users ?? []);
          if (meData?.user?.id) setCurrentUserId(meData.user.id);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, username, password, role }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error ?? "Gagal membuat akun.");
        setSaving(false);
        return;
      }
      setOpen(false);
      setName("");
      setUsername("");
      setPassword("");
      setRole("CASHIER");
      await refreshUsers();
    } catch {
      setFormError("Gagal menghubungi server.");
    } finally {
      setSaving(false);
    }
  }

  async function handleApproval(userId: string, action: "APPROVE" | "REJECT") {
    setActionFeedback(null);
    setProcessingId(userId);
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionFeedback({
          type: "error",
          message: data.error ?? "Gagal memproses persetujuan akun.",
        });
        return;
      }
      setActionFeedback({
        type: "success",
        message:
          action === "APPROVE"
            ? `Akun ${data.user?.username ?? ""} berhasil disetujui dan diaktifkan.`
            : `Pendaftaran akun ${data.user?.username ?? ""} telah ditolak.`,
      });
      await refreshUsers();
    } catch {
      setActionFeedback({
        type: "error",
        message: "Gagal menghubungi server.",
      });
    } finally {
      setProcessingId(null);
    }
  }

  async function handleDeleteUser() {
    if (!deleteTarget) return;
    setActionFeedback(null);
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/users/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setActionFeedback({
          type: "error",
          message: data.error ?? "Gagal menghapus akun pengguna.",
        });
        setDeleteTarget(null);
        return;
      }
      setActionFeedback({
        type: "success",
        message:
          data.message ??
          `Akun ${deleteTarget.name} (@${deleteTarget.username}) berhasil dihapus.`,
      });
      setDeleteTarget(null);
      await refreshUsers();
    } catch {
      setActionFeedback({
        type: "error",
        message: "Gagal menghubungi server saat menghapus akun.",
      });
    } finally {
      setDeleting(false);
    }
  }

  const pendingUsers = users.filter((u) => u.status === "PENDING");
  const activeAdminCount = users.filter(
    (u) => u.role === "ADMIN" && u.status === "ACTIVE" && u.isActive
  ).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Manajemen Pengguna & Hak Akses"
        description="Kelola akun ADMIN dan CASHIER langsung di PostgreSQL dengan password ter-hash (bcrypt)."
        showSimulationBadge={false}
        actions={
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger
              render={
                <Button size="sm" className="gap-1.5 bg-blue-600 text-white hover:bg-blue-700" />
              }
            >
              <UserPlus className="size-4" />
              Tambah Akun
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Tambah Pengguna SmartKasir</DialogTitle>
                <DialogDescription>
                  Password di-hash aman menggunakan bcryptjs di server sebelum disimpan ke database.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleCreateUser} className="space-y-4 py-2">
                {formError && (
                  <Alert variant="destructive" className="border-rose-200 bg-rose-50 text-rose-800">
                    <AlertCircle className="size-4" />
                    <AlertDescription>{formError}</AlertDescription>
                  </Alert>
                )}
                <div className="space-y-1.5">
                  <Label>Nama Lengkap</Label>
                  <Input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Contoh: Andi Wijaya"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Username Login</Label>
                    <Input
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="kasir2"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Peran (Role)</Label>
                    <Select
                      value={role}
                      onValueChange={(v) => setRole((v ?? "CASHIER") as "ADMIN" | "CASHIER")}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="CASHIER">CASHIER</SelectItem>
                        <SelectItem value="ADMIN">ADMIN</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Password Awal</Label>
                  <Input
                    required
                    type="password"
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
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
                    {saving ? "Menyimpan..." : "Simpan Akun"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        }
      />

      {actionFeedback && (
        <Alert
          variant={actionFeedback.type === "error" ? "destructive" : "default"}
          className={
            actionFeedback.type === "error"
              ? "border-rose-200 bg-rose-50 text-rose-800"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }
        >
          {actionFeedback.type === "error" ? (
            <AlertCircle className="size-4" />
          ) : (
            <CheckCircle2 className="size-4 text-emerald-600" />
          )}
          <AlertDescription>{actionFeedback.message}</AlertDescription>
        </Alert>
      )}

      <Card className="border-amber-200 bg-white shadow-xs">
        <CardHeader className="flex flex-row items-center justify-between border-b border-amber-100 pb-4">
          <CardTitle className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <Clock className="size-4 text-amber-600" />
            Permintaan Pendaftaran Kasir ({pendingUsers.length})
          </CardTitle>
          <Badge className="bg-amber-50 text-amber-700 hover:bg-amber-50">
            Perlu Persetujuan Admin
          </Badge>
        </CardHeader>
        <CardContent className="space-y-4 p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-amber-50/40">
                <TableHead>Nama</TableHead>
                <TableHead>Username</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Tanggal Daftar</TableHead>
                <TableHead className="text-right">Aksi Admin</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={5} className="py-6 text-center text-xs text-slate-500">
                    Memuat permintaan pendaftaran...
                  </TableCell>
                </TableRow>
              ) : pendingUsers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="py-6 text-center text-xs text-slate-500">
                    Tidak ada permintaan pendaftaran yang menunggu persetujuan.
                  </TableCell>
                </TableRow>
              ) : (
                pendingUsers.map((u) => {
                  const isProcessing = processingId === u.id;
                  return (
                    <TableRow key={u.id}>
                      <TableCell className="font-semibold text-slate-900">{u.name}</TableCell>
                      <TableCell className="font-mono text-xs text-slate-600">{u.username}</TableCell>
                      <TableCell>
                        <Badge className="bg-sky-50 text-sky-700 hover:bg-sky-50">
                          {u.role}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-slate-600">
                        {formatDateTimeWIB(u.createdAt)}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-2">
                          <Button
                            size="sm"
                            disabled={isProcessing}
                            onClick={() => handleApproval(u.id, "APPROVE")}
                            className="h-8 gap-1 bg-emerald-600 text-xs text-white hover:bg-emerald-700"
                          >
                            <Check className="size-3.5" />
                            Setujui
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={isProcessing}
                            onClick={() => handleApproval(u.id, "REJECT")}
                            className="h-8 gap-1 border-rose-200 text-xs text-rose-700 hover:bg-rose-50 hover:text-rose-800"
                          >
                            <X className="size-3.5" />
                            Tolak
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

      <Card className="border-slate-200 bg-white shadow-xs">
        <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-4">
          <CardTitle className="text-base font-semibold">
            Daftar Akun Terdaftar di Database ({users.length})
          </CardTitle>
          <Badge className="bg-emerald-50 text-emerald-700 hover:bg-emerald-50">
            Data PostgreSQL Live
          </Badge>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/80">
                <TableHead>Nama</TableHead>
                <TableHead>Username</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Dibuat Pada</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-xs text-slate-500">
                    Memuat data pengguna dari PostgreSQL...
                  </TableCell>
                </TableRow>
              ) : users.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-xs text-slate-500">
                    Belum ada pengguna terdaftar.
                  </TableCell>
                </TableRow>
              ) : (
                users.map((u) => {
                  const isSelf = u.id === currentUserId;
                  const isLastActiveAdmin =
                    u.role === "ADMIN" &&
                    u.status === "ACTIVE" &&
                    u.isActive &&
                    activeAdminCount <= 1;
                  const disableDelete = isSelf || isLastActiveAdmin;

                  return (
                    <TableRow key={u.id}>
                      <TableCell className="font-semibold text-slate-900">
                        <div className="flex items-center gap-2">
                          <span>{u.name}</span>
                          {isSelf && (
                            <Badge variant="outline" className="text-[10px] text-blue-600 border-blue-200">
                              Akun Anda
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-xs text-slate-600">{u.username}</TableCell>
                      <TableCell>
                        <Badge
                          className={
                            u.role === "ADMIN"
                              ? "bg-blue-600 text-white hover:bg-blue-600"
                              : "bg-sky-50 text-sky-700 hover:bg-sky-50"
                          }
                        >
                          {u.role}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-slate-600">
                        {formatDateTimeWIB(u.createdAt)}
                      </TableCell>
                      <TableCell>{getStatusBadge(u)}</TableCell>
                      <TableCell className="text-right">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={disableDelete}
                          title={
                            isSelf
                              ? "Tidak dapat menghapus akun sendiri"
                              : isLastActiveAdmin
                              ? "Tidak dapat menghapus satu-satunya ADMIN aktif"
                              : `Hapus akun ${u.username}`
                          }
                          onClick={() => setDeleteTarget(u)}
                          className="h-8 gap-1 border-rose-200 text-xs text-rose-700 hover:bg-rose-50 hover:text-rose-800 disabled:opacity-40"
                        >
                          <Trash2 className="size-3.5" />
                          Hapus
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(isOpen) => {
          if (!isOpen && !deleting) setDeleteTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-rose-700">Konfirmasi Hapus Akun</DialogTitle>
            <DialogDescription>
              Akun yang dihapus akan dinonaktifkan secara aman (soft delete) agar tidak dapat digunakan untuk login lagi, tanpa merusak riwayat transaksi maupun laporan historis.
            </DialogDescription>
          </DialogHeader>
          {deleteTarget && (
            <div className="rounded-lg border border-rose-100 bg-rose-50/70 p-3 text-sm">
              <div className="font-semibold text-slate-900">{deleteTarget.name}</div>
              <div className="font-mono text-xs text-slate-600">
                @{deleteTarget.username} • {deleteTarget.role}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={deleting}
              onClick={() => setDeleteTarget(null)}
            >
              Batal
            </Button>
            <Button
              type="button"
              disabled={deleting}
              onClick={handleDeleteUser}
              className="bg-rose-600 text-white hover:bg-rose-700"
            >
              {deleting ? "Menghapus..." : "Hapus Akun"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Card className="border-slate-200 bg-white shadow-xs">
        <CardHeader className="border-b border-slate-100 pb-4">
          <CardTitle className="flex items-center gap-2 text-base font-semibold">
            <ShieldCheck className="size-4 text-blue-600" />
            Matriks Hak Akses ADMIN & CASHIER (RBAC)
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/80">
                <TableHead>Modul / Kemampuan</TableHead>
                <TableHead className="text-center">ADMIN</TableHead>
                <TableHead className="text-center">CASHIER</TableHead>
                <TableHead>Keterangan</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {RBAC_MATRIX.map((row) => (
                <TableRow key={row.feature}>
                  <TableCell className="text-xs font-medium text-slate-800">{row.feature}</TableCell>
                  <TableCell className="text-center">
                    {row.admin ? (
                      <Check className="mx-auto size-4 text-emerald-600" />
                    ) : (
                      <X className="mx-auto size-4 text-slate-300" />
                    )}
                  </TableCell>
                  <TableCell className="text-center">
                    {row.cashier ? (
                      <Check className="mx-auto size-4 text-emerald-600" />
                    ) : (
                      <X className="mx-auto size-4 text-rose-400" />
                    )}
                  </TableCell>
                  <TableCell className="text-xs text-slate-500">{row.note ?? "-"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

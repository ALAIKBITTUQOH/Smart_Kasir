"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Lock,
  Printer,
  ShieldCheck,
  Store,
  User,
  UserCheck,
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function RegisterPage() {
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);

    if (password !== confirmPassword) {
      setError("Konfirmasi password tidak cocok.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          username,
          password,
          confirmPassword,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "Pendaftaran gagal. Periksa data Anda.");
        setLoading(false);
        return;
      }

      setSuccessMessage(
        data.message ??
          "Pendaftaran berhasil. Akun Anda berstatus menunggu persetujuan Admin."
      );
      setName("");
      setUsername("");
      setPassword("");
      setConfirmPassword("");
    } catch {
      setError("Tidak dapat terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Left Brand Panel */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-blue-700 via-blue-800 to-blue-950 p-10 text-white lg:flex">
        <div className="absolute -top-24 -right-24 size-80 rounded-full bg-blue-500/20 blur-3xl" />
        <div className="absolute -bottom-24 -left-24 size-80 rounded-full bg-sky-400/20 blur-3xl" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="flex size-11 items-center justify-center rounded-xl bg-white text-blue-700 shadow-md">
            <Store className="size-6" />
          </div>
          <div>
            <div className="text-xl font-bold tracking-tight">SmartKasir</div>
            <div className="text-xs text-blue-200">
              Sistem POS Toko Sembako Modern
            </div>
          </div>
        </div>

        <div className="relative z-10 max-w-md space-y-6">
          <h1 className="text-3xl leading-tight font-bold">
            Pendaftaran Akun Kasir dengan Persetujuan Admin.
          </h1>
          <p className="text-sm leading-relaxed text-blue-100">
            Setiap pendaftaran akun baru otomatis ditetapkan sebagai peran CASHIER
            dengan status PENDING dan baru dapat digunakan setelah disetujui oleh
            Admin toko.
          </p>

          <div className="space-y-3 pt-2 text-sm">
            <div className="flex items-center gap-3">
              <UserCheck className="size-5 shrink-0 text-sky-300" />
              <span>Role otomatis CASHIER tanpa akses modul Admin</span>
            </div>
            <div className="flex items-center gap-3">
              <Clock className="size-5 shrink-0 text-sky-300" />
              <span>Status PENDING hingga Admin menyetujui akun Anda</span>
            </div>
            <div className="flex items-center gap-3">
              <Printer className="size-5 shrink-0 text-sky-300" />
              <span>Siap untuk operasional kasir, shift, dan cetak struk</span>
            </div>
            <div className="flex items-center gap-3">
              <ShieldCheck className="size-5 shrink-0 text-sky-300" />
              <span>Password di-hash aman dengan bcrypt di PostgreSQL</span>
            </div>
          </div>
        </div>

        <div className="relative z-10 text-xs text-blue-200">
          SmartKasir v1.0 • Next.js + PostgreSQL (Supabase) + Prisma ORM
        </div>
      </div>

      {/* Right Register Form Panel */}
      <div className="flex flex-col items-center justify-center bg-slate-50 px-4 py-10 sm:px-8">
        <div className="w-full max-w-md space-y-6">
          <div className="flex items-center justify-center gap-2.5 lg:hidden">
            <div className="flex size-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
              <Store className="size-5" />
            </div>
            <span className="text-xl font-bold text-slate-900">SmartKasir</span>
          </div>

          <Card className="border-slate-200 bg-white shadow-md">
            <CardHeader className="space-y-1.5 pb-4">
              <CardTitle className="text-xl font-bold text-slate-900">
                Daftar Akun Kasir
              </CardTitle>
              <CardDescription>
                Lengkapi data berikut. Akun akan aktif setelah disetujui Admin.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-4">
              {successMessage ? (
                <div className="space-y-4">
                  <Alert className="border-emerald-200 bg-emerald-50 text-emerald-900">
                    <CheckCircle2 className="size-4 text-emerald-600" />
                    <AlertDescription className="space-y-1">
                      <p className="font-semibold">Pendaftaran Terkirim!</p>
                      <p className="text-xs leading-relaxed">
                        {successMessage} Silakan hubungi Admin toko untuk aktivasi
                        akun sebelum login.
                      </p>
                    </AlertDescription>
                  </Alert>
                  <Link href="/login" className="block">
                    <Button className="h-10 w-full bg-blue-600 text-sm font-semibold text-white hover:bg-blue-700">
                      Kembali ke Halaman Login
                    </Button>
                  </Link>
                </div>
              ) : (
                <form onSubmit={handleRegister} className="space-y-4">
                  {error && (
                    <Alert
                      variant="destructive"
                      className="border-rose-200 bg-rose-50 text-rose-800"
                    >
                      <AlertCircle className="size-4" />
                      <AlertDescription>{error}</AlertDescription>
                    </Alert>
                  )}

                  <div className="space-y-1.5">
                    <Label htmlFor="name">Nama Lengkap</Label>
                    <Input
                      id="name"
                      autoComplete="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Contoh: Budi Santoso"
                      className="h-10"
                      minLength={2}
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="username">Username</Label>
                    <div className="relative">
                      <User className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
                      <Input
                        id="username"
                        autoComplete="username"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="Minimal 3 karakter (contoh: kasir3)"
                        className="h-10 pl-9"
                        minLength={3}
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="password">Password</Label>
                    <div className="relative">
                      <Lock className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
                      <Input
                        id="password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimal 6 karakter"
                        className="h-10 pr-10 pl-9"
                        minLength={6}
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((s) => !s)}
                        className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                        aria-label="Toggle Password"
                      >
                        {showPassword ? (
                          <EyeOff className="size-4" />
                        ) : (
                          <Eye className="size-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="confirmPassword">Konfirmasi Password</Label>
                    <div className="relative">
                      <Lock className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
                      <Input
                        id="confirmPassword"
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Ulangi password"
                        className="h-10 pl-9"
                        minLength={6}
                        required
                      />
                    </div>
                  </div>

                  <Button
                    type="submit"
                    disabled={loading}
                    className="h-10 w-full bg-blue-600 text-sm font-semibold text-white hover:bg-blue-700"
                  >
                    {loading ? "Mendaftarkan..." : "Daftar Akun"}
                  </Button>
                </form>
              )}

              <div className="border-t border-slate-100 pt-4 text-center text-xs text-slate-600">
                Sudah memiliki akun aktif?{" "}
                <Link
                  href="/login"
                  className="font-semibold text-blue-600 hover:underline"
                >
                  Masuk di sini
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

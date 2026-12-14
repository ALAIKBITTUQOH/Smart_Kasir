"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Printer,
  ShieldCheck,
  Store,
  User,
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

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "Login gagal. Periksa username dan password.");
        setLoading(false);
        return;
      }

      const dest = data.user?.role === "CASHIER" ? "/pos" : "/dashboard";
      router.push(dest);
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke server.");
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
            Autentikasi Terproteksi untuk Operasional Toko Sungguhan.
          </h1>
          <p className="text-sm leading-relaxed text-blue-100">
            Terhubung ke PostgreSQL (Supabase) melalui Prisma ORM dengan hashing
            password aman, cookie sesi HttpOnly, dan pembatasan peran ADMIN serta CASHIER.
          </p>

          <div className="space-y-3 pt-2 text-sm">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="size-5 shrink-0 text-sky-300" />
              <span>Multi-kasir dengan shift buka/tutup laci kas</span>
            </div>
            <div className="flex items-center gap-3">
              <Printer className="size-5 shrink-0 text-sky-300" />
              <span>Printer thermal USB/Bluetooth & fallback browser print</span>
            </div>
            <div className="flex items-center gap-3">
              <ShieldCheck className="size-5 shrink-0 text-sky-300" />
              <span>Hak akses ketat antara ADMIN & CASHIER</span>
            </div>
          </div>
        </div>

        <div className="relative z-10 text-xs text-blue-200">
          SmartKasir v1.0 • Next.js + PostgreSQL (Supabase) + Prisma ORM
        </div>
      </div>

      {/* Right Login Form Panel */}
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
                Masuk ke SmartKasir
              </CardTitle>
              <CardDescription>
                Masukkan username dan password akun toko Anda.
              </CardDescription>
            </CardHeader>

            <CardContent>
              <form onSubmit={handleLogin} className="space-y-4">
                {error && (
                  <Alert variant="destructive" className="border-rose-200 bg-rose-50 text-rose-800">
                    <AlertCircle className="size-4" />
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="username">Username</Label>
                  <div className="relative">
                    <User className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
                    <Input
                      id="username"
                      autoComplete="username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="Masukkan username"
                      className="h-10 pl-9"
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
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Masukkan password"
                      className="h-10 pr-10 pl-9"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      aria-label="Toggle Password"
                    >
                      {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={loading}
                  className="h-10 w-full bg-blue-600 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  {loading ? "Memverifikasi..." : "Masuk"}
                </Button>
              </form>

              <div className="mt-4 border-t border-slate-100 pt-4 text-center text-xs text-slate-600">
                Belum memiliki akun kasir?{" "}
                <Link
                  href="/register"
                  className="font-semibold text-blue-600 hover:underline"
                >
                  Daftar di sini
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

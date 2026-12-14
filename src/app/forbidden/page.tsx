import Link from "next/link";
import { ShieldAlert, ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function ForbiddenPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <Card className="w-full max-w-md border-slate-200 bg-white text-center shadow-md">
        <CardHeader className="space-y-3 pb-3">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
            <ShieldAlert className="size-7" />
          </div>
          <CardTitle className="text-xl font-bold text-slate-900">
            403 — Akses Ditolak
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <p className="text-sm text-slate-600">
            Halaman atau modul ini hanya dapat diakses oleh akun dengan peran{" "}
            <strong className="text-blue-700">ADMIN</strong>. Akun{" "}
            <strong>CASHIER</strong> dibatasi hanya untuk operasional kasir dan transaksi.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Link href="/pos">
              <Button className="w-full gap-1.5 bg-blue-600 text-white hover:bg-blue-700 sm:w-auto">
                <ShoppingCart className="size-4" />
                Kembali ke Kasir (POS)
              </Button>
            </Link>
            <Link href="/dashboard">
              <Button variant="outline" className="w-full sm:w-auto">
                Ke Dashboard
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  CreditCard,
  DollarSign,
  Receipt,
  ShoppingCart,
  TrendingUp,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PageHeader } from "@/components/shared/page-header";
import { SalesChart } from "@/components/shared/sales-chart";
import { StatCard } from "@/components/shared/stat-card";
import { getAuthenticatedUser } from "@/lib/auth";
import { formatDateTimeWIB, formatDateWIB, formatRupiah } from "@/lib/format";
import { getAdminReportsData } from "@/services/report.service";

async function DashboardContent() {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect("/login");
  }

  const data = await getAdminReportsData();
  const isAdmin = user.role === "ADMIN";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard Toko Sembako"
        description="Ringkasan operasional langsung dari PostgreSQL: tren omzet, notifikasi stok menipis & kedaluwarsa, serta transaksi terbaru."
        showSimulationBadge={false}
        actions={
          <>
            {isAdmin && (
              <Link href="/purchases">
                <Button variant="outline" size="sm" className="border-blue-200 text-blue-700 hover:bg-blue-50">
                  Catat Kulakan
                </Button>
              </Link>
            )}
            <Link href="/pos">
              <Button size="sm" className="gap-1.5 bg-blue-600 text-white hover:bg-blue-700">
                <ShoppingCart className="size-4" />
                Transaksi Kasir
              </Button>
            </Link>
          </>
        }
      />

      {/* 4 Kartu Statistik */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Omzet 7 Hari Terakhir"
          value={formatRupiah(data.summary.totalRevenue)}
          subtitle={`Dari ${data.summary.transactionCount} transaksi COMPLETED`}
          icon={DollarSign}
          tone="blue"
          badgeText="Live DB"
        />
        <StatCard
          title="Transaksi Sukses"
          value={`${data.summary.transactionCount} Struk`}
          subtitle={`Total diskon diberikan: ${formatRupiah(data.summary.totalDiscount)}`}
          icon={Receipt}
          tone="sky"
          badgeText="Live DB"
        />
        <StatCard
          title={isAdmin ? "Laba Kotor (Batch HPP)" : "Stok Menipis"}
          value={
            isAdmin
              ? formatRupiah(data.summary.grossProfit)
              : `${data.lowStockProducts.length} Produk`
          }
          subtitle={
            isAdmin
              ? "Dihitung dari snapshot modal batch FEFO/FIFO"
              : "Perlu dilaporkan ke Admin untuk restock"
          }
          icon={TrendingUp}
          tone="emerald"
          badgeText="Live DB"
        />
        <StatCard
          title="Total Kasbon Aktif"
          value={formatRupiah(data.summary.totalReceivable)}
          subtitle={`${data.summary.receivableCount} pelanggan memiliki saldo tempo`}
          icon={CreditCard}
          tone="amber"
          badgeText="Live DB"
        />
      </div>

      {/* Grafik Penjualan + Notifikasi Stok & ED */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <SalesChart series={data.chartSeries} showProfitToggle={isAdmin} />
        </div>

        <Card className="border-slate-200/90 bg-white shadow-xs">
          <CardHeader className="border-b border-slate-100 pb-4">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-base font-semibold text-slate-900">
                Notifikasi Stok & ED
              </CardTitle>
              <Badge className="bg-emerald-50 text-emerald-700 hover:bg-emerald-50">
                Live DB
              </Badge>
            </div>
            <p className="text-xs text-slate-500">
              Barang di bawah batas minimum & batch kedaluwarsa ≤ 30 hari
            </p>
          </CardHeader>

          <CardContent className="space-y-4 pt-4">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs font-semibold text-amber-700">
                <span className="flex items-center gap-1.5">
                  <AlertTriangle className="size-4" />
                  Stok Menipis ({data.lowStockProducts.length})
                </span>
              </div>
              {data.lowStockProducts.length === 0 ? (
                <p className="text-xs text-slate-400">Semua stok aman di atas batas minimum.</p>
              ) : (
                data.lowStockProducts.slice(0, 4).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between rounded-xl border border-amber-200/80 bg-amber-50/60 px-3 py-2.5 text-xs"
                  >
                    <div className="min-w-0 pr-2">
                      <div className="truncate font-semibold text-slate-900">{item.name}</div>
                      <div className="text-slate-500">
                        Min stok: {item.minStock} {item.unit}
                      </div>
                    </div>
                    <Badge variant="outline" className="shrink-0 border-amber-300 bg-white text-amber-700">
                      Sisa {item.currentStock} {item.unit}
                    </Badge>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-2.5 border-t border-slate-100 pt-3">
              <div className="flex items-center justify-between text-xs font-semibold text-rose-700">
                <span className="flex items-center gap-1.5">
                  <Clock className="size-4" />
                  Batch Mendekati ED ({data.nearExpiryBatches.length})
                </span>
              </div>
              {data.nearExpiryBatches.length === 0 ? (
                <p className="text-xs text-slate-400">Tidak ada batch mendekati kedaluwarsa.</p>
              ) : (
                data.nearExpiryBatches.slice(0, 4).map((batch) => (
                  <div
                    key={batch.id}
                    className="flex items-center justify-between rounded-xl border border-rose-200/80 bg-rose-50/60 px-3 py-2.5 text-xs"
                  >
                    <div className="min-w-0 pr-2">
                      <div className="truncate font-semibold text-slate-900">
                        {batch.productName}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500">
                        {batch.batchNumber} • Sisa {batch.remainingQty} {batch.unit}
                      </div>
                    </div>
                    <Badge variant="outline" className="shrink-0 border-rose-300 bg-white text-rose-700">
                      ED {batch.expiryDate ? formatDateWIB(batch.expiryDate) : "-"}
                    </Badge>
                  </div>
                ))
              )}
            </div>

            {isAdmin && (
              <Link href="/inventory" className="block pt-1">
                <Button variant="outline" size="sm" className="w-full gap-1.5 border-blue-200 text-blue-700 hover:bg-blue-50">
                  Kelola Stok & Batch FEFO
                  <ArrowRight className="size-4" />
                </Button>
              </Link>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Tabel Transaksi Terbaru */}
      <Card className="border-slate-200/90 bg-white shadow-xs">
        <CardHeader className="flex flex-col gap-2 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <CardTitle className="text-base font-semibold text-slate-900">
                Transaksi Terbaru
              </CardTitle>
              <Badge className="bg-emerald-50 text-emerald-700 hover:bg-emerald-50">
                PostgreSQL Live
              </Badge>
            </div>
            <p className="text-xs text-slate-500">
              Struk penjualan terbaru yang tercatat di database
            </p>
          </div>
          <Link href="/transactions">
            <Button variant="ghost" size="sm" className="gap-1 text-blue-600 hover:bg-blue-50 hover:text-blue-700">
              Lihat Semua Transaksi
              <ArrowRight className="size-4" />
            </Button>
          </Link>
        </CardHeader>

        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/80 hover:bg-slate-50/80">
                <TableHead>No. Struk</TableHead>
                <TableHead>Waktu</TableHead>
                <TableHead>Kasir</TableHead>
                <TableHead>Pelanggan</TableHead>
                <TableHead>Metode</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.recentSales.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-8 text-center text-xs text-slate-500">
                    Belum ada transaksi tercatat di database.
                  </TableCell>
                </TableRow>
              ) : (
                data.recentSales.map((trx) => (
                  <TableRow key={trx.id}>
                    <TableCell className="font-mono text-xs font-semibold text-blue-700">
                      {trx.receiptNumber}
                    </TableCell>
                    <TableCell className="text-xs text-slate-600">
                      {formatDateTimeWIB(trx.createdAt)}
                    </TableCell>
                    <TableCell className="text-xs text-slate-700">{trx.cashierName}</TableCell>
                    <TableCell className="text-xs text-slate-700">
                      {trx.customerName ?? <span className="text-slate-400">Umum</span>}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="border-blue-200 bg-blue-50 text-blue-700">
                        {trx.paymentMethod}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">
                      {formatRupiah(trx.totalAmount)}
                    </TableCell>
                    <TableCell>
                      <Badge className="bg-emerald-50 text-emerald-700 hover:bg-emerald-50">
                        {trx.paymentStatus === "PAID" ? "Lunas" : trx.paymentStatus}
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

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Memuat ringkasan dashboard dari PostgreSQL...
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}

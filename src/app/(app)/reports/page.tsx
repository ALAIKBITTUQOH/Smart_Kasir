"use client";

import { useCallback, useEffect, useState } from "react";
import { BarChart3, Calendar, Download, Printer, TrendingUp, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader } from "@/components/shared/page-header";
import { SalesChart, type SalesChartPoint } from "@/components/shared/sales-chart";
import { StatCard } from "@/components/shared/stat-card";
import { formatDateTimeWIB, formatRupiah } from "@/lib/format";

interface ReportData {
  summary: {
    totalRevenue: number;
    totalDiscount: number;
    grossProfit: number;
    transactionCount: number;
  };
  chartSeries: SalesChartPoint[];
  topProducts: Array<{
    name: string;
    category: string;
    unit: string;
    qty: number;
    revenue: number;
    profit: number;
  }>;
  shifts: Array<{
    id: string;
    openedAt: string;
    cashierName: string;
    openingCash: number;
    expectedCash: number;
    closingCash: number | null;
    cashDifference: number | null;
    status: "OPEN" | "CLOSED";
  }>;
}

export default function ReportsPage() {
  const [startDate, setStartDate] = useState(() =>
    new Date(Date.now() - 6 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  );
  const [endDate, setEndDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [report, setReport] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);

  const loadReport = useCallback(async (start: string, end: string) => {
    const res = await fetch(
      `/api/admin/reports?startDate=${encodeURIComponent(start)}&endDate=${encodeURIComponent(end)}`
    );
    if (res.ok) {
      setReport(await res.json());
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch(
      `/api/admin/reports?startDate=${encodeURIComponent(startDate)}&endDate=${encodeURIComponent(endDate)}`
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data) setReport(data);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // Hanya muat awal saat mount; pembaruan periode lewat tombol Terapkan Filter
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleExportCsv() {
    if (!report) return;
    const rows = [
      ["Produk", "Kategori", "Qty Terjual", "Satuan", "Omzet", "Laba Kotor"],
      ...report.topProducts.map((p) => [
        `"${p.name}"`,
        `"${p.category}"`,
        String(p.qty),
        p.unit,
        String(p.revenue),
        String(p.profit),
      ]),
    ];
    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `laporan-smartkasir-${startDate}-sd-${endDate}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const summary = report?.summary ?? {
    totalRevenue: 0,
    totalDiscount: 0,
    grossProfit: 0,
    transactionCount: 0,
  };
  const marginPct =
    summary.totalRevenue > 0
      ? ((summary.grossProfit / summary.totalRevenue) * 100).toFixed(1)
      : "0.0";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Laporan & Analitik Toko"
        description="Agregasi langsung dari PostgreSQL: omzet, laba kotor berbasis snapshot HPP, produk terlaris, dan audit shift kasir."
        showSimulationBadge={false}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={!report}
              onClick={handleExportCsv}
              className="gap-1.5 border-blue-200 text-blue-700 hover:bg-blue-50"
            >
              <Download className="size-4" />
              Ekspor CSV
            </Button>
            <Button
              size="sm"
              className="gap-1.5 bg-blue-600 text-white hover:bg-blue-700"
              onClick={() => window.print()}
            >
              <Printer className="size-4" />
              Cetak Ringkasan
            </Button>
          </div>
        }
      />

      <Card className="border-slate-200 bg-white shadow-xs">
        <CardContent className="flex flex-wrap items-center gap-3 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
            <Calendar className="size-4 text-blue-600" />
            Periode Laporan (WIB):
          </div>
          <Input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="h-9 w-40"
          />
          <span className="text-xs text-slate-400">s/d</span>
          <Input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="h-9 w-40"
          />
          <Button
            size="sm"
            onClick={() => void loadReport(startDate, endDate)}
            className="bg-blue-600 text-white hover:bg-blue-700"
          >
            Terapkan Filter
          </Button>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          title="Omzet Bersih Periode"
          value={formatRupiah(summary.totalRevenue)}
          subtitle={`${summary.transactionCount} transaksi COMPLETED (diskon: ${formatRupiah(summary.totalDiscount)})`}
          icon={BarChart3}
          tone="blue"
          badgeText="Live DB"
        />
        <StatCard
          title="Laba Kotor (Batch HPP)"
          value={formatRupiah(summary.grossProfit)}
          subtitle={`Margin rata-rata: ${marginPct}%`}
          icon={TrendingUp}
          tone="emerald"
          badgeText="Live DB"
        />
        <StatCard
          title="Shift Kasir Tercatat"
          value={`${report?.shifts.length ?? 0} Shift`}
          subtitle="Audit kas awal, expected cash, & selisih"
          icon={Users}
          tone="sky"
          badgeText="Live DB"
        />
      </div>

      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList className="bg-blue-50/80 p-1">
          <TabsTrigger value="overview">Grafik Omzet & Profit</TabsTrigger>
          <TabsTrigger value="bestseller">Produk Terlaris</TabsTrigger>
          <TabsTrigger value="shifts">Rekonsiliasi Shift Kasir</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <SalesChart series={report?.chartSeries ?? []} />
        </TabsContent>

        <TabsContent value="bestseller">
          <Card className="border-slate-200 bg-white shadow-xs">
            <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-4">
              <CardTitle className="text-base font-semibold">
                Peringkat Produk Terlaris
              </CardTitle>
              <Badge className="bg-emerald-50 text-emerald-700 hover:bg-emerald-50">
                PostgreSQL Live
              </Badge>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50/80">
                    <TableHead>Produk</TableHead>
                    <TableHead>Kategori</TableHead>
                    <TableHead className="text-right">Qty Terjual</TableHead>
                    <TableHead className="text-right">Omzet</TableHead>
                    <TableHead className="text-right">Laba Kotor</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell colSpan={5} className="py-8 text-center text-xs text-slate-500">
                        Memuat data produk terlaris...
                      </TableCell>
                    </TableRow>
                  ) : (report?.topProducts.length ?? 0) === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="py-8 text-center text-xs text-slate-500">
                        Belum ada penjualan pada periode ini.
                      </TableCell>
                    </TableRow>
                  ) : (
                    report?.topProducts.map((p, idx) => (
                      <TableRow key={idx}>
                        <TableCell className="font-semibold text-slate-900">{p.name}</TableCell>
                        <TableCell className="text-xs text-slate-600">{p.category}</TableCell>
                        <TableCell className="text-right font-medium tabular-nums">
                          {p.qty} {p.unit}
                        </TableCell>
                        <TableCell className="text-right font-semibold tabular-nums">
                          {formatRupiah(p.revenue)}
                        </TableCell>
                        <TableCell className="text-right font-semibold text-emerald-700 tabular-nums">
                          {formatRupiah(p.profit)}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="shifts">
          <Card className="border-slate-200 bg-white shadow-xs">
            <CardHeader className="border-b border-slate-100 pb-4">
              <CardTitle className="text-base font-semibold">
                Audit Shift & Kas Laci Kasir
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50/80">
                    <TableHead>Waktu Buka</TableHead>
                    <TableHead>Kasir</TableHead>
                    <TableHead className="text-right">Kas Awal</TableHead>
                    <TableHead className="text-right">Kas Sistem</TableHead>
                    <TableHead className="text-right">Kas Fisik</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(report?.shifts.length ?? 0) === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="py-8 text-center text-xs text-slate-500">
                        Belum ada shift kasir tercatat.
                      </TableCell>
                    </TableRow>
                  ) : (
                    report?.shifts.map((sh) => (
                      <TableRow key={sh.id}>
                        <TableCell className="text-xs text-slate-600">
                          {formatDateTimeWIB(sh.openedAt)}
                        </TableCell>
                        <TableCell className="font-semibold text-slate-900">
                          {sh.cashierName}
                        </TableCell>
                        <TableCell className="text-right text-xs tabular-nums">
                          {formatRupiah(sh.openingCash)}
                        </TableCell>
                        <TableCell className="text-right text-xs font-semibold tabular-nums">
                          {formatRupiah(sh.expectedCash)}
                        </TableCell>
                        <TableCell className="text-right text-xs tabular-nums">
                          {sh.closingCash !== null ? formatRupiah(sh.closingCash) : "-"}
                        </TableCell>
                        <TableCell>
                          <Badge
                            className={
                              sh.status === "OPEN"
                                ? "bg-blue-50 text-blue-700 hover:bg-blue-50"
                                : "bg-emerald-50 text-emerald-700 hover:bg-emerald-50"
                            }
                          >
                            {sh.status}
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
      </Tabs>
    </div>
  );
}

"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatRupiah } from "@/lib/format";

export interface SalesChartPoint {
  label: string;
  revenue: number;
  profit: number;
  transactions: number;
}

export function SalesChart({
  series,
  showProfitToggle = true,
  title = "Grafik Penjualan & Laba Kotor",
}: {
  series: SalesChartPoint[];
  showProfitToggle?: boolean;
  title?: string;
}) {
  const [metric, setMetric] = useState<"revenue" | "profit">("revenue");
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const data = series;
  const maxVal = Math.max(...data.map((d) => d[metric]), 1);

  return (
    <Card className="border-slate-200/90 bg-white shadow-xs">
      <CardHeader className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <CardTitle className="text-base font-semibold text-slate-900">
              {title}
            </CardTitle>
            <Badge className="bg-emerald-50 text-emerald-700 hover:bg-emerald-50">
              PostgreSQL Live
            </Badge>
          </div>
          <p className="text-xs text-slate-500">
            Agregasi transaksi COMPLETED dari database
          </p>
        </div>

        {showProfitToggle && (
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            <Button
              type="button"
              size="xs"
              variant={metric === "revenue" ? "default" : "ghost"}
              className={metric === "revenue" ? "bg-blue-600 text-white" : "text-slate-600"}
              onClick={() => setMetric("revenue")}
            >
              Omzet
            </Button>
            <Button
              type="button"
              size="xs"
              variant={metric === "profit" ? "default" : "ghost"}
              className={metric === "profit" ? "bg-blue-600 text-white" : "text-slate-600"}
              onClick={() => setMetric("profit")}
            >
              Laba Kotor
            </Button>
          </div>
        )}
      </CardHeader>

      <CardContent className="pt-6">
        {data.length === 0 ? (
          <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-slate-200 text-xs text-slate-400">
            Belum ada transaksi COMPLETED pada periode ini.
          </div>
        ) : (
          <div className="flex h-64 items-end gap-3 sm:gap-5">
            {data.map((item, idx) => {
              const val = item[metric];
              const pct = Math.max(10, Math.round((val / maxVal) * 100));
              const isHovered = hoveredIdx === idx;
              return (
                <div
                  key={`${item.label}-${idx}`}
                  className="relative flex h-full flex-1 flex-col items-center justify-end gap-2"
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                >
                  {isHovered && (
                    <div className="absolute -top-2 z-10 w-40 -translate-y-full rounded-lg border border-blue-200 bg-slate-900 px-2.5 py-2 text-[11px] text-white shadow-lg">
                      <div className="font-semibold text-blue-200">{item.label}</div>
                      <div className="mt-0.5 flex justify-between">
                        <span>Omzet:</span>
                        <span className="font-medium tabular-nums">
                          {formatRupiah(item.revenue)}
                        </span>
                      </div>
                      {showProfitToggle && (
                        <div className="flex justify-between">
                          <span>Laba:</span>
                          <span className="font-medium text-sky-300 tabular-nums">
                            {formatRupiah(item.profit)}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between text-slate-300">
                        <span>Struk:</span>
                        <span>{item.transactions} trx</span>
                      </div>
                    </div>
                  )}

                  <span className="hidden text-[11px] font-medium text-slate-500 tabular-nums sm:block">
                    {val >= 1000000
                      ? `${(val / 1000000).toFixed(1)}jt`
                      : `${Math.round(val / 1000)}rb`}
                  </span>

                  <div className="flex w-full flex-1 items-end justify-center">
                    <div
                      style={{ height: `${pct}%` }}
                      className={`w-full max-w-12 rounded-t-lg transition-all duration-200 ${
                        metric === "revenue"
                          ? isHovered
                            ? "bg-blue-700 shadow-md shadow-blue-200"
                            : "bg-gradient-to-t from-blue-600 to-blue-400"
                          : isHovered
                          ? "bg-sky-700 shadow-md shadow-sky-200"
                          : "bg-gradient-to-t from-sky-600 to-sky-400"
                      }`}
                    />
                  </div>

                  <span className="text-xs font-medium text-slate-600">{item.label}</span>
                </div>
              );
            })}
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
          <span>
            Total transaksi pada grafik: {data.reduce((a, b) => a + b.transactions, 0)} struk
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

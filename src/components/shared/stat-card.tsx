import type { LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "cn";

interface StatCardProps {
  title: string;
  value: string;
  subtitle: string;
  icon: LucideIcon;
  tone?: "blue" | "sky" | "amber" | "emerald";
  badgeText?: string;
}

const TONE_MAP = {
  blue: "bg-blue-50 text-blue-600 ring-blue-100",
  sky: "bg-sky-50 text-sky-600 ring-sky-100",
  amber: "bg-amber-50 text-amber-600 ring-amber-100",
  emerald: "bg-emerald-50 text-emerald-600 ring-emerald-100",
};

export function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  tone = "blue",
  badgeText = "Simulasi",
}: StatCardProps) {
  return (
    <Card className="border-slate-200/90 bg-white shadow-xs transition-shadow hover:shadow-md">
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                {title}
              </p>
              <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700">
                {badgeText}
              </span>
            </div>
            <p className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {value}
            </p>
          </div>
          <div
            className={cn(
              "flex size-10 shrink-0 items-center justify-center rounded-xl ring-1",
              TONE_MAP[tone]
            )}
          >
            <Icon className="size-5" />
          </div>
        </div>
        <p className="mt-3 text-xs text-slate-500">{subtitle}</p>
      </CardContent>
    </Card>
  );
}

import { FlaskConical, Info } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "cn";

export function SimulationBadge({
  className,
  label = "Simulasi UI",
}: {
  className?: string;
  label?: string;
}) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "gap-1 border-blue-200 bg-blue-50 text-blue-700 font-medium text-[11px] px-2 py-0.5",
        className
      )}
    >
      <FlaskConical className="size-3" />
      {label}
    </Badge>
  );
}

export function SimulationBanner({
  context = "halaman ini",
}: {
  context?: string;
}) {
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-blue-200 bg-blue-50/80 px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-2.5 text-blue-900">
        <Info className="mt-0.5 size-4 shrink-0 text-blue-600" />
        <div>
          <span className="font-semibold">Mode Pratinjau Desain & Navigasi:</span>{" "}
          Data pada {context} adalah <span className="font-semibold underline decoration-blue-400">data simulasi UI</span>{" "}
          untuk validasi alur toko sembako, bukan catatan transaksi atau stok sungguhan di database.
        </div>
      </div>
      <SimulationBadge className="self-start sm:self-auto shrink-0 bg-white" label="Bukan Data Produksi" />
    </div>
  );
}

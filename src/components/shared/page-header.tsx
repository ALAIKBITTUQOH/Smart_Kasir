import type { ReactNode } from "react";
import { SimulationBadge } from "./simulation-badge";

interface PageHeaderProps {
  title: string;
  description: string;
  actions?: ReactNode;
  showSimulationBadge?: boolean;
}

export function PageHeader({
  title,
  description,
  actions,
  showSimulationBadge = true,
}: PageHeaderProps) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            {title}
          </h1>
          {showSimulationBadge && <SimulationBadge />}
        </div>
        <p className="text-sm text-slate-500">{description}</p>
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      )}
    </div>
  );
}

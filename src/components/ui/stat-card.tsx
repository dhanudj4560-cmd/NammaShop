import React from "react";

interface StatCardProps {
  label: string;
  value: string | number;
  helper?: string;
  icon?: React.ReactNode;
  accent?: "green" | "amber" | "slate" | "red";
}

export function StatCard({
  label,
  value,
  helper,
  icon,
  accent = "green",
}: StatCardProps) {
  const iconStyleMap = {
    green: "bg-emerald-50/90 text-emerald-700 border-emerald-200/80",
    amber: "bg-amber-50/90 text-amber-700 border-amber-200/80",
    slate: "bg-slate-100/90 text-slate-600 border-slate-200/80",
    red: "bg-red-50/90 text-red-700 border-red-200/80",
  };

  return (
    <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors hover:border-slate-300/90">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            {label}
          </p>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {value}
          </p>
        </div>
        {icon && (
          <div
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${iconStyleMap[accent]}`}
          >
            {icon}
          </div>
        )}
      </div>
      {helper && (
        <p className="mt-2 truncate text-xs text-slate-500">{helper}</p>
      )}
    </div>
  );
}

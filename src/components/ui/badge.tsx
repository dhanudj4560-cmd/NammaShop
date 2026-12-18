import React from "react";
import { StockStatus } from "@/types/nammashop";

type BadgeVariant = "green" | "amber" | "red" | "neutral" | "outline";

interface BadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  dot?: boolean;
  className?: string;
}

const variantClasses: Record<BadgeVariant, string> = {
  green: "bg-emerald-50 text-emerald-800 border-emerald-200/90",
  amber: "bg-amber-50 text-amber-800 border-amber-200/90",
  red: "bg-red-50 text-red-700 border-red-200/90",
  neutral: "bg-slate-100 text-slate-700 border-slate-200/80",
  outline: "bg-white text-slate-600 border-slate-200",
};

const dotClasses: Record<BadgeVariant, string> = {
  green: "bg-emerald-600",
  amber: "bg-amber-500",
  red: "bg-red-500",
  neutral: "bg-slate-400",
  outline: "bg-slate-400",
};

export function Badge({
  children,
  variant = "neutral",
  dot = false,
  className = "",
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium leading-4 ${variantClasses[variant]} ${className}`}
    >
      {dot && (
        <span
          className={`h-1.5 w-1.5 rounded-full ${dotClasses[variant]}`}
          aria-hidden="true"
        />
      )}
      {children}
    </span>
  );
}

export function StockStatusBadge({ status }: { status: StockStatus }) {
  const variant: BadgeVariant =
    status === "In Stock"
      ? "green"
      : status === "Low Stock"
      ? "amber"
      : "red";

  return (
    <Badge variant={variant} dot>
      {status}
    </Badge>
  );
}

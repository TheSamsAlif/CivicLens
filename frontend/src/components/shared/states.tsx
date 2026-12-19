import * as React from "react";
import { AlertTriangle, Inbox, Info, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { DEMO_DATA_DISCLAIMER } from "@/data/mock-data";

export function DemoNoticeBanner({
  className,
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  return (
    <div
      role="status"
      className={cn(
        "flex items-start sm:items-center gap-2.5 rounded-xl border border-amber-500/25 bg-amber-500/8 px-3.5 py-2 text-xs text-amber-200/90",
        compact && "py-1.5 px-3 text-[11px]",
        className
      )}
    >
      <Info className="h-4 w-4 shrink-0 text-amber-400 mt-0.5 sm:mt-0" aria-hidden="true" />
      <p className="leading-relaxed">
        <span className="font-semibold text-amber-300">Demo Data: </span>
        {DEMO_DATA_DISCLAIMER}
      </p>
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  delta,
  deltaTone = "positive",
  icon,
  className,
}: {
  label: string;
  value: string | number;
  hint?: string;
  delta?: string;
  deltaTone?: "positive" | "negative" | "neutral";
  icon?: React.ReactNode;
  className?: string;
}) {
  const deltaClass =
    deltaTone === "positive"
      ? "text-emerald-400 bg-emerald-500/10 border-emerald-500/25"
      : deltaTone === "negative"
        ? "text-rose-400 bg-rose-500/10 border-rose-500/25"
        : "text-slate-300 bg-slate-500/10 border-slate-500/25";

  return (
    <div className={cn("surface-card-interactive rounded-2xl p-5", className)}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
          {label}
        </p>
        {icon && (
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-500/10 text-teal-300 border border-teal-500/20">
            {icon}
          </div>
        )}
      </div>
      <div className="mt-3 flex items-baseline gap-2.5 flex-wrap">
        <span className="text-2xl sm:text-[28px] font-bold tracking-tight text-slate-50 tabular-nums">
          {value}
        </span>
        {delta && (
          <span
            className={cn(
              "inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium",
              deltaClass
            )}
          >
            {delta}
          </span>
        )}
      </div>
      {hint && <p className="mt-1.5 text-xs text-slate-400">{hint}</p>}
    </div>
  );
}

export function LoadingState({
  label = "Loading view...",
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "surface-card flex flex-col items-center justify-center rounded-2xl px-6 py-14 text-center",
        className
      )}
    >
      <Loader2 className="h-6 w-6 animate-spin text-teal-400 mb-3" />
      <p className="text-sm text-slate-300">{label}</p>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
  className,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "surface-card flex flex-col items-center justify-center rounded-2xl px-6 py-14 text-center",
        className
      )}
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-800/80 border border-slate-700/70 text-slate-400 mb-4">
        {icon ?? <Inbox className="h-5 w-5" />}
      </div>
      <h3 className="text-sm font-semibold text-slate-100">{title}</h3>
      <p className="mt-1.5 max-w-md text-xs text-slate-400 leading-relaxed">
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = "Unable to load data",
  description = "This is a simulated error state preview. In production, verify network connectivity or retry the API request.",
  action,
  className,
}: {
  title?: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        "rounded-2xl border border-rose-500/30 bg-rose-500/8 px-6 py-12 flex flex-col items-center justify-center text-center",
        className
      )}
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-300 mb-4">
        <AlertTriangle className="h-5 w-5" />
      </div>
      <h3 className="text-sm font-semibold text-rose-200">{title}</h3>
      <p className="mt-1.5 max-w-md text-xs text-rose-200/75 leading-relaxed">
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
  badge,
}: {
  title: string;
  description: string;
  actions?: React.ReactNode;
  badge?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <div className="flex items-center gap-2.5 flex-wrap">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-50">
            {title}
          </h1>
          {badge}
        </div>
        <p className="mt-1 text-sm text-slate-400 max-w-2xl">{description}</p>
      </div>
      {actions && (
        <div className="flex items-center gap-2.5 flex-wrap shrink-0">
          {actions}
        </div>
      )}
    </div>
  );
}

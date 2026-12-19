import {
  AlertOctagon,
  Car,
  Construction,
  Droplets,
  LightbulbOff,
  Trash2,
} from "lucide-react";
import { cn, SEVERITY_META, STATUS_META } from "@/lib/utils";
import type { IssueCategorySlug, IssueSeverity, IssueStatus } from "@/types";

export function StatusBadge({
  status,
  className,
}: {
  status: IssueStatus;
  className?: string;
}) {
  const meta = STATUS_META[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        meta.badgeClass,
        className
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", meta.dotClass)} />
      {meta.label}
    </span>
  );
}

export function SeverityBadge({
  severity,
  className,
}: {
  severity: IssueSeverity;
  className?: string;
}) {
  const meta = SEVERITY_META[severity];
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        meta.badgeClass,
        className
      )}
    >
      {meta.label}
    </span>
  );
}

export function CategoryIcon({
  category,
  className = "h-4 w-4",
}: {
  category: IssueCategorySlug;
  className?: string;
}) {
  switch (category) {
    case "pothole":
      return <Construction className={className} />;
    case "garbage":
      return <Trash2 className={className} />;
    case "waterlogging":
      return <Droplets className={className} />;
    case "streetlight":
      return <LightbulbOff className={className} />;
    case "traffic":
      return <Car className={className} />;
    default:
      return <AlertOctagon className={className} />;
  }
}

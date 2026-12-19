import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { IssueCategorySlug, IssueSeverity, IssueStatus, UserRole } from "@/types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const STATUS_META: Record<
  IssueStatus,
  { label: string; badgeClass: string; dotClass: string }
> = {
  submitted: {
    label: "Submitted",
    badgeClass: "bg-slate-500/15 text-slate-300 border-slate-500/30",
    dotClass: "bg-slate-400",
  },
  under_review: {
    label: "Under Review",
    badgeClass: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    dotClass: "bg-amber-400",
  },
  verified: {
    label: "Verified",
    badgeClass: "bg-cyan-500/15 text-cyan-300 border-cyan-500/30",
    dotClass: "bg-cyan-400",
  },
  in_progress: {
    label: "In Progress",
    badgeClass: "bg-teal-500/15 text-teal-300 border-teal-500/30",
    dotClass: "bg-teal-400",
  },
  resolved: {
    label: "Resolved",
    badgeClass: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    dotClass: "bg-emerald-400",
  },
  rejected: {
    label: "Rejected",
    badgeClass: "bg-rose-500/15 text-rose-300 border-rose-500/30",
    dotClass: "bg-rose-400",
  },
  duplicate: {
    label: "Duplicate",
    badgeClass: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30",
    dotClass: "bg-indigo-400",
  },
};

export const SEVERITY_META: Record<
  IssueSeverity,
  { label: string; badgeClass: string; colorHex: string }
> = {
  low: {
    label: "Low",
    badgeClass: "bg-slate-500/15 text-slate-300 border-slate-500/30",
    colorHex: "#94a3b8",
  },
  medium: {
    label: "Medium",
    badgeClass: "bg-sky-500/15 text-sky-300 border-sky-500/30",
    colorHex: "#38bdf8",
  },
  high: {
    label: "High",
    badgeClass: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    colorHex: "#f59e0b",
  },
  critical: {
    label: "Critical",
    badgeClass: "bg-rose-500/15 text-rose-300 border-rose-500/30",
    colorHex: "#f43f5e",
  },
};

export const CATEGORY_LABELS: Record<IssueCategorySlug, string> = {
  pothole: "Pothole & Road Damage",
  garbage: "Garbage Accumulation",
  waterlogging: "Waterlogging",
  streetlight: "Broken Streetlight",
  traffic: "Traffic Obstruction",
};

export const ROLE_LABELS: Record<UserRole, string> = {
  citizen: "Citizen",
  ward_officer: "Ward Officer",
  city_admin: "City Admin",
  super_admin: "Super Admin",
};

export function formatRelativeDate(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

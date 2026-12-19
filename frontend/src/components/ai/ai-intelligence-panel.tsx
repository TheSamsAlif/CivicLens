"use client";

import {
  CheckCircle2,
  Clock,
  CopyCheck,
  MapPin,
  ScanEye,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import type { AIDetectionResult } from "@/types";
import { CATEGORY_LABELS, cn, formatDateTime, SEVERITY_META } from "@/lib/utils";
import { SeverityBadge } from "@/components/issues/issue-badges";
import { Badge } from "@/components/ui/badge";

interface AIIntelligencePanelProps {
  detection: AIDetectionResult;
  compact?: boolean;
  onConfirm?: () => void;
  onOverride?: () => void;
}

export function AIIntelligencePanel({
  detection,
  compact = false,
  onConfirm,
  onOverride,
}: AIIntelligencePanelProps) {
  const confidencePct = Math.round(detection.confidence * 100);
  const sevMeta = SEVERITY_META[detection.suggestedSeverity];
  const isLowConfidence = detection.confidence < 0.65;

  return (
    <div className="surface-card rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 px-5 py-4 bg-navy-900/60">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-500/15 border border-teal-500/30 text-teal-300">
            <ScanEye className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-semibold text-slate-100">
                AI Intelligence Panel
              </h3>
              <Badge variant="warning">Simulated Preview</Badge>
            </div>
            <p className="text-xs text-slate-400 font-mono truncate">
              {detection.trackingCode} • {detection.modelVersion}
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs text-slate-400 font-mono">
          <Clock className="h-3.5 w-3.5 text-teal-400" />
          {detection.inferenceMs} ms (demo)
        </span>
      </div>

      <div className={cn("grid gap-5 p-5", !compact && "lg:grid-cols-12")}>
        {/* Visual Detection Preview Canvas */}
        <div className={cn(!compact && "lg:col-span-7")}>
          <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-slate-700/70 bg-navy-950">
            {/* Simulated road scene background */}
            <div className="absolute inset-0 bg-gradient-to-b from-slate-900 via-slate-800/70 to-slate-950" />
            <div className="absolute inset-0 bg-city-grid opacity-55" />
            <svg
              viewBox="0 0 800 500"
              className="absolute inset-0 h-full w-full opacity-45"
              aria-hidden="true"
            >
              <polygon points="0,500 260,180 540,180 800,500" fill="#1e293b" />
              <line
                x1="400"
                y1="190"
                x2="400"
                y2="495"
                stroke="#475569"
                strokeWidth="4"
                strokeDasharray="18 16"
              />
              <rect x="40" y="95" width="90" height="85" rx="4" fill="#0f172a" />
              <rect x="145" y="70" width="110" height="110" rx="4" fill="#0f172a" />
              <rect x="560" y="80" width="100" height="100" rx="4" fill="#0f172a" />
              <rect x="675" y="100" width="85" height="80" rx="4" fill="#0f172a" />
              <circle cx="385" cy="140" r="10" fill="#14b8a6" fillOpacity="0.22" />
            </svg>

            {/* Bounding box overlays */}
            {detection.boundingBoxes.map((box) => {
              const boxPct = Math.round(box.confidence * 100);
              return (
                <div
                  key={box.id}
                  style={{
                    left: `${box.x}%`,
                    top: `${box.y}%`,
                    width: `${box.width}%`,
                    height: `${box.height}%`,
                  }}
                  className={cn(
                    "absolute rounded-lg border-2 transition-all",
                    box.confidence < 0.65
                      ? "border-amber-400 bg-amber-400/12 shadow-[0_0_20px_rgba(245,158,11,0.2)]"
                      : "border-teal-400 bg-teal-400/12 shadow-[0_0_20px_rgba(20,184,166,0.22)]"
                  )}
                >
                  <span
                    className={cn(
                      "absolute -top-6 left-0 inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-mono font-semibold whitespace-nowrap",
                      box.confidence < 0.65
                        ? "bg-amber-400 text-slate-950"
                        : "bg-teal-400 text-slate-950"
                    )}
                  >
                    {box.label} {boxPct}%
                  </span>
                </div>
              );
            })}

            {/* Subtle frame watermark */}
            <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
              <span className="rounded-md bg-navy-950/85 border border-slate-700/70 px-2.5 py-1 text-[11px] font-mono text-slate-300 backdrop-blur-xs">
                FRAME PREVIEW (NO LIVE MODEL)
              </span>
              <span className="hidden sm:inline-flex rounded-md bg-navy-950/85 border border-slate-700/70 px-2.5 py-1 text-[11px] font-mono text-teal-300 backdrop-blur-xs">
                {detection.boundingBoxes.length} region
                {detection.boundingBoxes.length > 1 ? "s" : ""} tagged
              </span>
            </div>
          </div>
        </div>

        {/* Structured Telemetry Details */}
        <div className={cn("flex flex-col gap-4", !compact && "lg:col-span-5")}>
          {/* Category & Severity */}
          <div className="rounded-xl border border-slate-800 bg-navy-900/70 p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                  Predicted Category
                </p>
                <p className="mt-1 text-base font-semibold text-slate-50">
                  {CATEGORY_LABELS[detection.predictedCategory]}
                </p>
                <p className="text-xs text-slate-400">{detection.predictedLabel}</p>
              </div>
              <SeverityBadge severity={detection.suggestedSeverity} />
            </div>

            {/* Confidence Bar */}
            <div className="pt-2 border-t border-slate-800/80">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="text-slate-400 flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-teal-400" />
                  Confidence Score
                </span>
                <span
                  className={cn(
                    "font-mono font-semibold tabular-nums",
                    isLowConfidence ? "text-amber-300" : "text-emerald-300"
                  )}
                >
                  {confidencePct}%
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${confidencePct}%`,
                    background: isLowConfidence
                      ? "linear-gradient(90deg, #f59e0b, #fbbf24)"
                      : `linear-gradient(90deg, #14b8a6, ${sevMeta.colorHex === "#f43f5e" ? "#10b981" : "#34d399"})`,
                  }}
                />
              </div>
              <p className="mt-1.5 text-[11px] text-slate-500">
                {isLowConfidence
                  ? "Below 65% threshold — routed to human-in-the-loop review queue."
                  : "Above 65% demo auto-triage threshold."}
              </p>
            </div>
          </div>

          {/* Location Info */}
          <div className="rounded-xl border border-slate-800 bg-navy-900/70 p-4 space-y-2">
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-teal-400" />
              Location Metadata
            </p>
            <p className="text-sm font-medium text-slate-100">
              {detection.locationLabel}
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400 font-mono">
              <span>{detection.ward}</span>
              <span>
                {detection.coordinates.lat.toFixed(4)}° N,{" "}
                {detection.coordinates.lng.toFixed(4)}° E
              </span>
            </div>
            <p className="text-[11px] text-slate-500">
              Analyzed: {formatDateTime(detection.detectedAt)}
            </p>
          </div>

          {/* Duplicate candidate alert if present */}
          {detection.duplicateCandidateCode && (
            <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-3.5 flex items-start gap-2.5">
              <CopyCheck className="h-4 w-4 text-indigo-300 shrink-0 mt-0.5" />
              <div className="text-xs leading-relaxed">
                <p className="font-semibold text-indigo-200">
                  Possible Duplicate Candidate
                </p>
                <p className="text-indigo-200/80">
                  Matched with{" "}
                  <span className="font-mono font-semibold">
                    {detection.duplicateCandidateCode}
                  </span>{" "}
                  ({detection.duplicateDistanceMeters}m away).
                </p>
              </div>
            </div>
          )}

          {/* Notes & Review Actions */}
          <p className="text-xs text-slate-400 leading-relaxed">{detection.notes}</p>

          {(onConfirm || onOverride) && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {onConfirm && (
                <button
                  type="button"
                  onClick={onConfirm}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/35 px-3 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 transition-colors cursor-pointer"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Confirm Classification
                </button>
              )}
              {onOverride && (
                <button
                  type="button"
                  onClick={onOverride}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-xs font-medium text-slate-200 hover:border-amber-500/40 hover:text-amber-200 transition-colors cursor-pointer"
                >
                  <ShieldAlert className="h-3.5 w-3.5" />
                  Flag for Override
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

"use client";

import * as React from "react";
import { Flame, Info, Layers, MapPin } from "lucide-react";
import { apiRequest, ApiError, type ApiCategory } from "@/lib/api";
import {
  ErrorState,
  LoadingState,
  PageHeader,
} from "@/components/shared/states";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { IntelligenceMap } from "@/components/maps/intelligence-map-client";
import {
  CATEGORY_MAP_COLORS,
  type GeoMarker,
  type HeatPoint,
} from "@/components/maps/intelligence-map";

interface MarkersResponse {
  markers: GeoMarker[];
  count: number;
  missing_gps_count: number;
  attribution: string;
  privacy_note: string;
}

interface HeatmapResponse {
  mode: "reported" | "verified";
  points: HeatPoint[];
  total_points: number;
  area_summary: Array<{ zone: string; count: number }>;
  disclaimer: string;
}

export default function AdminMapMonitoringPage() {
  const [categories, setCategories] = React.useState<ApiCategory[]>([]);
  const [markersRes, setMarkersRes] = React.useState<MarkersResponse | null>(null);
  const [heatRes, setHeatRes] = React.useState<HeatmapResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [category, setCategory] = React.useState("all");
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [severity, setSeverity] = React.useState("all");
  const [dateFrom, setDateFrom] = React.useState("");
  const [dateTo, setDateTo] = React.useState("");
  const [showHeatmap, setShowHeatmap] = React.useState(true);
  const [heatMode, setHeatMode] = React.useState<"reported" | "verified">("reported");
  const [enableClustering, setEnableClustering] = React.useState(true);
  const [selected, setSelected] = React.useState<GeoMarker | null>(null);

  const loadData = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const mParams = new URLSearchParams();
      const hParams = new URLSearchParams({ mode: heatMode });
      if (category !== "all") {
        mParams.set("category", category);
        hParams.set("category", category);
      }
      if (statusFilter !== "all") mParams.set("status", statusFilter);
      if (severity !== "all") mParams.set("severity", severity);
      if (dateFrom) {
        mParams.set("date_from", dateFrom);
        hParams.set("date_from", dateFrom);
      }
      if (dateTo) {
        mParams.set("date_to", dateTo);
        hParams.set("date_to", dateTo);
      }

      const [cats, mk, hm] = await Promise.all([
        apiRequest<ApiCategory[]>("/categories"),
        apiRequest<MarkersResponse>(`/geo/markers?${mParams.toString()}`),
        apiRequest<HeatmapResponse>(`/geo/heatmap?${hParams.toString()}`),
      ]);
      setCategories(cats);
      setMarkersRes(mk);
      setHeatRes(hm);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Failed to load geospatial data from backend."
      );
    } finally {
      setLoading(false);
    }
  }, [category, statusFilter, severity, dateFrom, dateTo, heatMode]);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Interactive City Map & Heatmap"
        description="Real PostgreSQL/PostGIS issue locations with category markers, clustering, and reported vs verified density."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              variant={enableClustering ? "secondary" : "outline"}
              size="sm"
              onClick={() => setEnableClustering((v) => !v)}
            >
              <Layers className="h-4 w-4" />
              {enableClustering ? "Cluster On" : "Cluster Off"}
            </Button>
            <Button
              variant={showHeatmap ? "primary" : "secondary"}
              size="sm"
              onClick={() => setShowHeatmap((v) => !v)}
            >
              <Flame className="h-4 w-4" />
              {showHeatmap ? "Heatmap On" : "Heatmap Off"}
            </Button>
          </div>
        }
      />

      {/* Filters */}
      <div className="surface-card rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <Select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category filter">
          <option value="all">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.slug}>{c.name_en}</option>
          ))}
        </Select>
        <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Status filter">
          <option value="all">All Statuses</option>
          <option value="submitted">Submitted</option>
          <option value="under_review">Under Review</option>
          <option value="verified">Verified</option>
          <option value="in_progress">In Progress</option>
          <option value="resolved">Resolved</option>
          <option value="rejected">Rejected</option>
          <option value="duplicate">Duplicate</option>
        </Select>
        <Select value={severity} onChange={(e) => setSeverity(e.target.value)} aria-label="Severity filter">
          <option value="all">All Severities</option>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
          <option value="critical">Critical</option>
        </Select>
        <Select
          value={heatMode}
          onChange={(e) => setHeatMode(e.target.value as "reported" | "verified")}
          aria-label="Heatmap mode"
        >
          <option value="reported">Heatmap: Reported Density</option>
          <option value="verified">Heatmap: Verified Density</option>
        </Select>
        <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} aria-label="Date from" />
        <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} aria-label="Date to" />
      </div>

      {/* Disclaimer & GPS Status */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-navy-900/60 px-4 py-2.5 text-xs text-slate-300">
        <span className="flex items-center gap-2">
          <Info className="h-4 w-4 text-teal-400 shrink-0" />
          Density reflects submission volume only and does not prove an area is dangerous. Coordinates rounded (~11m) for privacy.
        </span>
        {markersRes && (
          <div className="flex items-center gap-2 font-mono">
            <Badge variant="accent">{markersRes.count} valid GPS</Badge>
            <Badge variant="outline">{markersRes.missing_gps_count} missing GPS</Badge>
          </div>
        )}
      </div>

      {error ? (
        <ErrorState
          description={error}
          action={<Button variant="secondary" size="sm" onClick={loadData}>Retry</Button>}
        />
      ) : loading || !markersRes || !heatRes ? (
        <LoadingState label="Querying geospatial markers and density..." className="h-[520px]" />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <Card className="xl:col-span-8">
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
              <CardTitle>Dhaka Issue Map ({markersRes.count} markers)</CardTitle>
              <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-slate-400">
                {Object.entries(CATEGORY_MAP_COLORS)
                  .filter(([k]) => k !== "unknown")
                  .map(([slug, meta]) => (
                    <span key={slug} className="inline-flex items-center gap-1">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: meta.color }}
                      />
                      {meta.label}
                    </span>
                  ))}
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              <IntelligenceMap
                markers={markersRes.markers}
                heatPoints={heatRes.points}
                showHeatmap={showHeatmap}
                heatMode={heatMode}
                enableClustering={enableClustering}
                onSelectMarker={setSelected}
              />
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 pt-1">
                <span>
                  Heatmap Legend:{" "}
                  <strong className={heatMode === "verified" ? "text-emerald-300" : "text-amber-300"}>
                    {heatMode === "verified" ? "Emerald = Verified Density" : "Amber = Reported Density"}
                  </strong>
                </span>
                <span>{markersRes.attribution}</span>
              </div>
            </CardContent>
          </Card>

          <div className="xl:col-span-4 space-y-5">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-teal-400" />
                  Selected Issue
                </CardTitle>
              </CardHeader>
              <CardContent>
                {selected ? (
                  <div className="space-y-2.5 text-xs">
                    <p className="font-mono text-teal-400">{selected.tracking_code}</p>
                    <p className="text-sm font-semibold text-slate-100">{selected.title}</p>
                    <p className="text-slate-400">{selected.category_name} • {selected.zone}</p>
                    <p className="capitalize text-slate-300">
                      Status: {selected.complaint_status.replace("_", " ")} • Verification: {selected.verification_status.replace("_", " ")}
                    </p>
                    <p className="font-mono text-slate-500">
                      {selected.latitude.toFixed(4)}° N, {selected.longitude.toFixed(4)}° E
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-slate-400">
                    Click any map marker to inspect public-safe issue details.
                  </p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Area-Wise Density ({heatMode})</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {heatRes.area_summary.length === 0 ? (
                  <p className="text-xs text-slate-400">No matching points for current filters.</p>
                ) : (
                  heatRes.area_summary.map((a) => (
                    <div
                      key={a.zone}
                      className="flex items-center justify-between rounded-lg border border-slate-800 bg-navy-900/60 px-3 py-2 text-xs"
                    >
                      <span className="text-slate-200 truncate">{a.zone}</span>
                      <span className="font-mono font-semibold text-teal-300 tabular-nums">
                        {a.count}
                      </span>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}

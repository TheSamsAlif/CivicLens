"use client";

import * as React from "react";
import L from "leaflet";

export interface GeoMarker {
  id: string;
  tracking_code: string;
  title: string;
  category_slug: string;
  category_name: string;
  complaint_status: string;
  verification_status: string;
  severity_level: string;
  zone: string;
  ward: string | null;
  latitude: number;
  longitude: number;
  created_at: string;
}

export interface HeatPoint {
  latitude: number;
  longitude: number;
  weight: number;
  category_slug: string;
  verification_status: string;
}

export const CATEGORY_MAP_COLORS: Record<string, { color: string; symbol: string; label: string }> = {
  pothole: { color: "#14b8a6", symbol: "P", label: "Potholes" },
  garbage: { color: "#10b981", symbol: "G", label: "Garbage" },
  waterlogging: { color: "#38bdf8", symbol: "W", label: "Waterlogging" },
  streetlight: { color: "#f59e0b", symbol: "L", label: "Streetlight" },
  traffic: { color: "#f43f5e", symbol: "T", label: "Traffic" },
  unknown: { color: "#94a3b8", symbol: "?", label: "Other" },
};

interface IntelligenceMapInnerProps {
  markers: GeoMarker[];
  heatPoints: HeatPoint[];
  showHeatmap: boolean;
  heatMode: "reported" | "verified";
  enableClustering: boolean;
  onSelectMarker?: (marker: GeoMarker) => void;
  heightClass?: string;
}

function makeCategoryIcon(slug: string) {
  const meta = CATEGORY_MAP_COLORS[slug] || CATEGORY_MAP_COLORS.unknown;
  return L.divIcon({
    className: "civiclens-marker",
    html: `<div style="
      width:28px;height:28px;border-radius:999px;
      background:${meta.color};color:#060b14;
      border:2px solid #060b14;
      display:flex;align-items:center;justify-content:center;
      font-weight:800;font-size:11px;font-family:monospace;
      box-shadow:0 4px 14px rgba(0,0,0,0.45);
    ">${meta.symbol}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

function makeClusterIcon(count: number) {
  const size = count >= 20 ? 42 : count >= 6 ? 36 : 30;
  return L.divIcon({
    className: "civiclens-cluster",
    html: `<div style="
      width:${size}px;height:${size}px;border-radius:999px;
      background:rgba(20,184,166,0.9);color:#060b14;
      border:3px solid rgba(15,23,42,0.95);
      display:flex;align-items:center;justify-content:center;
      font-weight:800;font-size:12px;font-family:monospace;
      box-shadow:0 6px 18px rgba(20,184,166,0.35);
    ">${count}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

export function IntelligenceMapInner({
  markers,
  heatPoints,
  showHeatmap,
  heatMode,
  enableClustering,
  onSelectMarker,
  heightClass = "h-[520px]",
}: IntelligenceMapInnerProps) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const mapRef = React.useRef<L.Map | null>(null);
  const layerGroupRef = React.useRef<L.LayerGroup | null>(null);
  const [zoom, setZoom] = React.useState(12);

  React.useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: [23.7806, 90.4006],
      zoom: 12,
      zoomControl: true,
    });
    L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; CARTO',
      maxZoom: 19,
    }).addTo(map);
    layerGroupRef.current = L.layerGroup().addTo(map);
    map.on("zoomend", () => setZoom(map.getZoom()));
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  React.useEffect(() => {
    const group = layerGroupRef.current;
    const map = mapRef.current;
    if (!group || !map) return;

    group.clearLayers();

    // Heatmap overlay (reported vs verified distinct palette)
    if (showHeatmap && heatPoints.length > 0) {
      const heatColor = heatMode === "verified" ? "#10b981" : "#f59e0b";
      heatPoints.forEach((pt) => {
        L.circle([pt.latitude, pt.longitude], {
          radius: 420 + pt.weight * 480,
          color: heatColor,
          weight: 0,
          fillColor: heatColor,
          fillOpacity: Math.min(0.45, 0.14 + pt.weight * 0.22),
        }).addTo(group);
      });
    }

    // Zoom-aware grid clustering when enabled and zoomed out
    const shouldCluster = enableClustering && zoom < 14 && markers.length > 1;
    if (shouldCluster) {
      const cellDeg = zoom <= 11 ? 0.03 : zoom === 12 ? 0.015 : 0.008;
      const buckets = new Map<string, GeoMarker[]>();
      markers.forEach((m) => {
        const key = `${Math.floor(m.latitude / cellDeg)}:${Math.floor(m.longitude / cellDeg)}`;
        const arr = buckets.get(key) || [];
        arr.push(m);
        buckets.set(key, arr);
      });

      buckets.forEach((bucket) => {
        if (bucket.length === 1) {
          const m = bucket[0];
          const mk = L.marker([m.latitude, m.longitude], {
            icon: makeCategoryIcon(m.category_slug),
          });
          mk.bindPopup(
            `<div style="min-width:190px;font-family:inherit;">
              <div style="font-size:11px;color:#2dd4bf;font-family:monospace;">${m.tracking_code}</div>
              <div style="font-size:13px;font-weight:600;color:#f8fafc;margin:3px 0;">${m.title}</div>
              <div style="font-size:11px;color:#94a3b8;">${m.category_name} • ${m.zone}</div>
              <div style="font-size:11px;color:#cbd5e1;margin-top:4px;text-transform:capitalize;">${m.complaint_status.replace("_", " ")} • ${m.verification_status.replace("_", " ")}</div>
            </div>`
          );
          mk.on("click", () => onSelectMarker?.(m));
          mk.addTo(group);
          return;
        }
        const avgLat = bucket.reduce((s, x) => s + x.latitude, 0) / bucket.length;
        const avgLng = bucket.reduce((s, x) => s + x.longitude, 0) / bucket.length;
        const cluster = L.marker([avgLat, avgLng], {
          icon: makeClusterIcon(bucket.length),
        });
        cluster.bindTooltip(`${bucket.length} issues — click to zoom`);
        cluster.on("click", () => {
          map.setView([avgLat, avgLng], Math.min(16, zoom + 2));
        });
        cluster.addTo(group);
      });
      return;
    }

    markers.forEach((m) => {
      const mk = L.marker([m.latitude, m.longitude], {
        icon: makeCategoryIcon(m.category_slug),
      });
      mk.bindPopup(
        `<div style="min-width:190px;font-family:inherit;">
          <div style="font-size:11px;color:#2dd4bf;font-family:monospace;">${m.tracking_code}</div>
          <div style="font-size:13px;font-weight:600;color:#f8fafc;margin:3px 0;">${m.title}</div>
          <div style="font-size:11px;color:#94a3b8;">${m.category_name} • ${m.zone}</div>
          <div style="font-size:11px;color:#cbd5e1;margin-top:4px;text-transform:capitalize;">${m.complaint_status.replace("_", " ")} • ${m.verification_status.replace("_", " ")}</div>
        </div>`
      );
      mk.on("click", () => onSelectMarker?.(m));
      mk.addTo(group);
    });
  }, [markers, heatPoints, showHeatmap, heatMode, enableClustering, zoom, onSelectMarker]);

  return (
    <div
      ref={containerRef}
      className={`w-full rounded-xl overflow-hidden border border-slate-800 ${heightClass}`}
      aria-label="CivicLens Interactive Dhaka City Intelligence Map"
    />
  );
}

"use client";

import * as React from "react";
import L from "leaflet";
import type { CivicIssue } from "@/types";
import { CATEGORY_LABELS, SEVERITY_META, STATUS_META } from "@/lib/utils";

interface DhakaMapProps {
  issues: CivicIssue[];
  showHeatmap?: boolean;
  heightClass?: string;
  onSelectIssue?: (issue: CivicIssue) => void;
}

export function DhakaMapInner({
  issues,
  showHeatmap = false,
  heightClass = "h-[460px]",
  onSelectIssue,
}: DhakaMapProps) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const mapRef = React.useRef<L.Map | null>(null);
  const layerGroupRef = React.useRef<L.LayerGroup | null>(null);

  React.useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [23.7806, 90.4006],
      zoom: 12,
      zoomControl: true,
      scrollWheelZoom: false,
    });

    L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; CARTO',
      maxZoom: 19,
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  React.useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) return;

    group.clearLayers();

    issues.forEach((issue) => {
      const color = SEVERITY_META[issue.severity].colorHex;
      const statusLabel = STATUS_META[issue.status].label;

      if (showHeatmap) {
        const radius =
          issue.severity === "critical"
            ? 850
            : issue.severity === "high"
              ? 650
              : 450;
        L.circle([issue.coordinates.lat, issue.coordinates.lng], {
          radius,
          color,
          weight: 0,
          fillColor: color,
          fillOpacity: issue.severity === "critical" ? 0.34 : 0.22,
        }).addTo(group);
      }

      const marker = L.circleMarker([issue.coordinates.lat, issue.coordinates.lng], {
        radius: issue.severity === "critical" ? 9 : 7,
        fillColor: color,
        color: "#060b14",
        weight: 2,
        opacity: 1,
        fillOpacity: 0.92,
      });

      marker.bindPopup(
        `<div style="min-width:200px;font-family:inherit;">
          <div style="font-size:11px;color:#2dd4bf;font-family:monospace;margin-bottom:4px;">${issue.trackingCode}</div>
          <div style="font-size:13px;font-weight:600;color:#f8fafc;margin-bottom:4px;line-height:1.35;">${issue.title}</div>
          <div style="font-size:11px;color:#94a3b8;margin-bottom:6px;">${CATEGORY_LABELS[issue.category]} • ${issue.ward}</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;font-size:11px;">
            <span style="background:rgba(20,184,166,0.16);color:#5eead4;padding:2px 8px;border-radius:999px;">${statusLabel}</span>
            <span style="background:rgba(255,255,255,0.08);color:#e2e8f0;padding:2px 8px;border-radius:999px;text-transform:capitalize;">${issue.severity}</span>
          </div>
        </div>`
      );

      marker.on("click", () => {
        onSelectIssue?.(issue);
      });

      marker.addTo(group);
    });
  }, [issues, showHeatmap, onSelectIssue]);

  return (
    <div
      ref={containerRef}
      className={`w-full rounded-xl overflow-hidden border border-slate-800 ${heightClass}`}
      aria-label="Interactive Dhaka civic issue map using OpenStreetMap"
    />
  );
}

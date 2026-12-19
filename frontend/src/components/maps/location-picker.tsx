"use client";

import * as React from "react";
import L from "leaflet";

interface LocationPickerInnerProps {
  latitude: number;
  longitude: number;
  onChange: (lat: number, lng: number) => void;
  heightClass?: string;
}

export function LocationPickerInner({
  latitude,
  longitude,
  onChange,
  heightClass = "h-[360px]",
}: LocationPickerInnerProps) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const mapRef = React.useRef<L.Map | null>(null);
  const markerRef = React.useRef<L.CircleMarker | null>(null);
  const onChangeRef = React.useRef(onChange);

  React.useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  React.useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [latitude, longitude],
      zoom: 13,
      zoomControl: true,
      scrollWheelZoom: true,
    });

    L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; CARTO',
      maxZoom: 19,
    }).addTo(map);

    const marker = L.circleMarker([latitude, longitude], {
      radius: 10,
      fillColor: "#14b8a6",
      color: "#060b14",
      weight: 3,
      opacity: 1,
      fillOpacity: 0.95,
    }).addTo(map);

    map.on("click", (e: L.LeafletMouseEvent) => {
      const lat = Number(e.latlng.lat.toFixed(6));
      const lng = Number(e.latlng.lng.toFixed(6));
      marker.setLatLng([lat, lng]);
      onChangeRef.current(lat, lng);
    });

    mapRef.current = map;
    markerRef.current = marker;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  React.useEffect(() => {
    if (markerRef.current && mapRef.current) {
      markerRef.current.setLatLng([latitude, longitude]);
      mapRef.current.panTo([latitude, longitude], { animate: true });
    }
  }, [latitude, longitude]);

  return (
    <div
      ref={containerRef}
      className={`w-full rounded-xl overflow-hidden border border-slate-700/80 ${heightClass}`}
      aria-label="Interactive OpenStreetMap pin selector"
    />
  );
}

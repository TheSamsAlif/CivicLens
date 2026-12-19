"use client";

import dynamic from "next/dynamic";
import { LoadingState } from "@/components/shared/states";

export const IntelligenceMap = dynamic(
  () =>
    import("@/components/maps/intelligence-map").then(
      (mod) => mod.IntelligenceMapInner
    ),
  {
    ssr: false,
    loading: () => (
      <LoadingState
        label="Loading OpenStreetMap Intelligence Map..."
        className="h-[520px]"
      />
    ),
  }
);

"use client";

import dynamic from "next/dynamic";
import { LoadingState } from "@/components/shared/states";

export const DhakaMap = dynamic(
  () => import("@/components/maps/dhaka-map").then((mod) => mod.DhakaMapInner),
  {
    ssr: false,
    loading: () => (
      <LoadingState
        label="Loading OpenStreetMap view of Dhaka..."
        className="h-[460px]"
      />
    ),
  }
);

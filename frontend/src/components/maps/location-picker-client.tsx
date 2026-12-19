"use client";

import dynamic from "next/dynamic";
import { LoadingState } from "@/components/shared/states";

export const LocationPicker = dynamic(
  () =>
    import("@/components/maps/location-picker").then(
      (mod) => mod.LocationPickerInner
    ),
  {
    ssr: false,
    loading: () => (
      <LoadingState label="Loading Dhaka map picker..." className="h-[360px]" />
    ),
  }
);

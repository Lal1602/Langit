"use client";

import { useEffect } from "react";
import { markZoneHydrated } from "@/lib/hydrated";

/**
 * Zero-DOM hydration commit sentinel placed inside each `<Suspense>` zone boundary.
 * Signals `MotionManager` strictly after React has committed hydration of that zone.
 */
export function ZoneHydrated({ id }: { id: string }) {
  useEffect(() => {
    markZoneHydrated(id);
  }, [id]);

  return null;
}

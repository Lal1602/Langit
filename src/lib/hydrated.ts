"use client";

import { useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

/**
 * React 19 hydration guard via useSyncExternalStore:
 * returns false during SSR and the initial hydration pass, then true on the client.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

/**
 * Checks whether React has hydrated a specific DOM element inside an
 * independent Suspense boundary before page-wide scripts touch its attributes.
 */
export const isHydrated = (el: Element): boolean =>
  Object.keys(el).some((k) => k.startsWith("__reactFiber$"));

/**
 * Deterministic per-zone Suspense commit registry:
 * Each `<Suspense>` zone mounts a tiny `<ZoneHydrated id="..." />` sentinel whose
 * `useEffect` fires strictly AFTER React has finished hydrating and committing
 * every DOM node inside that Suspense boundary — eliminating GSAP/SplitText
 * hydration mismatch races across selective hydration boundaries.
 */
const hydratedZones = new Set<string>();
const zoneListeners = new Set<(zoneId: string) => void>();

export function markZoneHydrated(zoneId: string) {
  if (hydratedZones.has(zoneId)) return;
  hydratedZones.add(zoneId);
  zoneListeners.forEach((cb) => cb(zoneId));
}

export function onZoneHydrated(cb: (zoneId: string) => void): () => void {
  hydratedZones.forEach((id) => cb(id));
  zoneListeners.add(cb);
  return () => {
    zoneListeners.delete(cb);
  };
}

"use client";

import { useSyncExternalStore } from "react";
import { atmosphereAt } from "./isa";
import { clamp } from "./math";

export const BALLOON_STORAGE_KEY = "langit:balloon";
export const ASCENT_RATE_MS = 5; // WMO standard radiosonde ascent rate (~5 m/s)

export interface BalloonProfile {
  /** Visitor name written on the cloth radiosonde tag (empty string if unsigned). */
  name: string;
  signed: boolean;
  /** Deterministic burst altitude in metres within real WMO/NOAA range (29,400–34,800 m). */
  burstMetres: number;
  /** Peak diameter expansion ratio at burst (Boyle's law + ISA temperature ratio). */
  peakDiameterRatio: number;
  /** Mission elapsed time in seconds to reach burst altitude at 5 m/s. */
  burstSeconds: number;
}

export interface BalloonAtAltitude {
  diameterRatio: number;
  /** Controlled visual scale [1.0 .. 4.2] for UI rendering without obstructing text. */
  visualScale: number;
  /** Normalized approach toward burst [0 .. 1]. */
  burstProgress: number;
  burst: boolean;
}

/** Deterministic FNV-1a 32-bit hash for reproducible per-name burst altitudes. */
function fnv1a32(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** Computes realistic burst altitude (29.4–34.8 km) from a tag name. */
export function burstAltitudeForName(rawName: string): number {
  const key = rawName.trim().toLowerCase() || "langit";
  const hash = fnv1a32(key);
  // Span 5,400 m across [29,400 m .. 34,800 m], rounded to nearest 100 m.
  const offset = Math.round(((hash % 5401) / 100)) * 100;
  return 29400 + offset;
}

/** Ideal-gas / Boyle's law diameter ratio at a given altitude against sea level. */
export function diameterRatioAt(altitudeMetres: number): number {
  const surface = atmosphereAt(0);
  const aloft = atmosphereAt(clamp(altitudeMetres, 0, 45000));
  const volumeRatio = (surface.pressureHpa / Math.max(0.05, aloft.pressureHpa)) * (aloft.tempK / surface.tempK);
  return Math.cbrt(Math.max(1, volumeRatio));
}

export function buildBalloonProfile(rawName: string): BalloonProfile {
  const clean = rawName.trim().slice(0, 28);
  const signed = clean.length > 0;
  const burstMetres = burstAltitudeForName(signed ? clean : "langit");
  const peakDiameterRatio = diameterRatioAt(burstMetres);
  const burstSeconds = Math.round(burstMetres / ASCENT_RATE_MS);

  return {
    name: clean,
    signed,
    burstMetres,
    peakDiameterRatio,
    burstSeconds,
  };
}

export function balloonAtAltitude(altitudeMetres: number, profile: BalloonProfile): BalloonAtAltitude {
  const burst = altitudeMetres >= profile.burstMetres;
  const effectiveAlt = burst ? profile.burstMetres : Math.max(0, altitudeMetres);
  const diameterRatio = diameterRatioAt(effectiveAlt);
  const burstProgress = clamp(effectiveAlt / Math.max(1, profile.burstMetres));
  const visualScale = clamp(diameterRatio, 1, 4.2);

  return {
    diameterRatio,
    visualScale,
    burstProgress,
    burst,
  };
}

export function formatMissionClock(totalSeconds: number): string {
  const sec = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `T+${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

const SERVER_BALLOON: BalloonProfile = buildBalloonProfile("");
const listeners = new Set<() => void>();

let initialized = false;
let currentProfile: BalloonProfile = SERVER_BALLOON;

function initBalloonStore() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;
  try {
    // Shared flight link (?balloon=Name) overrides in-memory profile without clobbering saved tag.
    const sharedName = new URLSearchParams(window.location.search).get("balloon");
    if (sharedName && sharedName.trim().length > 0) {
      currentProfile = buildBalloonProfile(sharedName);
      return;
    }
    const saved = window.localStorage.getItem(BALLOON_STORAGE_KEY);
    if (saved) {
      currentProfile = buildBalloonProfile(saved);
    }
  } catch {
    // Private browsing or blocked storage — keep default unsigned profile.
  }
}

function emit() {
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  initBalloonStore();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getBalloon(): BalloonProfile {
  if (typeof window === "undefined") return SERVER_BALLOON;
  return currentProfile;
}

export function useBalloon(): BalloonProfile {
  return useSyncExternalStore(subscribe, getBalloon, () => SERVER_BALLOON);
}

export function signBalloon(rawName: string) {
  initBalloonStore();
  const next = buildBalloonProfile(rawName);
  currentProfile = next;
  if (typeof window !== "undefined") {
    try {
      if (next.signed) window.localStorage.setItem(BALLOON_STORAGE_KEY, next.name);
      else window.localStorage.removeItem(BALLOON_STORAGE_KEY);
    } catch {
      // Non-fatal storage restriction
    }
  }
  emit();
}

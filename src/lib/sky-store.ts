"use client";

import { gsap } from "gsap";
import { useSyncExternalStore } from "react";
import { env } from "./env";
import { clamp } from "./math";
import {
  buildSolarState,
  domeProgressToElevation,
  solarPosition,
  type SkyPalette,
  type SolarState,
} from "./solar";
import {
  DEFAULT_STATION,
  EDITORIAL_STATIONS,
  fetchStationWeather,
  inferStationFromTimezone,
  isaFallbackWeather,
  type StationMeta,
  type StationWeather,
} from "./weather-live";
import type { LiveEnvelope } from "./live-fetch";

export interface SkyStoreSnapshot {
  station: StationMeta;
  weather: LiveEnvelope<StationWeather>;
  weatherLoading: boolean;
  solar: SolarState;
  /** Local clock formatted HH:MM for the active station (real or frozen ?t=). */
  clockLabel: string;
  /** True when user has manually dragged/scrubbed the sun away from live/?t= time. */
  manualOverride: boolean;
  /** True when ?t=<ISO> froze the clock for deterministic visual QA. */
  frozenQaClock: boolean;
  /** Current UTC ms used for solar astronomy. */
  utcMs: number;
}

interface ParsedWallClock {
  kind: "wall" | "epoch";
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  epochMs: number;
}

const listeners = new Set<() => void>();

let initialized = false;
let station: StationMeta = DEFAULT_STATION;
let weatherEnvelope: LiveEnvelope<StationWeather> = {
  data: isaFallbackWeather(DEFAULT_STATION),
  mode: "fallback",
  fetchedAt: 0,
  sourceLabel: "Model · ISA Standard",
};
let weatherLoading = false;
let activeController: AbortController | null = null;
let qaTime: ParsedWallClock | null = null;
let manualSolar: { elevationDeg: number; azimuthDeg: number; side: "east" | "west" } | null = null;
let solarTween: gsap.core.Tween | null = null;
let clockTimer: ReturnType<typeof setInterval> | null = null;
let flushQueued = false;

/** Parse ?t= either as an explicit UTC/offset instant or as wall-clock time at the active station. */
function parseQaTimeParam(raw: string | null): ParsedWallClock | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Wall-clock ISO without offset (e.g. "2026-12-12T17:45"): evaluate in the active station's local time.
  const wallMatch = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(trimmed);
  if (wallMatch) {
    return {
      kind: "wall",
      year: Number(wallMatch[1]),
      month: Number(wallMatch[2]),
      day: Number(wallMatch[3]),
      hour: Number(wallMatch[4]),
      minute: Number(wallMatch[5]),
      epochMs: 0,
    };
  }

  const parsed = Date.parse(trimmed);
  if (!Number.isFinite(parsed)) return null;
  const d = new Date(parsed);
  return {
    kind: "epoch",
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
    epochMs: parsed,
  };
}

function resolveStationClock(st: StationMeta): { utcMs: number; clockLabel: string } {
  if (qaTime) {
    if (qaTime.kind === "wall") {
      const utcMs =
        Date.UTC(qaTime.year, qaTime.month - 1, qaTime.day, qaTime.hour, qaTime.minute, 0) -
        st.utcOffsetMin * 60000;
      const clockLabel = `${String(qaTime.hour).padStart(2, "0")}:${String(qaTime.minute).padStart(2, "0")}`;
      return { utcMs, clockLabel };
    }
    const localMs = qaTime.epochMs + st.utcOffsetMin * 60000;
    const ld = new Date(localMs);
    const clockLabel = `${String(ld.getUTCHours()).padStart(2, "0")}:${String(ld.getUTCMinutes()).padStart(2, "0")}`;
    return { utcMs: qaTime.epochMs, clockLabel };
  }

  const nowMs = Date.now();
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: st.timezone,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(nowMs);
    const hh = parts.find((p) => p.type === "hour")?.value ?? "12";
    const mm = parts.find((p) => p.type === "minute")?.value ?? "00";
    return { utcMs: nowMs, clockLabel: `${hh === "24" ? "00" : hh}:${mm}` };
  } catch {
    const d = new Date(nowMs + st.utcOffsetMin * 60000);
    return {
      utcMs: nowMs,
      clockLabel: `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`,
    };
  }
}

function applySkyPaletteToRoot(palette: SkyPalette) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.style.setProperty("--fallback-zenith", palette.zenith);
  root.style.setProperty("--fallback-mid", palette.mid);
  root.style.setProperty("--fallback-horizon", palette.horizon);
  root.style.setProperty("--sky-upper-ink", palette.upperInk);
  root.style.setProperty("--sky-lower-ink", palette.lowerInk);
  if (root.dataset.daypart !== palette.daypart) {
    root.dataset.daypart = palette.daypart;
  }
}

function buildSnapshot(): SkyStoreSnapshot {
  const { utcMs, clockLabel } = resolveStationClock(station);
  const astro = solarPosition(utcMs, station.lat, station.lon);
  const cloudPct = weatherEnvelope.data.cloudPct;

  const solar = manualSolar
    ? buildSolarState(
        manualSolar.elevationDeg,
        manualSolar.azimuthDeg,
        manualSolar.side,
        cloudPct,
        astro.sunriseUtcMin,
        astro.sunsetUtcMin,
      )
    : buildSolarState(
        astro.elevationDeg,
        astro.azimuthDeg,
        astro.side,
        cloudPct,
        astro.sunriseUtcMin,
        astro.sunsetUtcMin,
      );

  return {
    station,
    weather: weatherEnvelope,
    weatherLoading,
    solar,
    clockLabel,
    manualOverride: manualSolar !== null,
    frozenQaClock: qaTime !== null,
    utcMs,
  };
}

// Deterministic SSR/hydration snapshot (fixed reference midday Jakarta ISA).
const SERVER_SNAPSHOT: SkyStoreSnapshot = {
  station: DEFAULT_STATION,
  weather: {
    data: {
      temperatureC: 15.0,
      pressureHpa: 1013.25,
      windKmh: 12.0,
      windDeg: 112,
      windCardinal: "ESE",
      cloudPct: 30,
      sunriseIso: null,
      sunsetIso: null,
      nextSunriseIso: null,
      nextSunsetIso: null,
    },
    mode: "fallback",
    fetchedAt: 0,
    sourceLabel: "Model · ISA Standard",
  },
  weatherLoading: false,
  solar: buildSolarState(42, 255, "west", 30, 1352, 662),
  clockLabel: "15:00",
  manualOverride: false,
  frozenQaClock: false,
  utcMs: Date.UTC(2026, 11, 12, 8, 0, 0),
};

let currentSnapshot: SkyStoreSnapshot = SERVER_SNAPSHOT;

function emitImmediate() {
  currentSnapshot = buildSnapshot();
  applySkyPaletteToRoot(currentSnapshot.solar.palette);
  listeners.forEach((l) => l());
}

/** Coalesces rapid pointer drag updates onto the single shared gsap.ticker (zero extra rAF). */
function scheduleEmit() {
  if (flushQueued) return;
  flushQueued = true;
  const flush = () => {
    flushQueued = false;
    emitImmediate();
  };
  gsap.ticker.add(flush, true);
}

function loadWeatherForStation(st: StationMeta) {
  activeController?.abort();
  const controller = new AbortController();
  activeController = controller;

  // Immediately present elevation-honest ISA baseline before network returns (zero blocking spinner).
  weatherEnvelope = {
    data: isaFallbackWeather(st),
    mode: "fallback",
    fetchedAt: Date.now(),
    sourceLabel:
      st.elevM > 50 ? `Model · ISA (${st.elevM.toLocaleString("en-US")} m)` : "Model · ISA Standard",
  };
  weatherLoading = true;
  emitImmediate();

  void fetchStationWeather(st, controller.signal).then((envResult) => {
    if (controller.signal.aborted) return;
    weatherEnvelope = envResult;
    weatherLoading = false;
    emitImmediate();
  });
}

export function initSkyStore() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;

  const params = new URLSearchParams(window.location.search);
  qaTime = parseQaTimeParam(params.get("t"));
  const sharedStationId = params.get("station")?.trim().toLowerCase();
  const sharedStation = sharedStationId
    ? EDITORIAL_STATIONS.find((s) => s.id === sharedStationId)
    : undefined;
  station = sharedStation ?? inferStationFromTimezone();

  loadWeatherForStation(station);
}

/** Pure snapshot getter for useSyncExternalStore (never triggers side effects during render). */
export function getSkyState(): SkyStoreSnapshot {
  if (typeof window === "undefined") return SERVER_SNAPSHOT;
  return currentSnapshot;
}

function subscribe(listener: () => void) {
  initSkyStore();
  listeners.add(listener);
  if (!clockTimer && !qaTime) {
    clockTimer = setInterval(() => {
      if (!manualSolar) emitImmediate();
    }, 30000);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && clockTimer) {
      clearInterval(clockTimer);
      clockTimer = null;
    }
  };
}

/** React 19 hydration-safe hook into the shared solar + live weather store. */
export function useSkyStore(): SkyStoreSnapshot {
  return useSyncExternalStore(subscribe, getSkyState, () => SERVER_SNAPSHOT);
}

/** Select one of the 6 editorial stations (or a custom click-only GPS station). */
export function selectStation(next: StationMeta | string) {
  initSkyStore();
  const target =
    typeof next === "string"
      ? EDITORIAL_STATIONS.find((s) => s.id === next) ?? DEFAULT_STATION
      : next;
  if (target.id === station.id) return;
  station = target;
  loadWeatherForStation(station);
}

function stopSolarTween() {
  if (solarTween) {
    solarTween.kill();
    solarTween = null;
  }
}

function elevationToDomeProgress(elevationDeg: number, side: "east" | "west"): number {
  const el = clamp(elevationDeg, -18, 90);
  const half = (el + 18) / 108;
  return side === "east" ? half * 0.5 : 1 - half * 0.5;
}

/** Scrub the sun along the 01 · Sekarang semicircular dome [0 = -18° E .. 0.5 = 90° .. 1 = -18° W]. */
export function setSolarByDomeProgress(progress: number) {
  initSkyStore();
  stopSolarTween();
  manualSolar = domeProgressToElevation(progress);
  scheduleEmit();
}

/** Set solar elevation directly (-18°..+90°), preserving east/west side (defaults west). */
export function setSolarByElevation(elevationDeg: number, sideOverride?: "east" | "west") {
  initSkyStore();
  stopSolarTween();
  const side = sideOverride ?? manualSolar?.side ?? currentSnapshot.solar.side ?? "west";
  const el = clamp(elevationDeg, -18, 90);
  const domeProgress = elevationToDomeProgress(el, side);
  manualSolar = {
    elevationDeg: el,
    side,
    azimuthDeg: 75 + domeProgress * 210,
  };
  scheduleEmit();
}

/**
 * Smoothly glides the sun across the dome over `duration` seconds (default 1.4s)
 * so 3D volumetric cloud lighting and shadows morph cinematically between hours.
 */
export function animateSolarTo(
  elevationDeg: number,
  sideOverride?: "east" | "west",
  duration = 1.4,
) {
  initSkyStore();
  if (env.reduced || duration <= 0) {
    setSolarByElevation(elevationDeg, sideOverride);
    return;
  }
  stopSolarTween();
  const side = sideOverride ?? manualSolar?.side ?? currentSnapshot.solar.side ?? "west";
  const targetProgress = elevationToDomeProgress(elevationDeg, side);
  const proxy = { p: currentSnapshot.solar.domeProgress };

  solarTween = gsap.to(proxy, {
    p: targetProgress,
    duration,
    ease: "power2.inOut",
    onUpdate: () => {
      manualSolar = domeProgressToElevation(proxy.p);
      scheduleEmit();
    },
    onComplete: () => {
      solarTween = null;
      manualSolar = domeProgressToElevation(targetProgress);
      emitImmediate();
    },
  });
}

/** Reset manual solar override back to live local clock (or frozen ?t= QA clock) with 1.4s light morph. */
export function resetSolarToNow() {
  initSkyStore();
  if (manualSolar === null && !solarTween) return;
  stopSolarTween();

  if (env.reduced) {
    manualSolar = null;
    emitImmediate();
    return;
  }

  const { utcMs } = resolveStationClock(station);
  const astro = solarPosition(utcMs, station.lat, station.lon);
  const targetProgress = elevationToDomeProgress(astro.elevationDeg, astro.side);
  const proxy = { p: currentSnapshot.solar.domeProgress };

  solarTween = gsap.to(proxy, {
    p: targetProgress,
    duration: 1.4,
    ease: "power2.inOut",
    onUpdate: () => {
      manualSolar = domeProgressToElevation(proxy.p);
      scheduleEmit();
    },
    onComplete: () => {
      solarTween = null;
      manualSolar = null;
      emitImmediate();
    },
  });
}

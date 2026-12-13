"use client";

import { clamp, lerp, lerpLog } from "./math";

export type SurfaceKind = "light" | "sky" | "dark";

export type AtmosphereKind =
  | "sky"
  | "rag"
  | "release"
  | "troposphere"
  | "stratosphere"
  | "mesosphere"
  | "thermosphere"
  | "return";

export type AxisScale = "linear" | "log";

interface AxisStop {
  el: HTMLElement;
  id: string;
  start: number;
  end: number;
  from: number;
  to: number;
  scale: AxisScale;
  zone: string;
  en: string;
  surface: SurfaceKind;
  atmosphere: AtmosphereKind;
}

const VALID_SURFACES = new Set<SurfaceKind>(["light", "sky", "dark"]);
const VALID_ATMOSPHERES = new Set<AtmosphereKind>([
  "sky",
  "rag",
  "release",
  "troposphere",
  "stratosphere",
  "mesosphere",
  "thermosphere",
  "return",
]);

function parseSurface(raw: string | undefined): SurfaceKind {
  return raw && VALID_SURFACES.has(raw as SurfaceKind) ? (raw as SurfaceKind) : "light";
}

function parseAtmosphere(raw: string | undefined): AtmosphereKind {
  return raw && VALID_ATMOSPHERES.has(raw as AtmosphereKind)
    ? (raw as AtmosphereKind)
    : "rag";
}

let stops: AxisStop[] = [];

/**
 * Mutable vertical axis state (0 m -> 100,000 m), updated once per tick by
 * Experience and read by chrome, WebGL shaders, and canvases without React renders.
 */
export const axis = {
  altitudeMetres: 0,
  zoneId: "now",
  zone: "Sekarang",
  en: "Now",
  index: 0,
  /** Normalized progress within the active zone [0, 1]. */
  zoneProgress: 0,
  surface: "sky" as SurfaceKind,
  atmosphere: "sky" as AtmosphereKind,
};

/**
 * Measures every `[data-axis-from]` section in document coordinates, unwrapping
 * GSAP `.pin-spacer` wrappers so pinned zones retain their true scroll span.
 */
export function measureAxis() {
  const els = document.querySelectorAll<HTMLElement>("[data-axis-from]");
  stops = Array.from(els).map((el) => {
    const box = el.parentElement?.classList.contains("pin-spacer") ? el.parentElement : el;
    const rect = box.getBoundingClientRect();
    const start = rect.top + window.scrollY;
    const from = Number(el.dataset.axisFrom);
    const to = Number(el.dataset.axisTo);
    const scale: AxisScale = el.dataset.axisScale === "log" ? "log" : "linear";

    return {
      el,
      id: el.id,
      start,
      end: start + rect.height,
      from: Number.isFinite(from) ? from : 0,
      to: Number.isFinite(to) ? to : Number.isFinite(from) ? from : 0,
      scale,
      zone: el.dataset.zone ?? "",
      en: el.dataset.zoneEn ?? "",
      surface: parseSurface(el.dataset.surface),
      atmosphere: parseAtmosphere(el.dataset.atmosphere),
    };
  });
}

/** Maps viewport midpoint (`scrollY + innerHeight * 0.5`) to physical altitude. */
export function updateAxis(scrollY: number) {
  if (!stops.length) return axis;
  const halfView = window.innerHeight * 0.5;
  const probe = scrollY + halfView;
  let i = stops.findIndex((s) => probe < s.end);
  if (i === -1) i = stops.length - 1;
  const s = stops[i];
  const isLast = i === stops.length - 1;
  // The viewport midpoint can never pass `docHeight - halfView`, so clamp the
  // final stop's interpolation span to that reachable ceiling (minus 1px for
  // subpixel height vs integer scrollY) so max scroll lands cleanly on `s.to`.
  const spanEnd = isLast ? Math.max(s.start + 1, s.end - halfView - 1) : s.end;
  const t = clamp((probe - s.start) / Math.max(1, spanEnd - s.start));

  axis.altitudeMetres = s.scale === "log" ? lerpLog(s.from, s.to, t) : lerp(s.from, s.to, t);
  axis.zoneId = s.id;
  axis.zone = s.zone;
  axis.en = s.en;
  axis.index = i;
  axis.zoneProgress = t;
  axis.surface = s.surface;
  axis.atmosphere = s.atmosphere;
  return axis;
}

/** Each zone's id, document start, starting altitude, and label in page order. */
export const zoneStops = () =>
  stops.map((s) => ({
    id: s.id,
    start: s.start,
    end: s.end,
    from: s.from,
    to: s.to,
    zone: s.zone,
    en: s.en,
    surface: s.surface,
    atmosphere: s.atmosphere,
  }));

/** Index of the zone section under a viewport-relative y offset. */
export function stopIndexAt(scrollY: number, offset: number): number {
  if (!stops.length) return 0;
  const y = scrollY + offset;
  const i = stops.findIndex((st) => y < st.end);
  return i === -1 ? stops.length - 1 : i;
}

/**
 * 3-state WCAG AA contrast surface (`"light" | "sky" | "dark"`) beneath the
 * top chrome bar (default offset 56 px).
 */
export function surfaceAt(scrollY: number, offset = 56): SurfaceKind {
  return stops[stopIndexAt(scrollY, offset)]?.surface ?? "sky";
}

/** Specific atmospheric band beneath a viewport-relative y offset. */
export function atmosphereAt(scrollY: number, offset = 56): AtmosphereKind {
  return stops[stopIndexAt(scrollY, offset)]?.atmosphere ?? "sky";
}

/** Official WMO/ICAO atmospheric layer label for an altitude in metres. */
export function atmosphericLayerAt(metres: number): string {
  if (metres < 2000) return "Boundary Layer";
  if (metres < 11000) return "Troposphere";
  if (metres < 20000) return "Tropopause";
  if (metres < 47000) return "Stratosphere";
  if (metres < 51000) return "Stratopause";
  if (metres < 85000) return "Mesosphere";
  if (metres < 99500) return "Thermosphere";
  return "Kármán Line";
}

/** Crisp tabular-friendly altitude formatter (m below 1 km, km from 1 km up). */
export function formatAltitude(metres: number): string {
  const safe = Math.max(0, metres);
  if (safe < 1000) return `${Math.round(safe)} m`;
  if (safe < 10000) return `${(safe / 1000).toFixed(2)} km`;
  return `${(safe / 1000).toFixed(1)} km`;
}

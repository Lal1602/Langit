"use client";

import { atmosphereAt } from "./isa";
import { fetchLiveWithFallback, type LiveEnvelope } from "./live-fetch";

export interface StationMeta {
  readonly id: string;
  readonly name: string;
  readonly region: string;
  readonly lat: number;
  readonly lon: number;
  readonly elevM: number;
  readonly timezone: string;
  /** Standard UTC offset in minutes used for deterministic ?t= wall-clock mapping. */
  readonly utcOffsetMin: number;
}

export interface StationWeather {
  temperatureC: number;
  pressureHpa: number;
  windKmh: number;
  windDeg: number;
  windCardinal: string;
  cloudPct: number;
  /** ISO local date-time strings from Open-Meteo `daily.sunrise` / `daily.sunset`, if available. */
  sunriseIso: string | null;
  sunsetIso: string | null;
  nextSunriseIso: string | null;
  nextSunsetIso: string | null;
}

const COMPASS_16 = [
  "N",
  "NNE",
  "NE",
  "ENE",
  "E",
  "ESE",
  "SE",
  "SSE",
  "S",
  "SSW",
  "SW",
  "WSW",
  "W",
  "WNW",
  "NW",
  "NNW",
] as const;

export function degreesToCardinal(deg: number): string {
  const norm = ((deg % 360) + 360) % 360;
  return COMPASS_16[Math.round(norm / 22.5) % 16];
}

/** Six editorial world stations surfaced in 03 · Padang (sea level to Altiplano). */
export const EDITORIAL_STATIONS: readonly StationMeta[] = [
  {
    id: "jakarta",
    name: "Jakarta",
    region: "Indonesia",
    lat: -6.21,
    lon: 106.85,
    elevM: 8,
    timezone: "Asia/Jakarta",
    utcOffsetMin: 420,
  },
  {
    id: "tokyo",
    name: "Tokyo",
    region: "Japan",
    lat: 35.68,
    lon: 139.69,
    elevM: 40,
    timezone: "Asia/Tokyo",
    utcOffsetMin: 540,
  },
  {
    id: "reykjavik",
    name: "Reykjavik",
    region: "Iceland",
    lat: 64.15,
    lon: -21.94,
    elevM: 14,
    timezone: "Atlantic/Reykjavik",
    utcOffsetMin: 0,
  },
  {
    id: "lapaz",
    name: "La Paz",
    region: "Bolivia",
    lat: -16.5,
    lon: -68.15,
    elevM: 3640,
    timezone: "America/La_Paz",
    utcOffsetMin: -240,
  },
  {
    id: "atacama",
    name: "Atacama",
    region: "Chile",
    lat: -22.91,
    lon: -68.2,
    elevM: 2408,
    timezone: "America/Santiago",
    utcOffsetMin: -180,
  },
  {
    id: "london",
    name: "London",
    region: "United Kingdom",
    lat: 51.51,
    lon: -0.13,
    elevM: 11,
    timezone: "Europe/London",
    utcOffsetMin: 0,
  },
] as const;

export const DEFAULT_STATION: StationMeta = EDITORIAL_STATIONS[0];

/** Non-invasive ~42 major IANA timezone coordinate lookup (no GPS prompt on load). */
const TIMEZONE_MAP: Record<string, StationMeta> = {
  "Asia/Jakarta": EDITORIAL_STATIONS[0],
  "Asia/Pontianak": EDITORIAL_STATIONS[0],
  "Asia/Makassar": { id: "makassar", name: "Makassar", region: "Indonesia", lat: -5.14, lon: 119.43, elevM: 14, timezone: "Asia/Makassar", utcOffsetMin: 480 },
  "Asia/Jayapura": { id: "jayapura", name: "Jayapura", region: "Indonesia", lat: -2.53, lon: 140.72, elevM: 48, timezone: "Asia/Jayapura", utcOffsetMin: 540 },
  "Asia/Singapore": { id: "singapore", name: "Singapore", region: "Singapore", lat: 1.35, lon: 103.82, elevM: 15, timezone: "Asia/Singapore", utcOffsetMin: 480 },
  "Asia/Kuala_Lumpur": { id: "kuala-lumpur", name: "Kuala Lumpur", region: "Malaysia", lat: 3.14, lon: 101.69, elevM: 56, timezone: "Asia/Kuala_Lumpur", utcOffsetMin: 480 },
  "Asia/Bangkok": { id: "bangkok", name: "Bangkok", region: "Thailand", lat: 13.76, lon: 100.5, elevM: 2, timezone: "Asia/Bangkok", utcOffsetMin: 420 },
  "Asia/Ho_Chi_Minh": { id: "hcmc", name: "Ho Chi Minh City", region: "Vietnam", lat: 10.82, lon: 106.63, elevM: 19, timezone: "Asia/Ho_Chi_Minh", utcOffsetMin: 420 },
  "Asia/Manila": { id: "manila", name: "Manila", region: "Philippines", lat: 14.6, lon: 120.98, elevM: 16, timezone: "Asia/Manila", utcOffsetMin: 480 },
  "Asia/Tokyo": EDITORIAL_STATIONS[1],
  "Asia/Seoul": { id: "seoul", name: "Seoul", region: "South Korea", lat: 37.57, lon: 126.98, elevM: 38, timezone: "Asia/Seoul", utcOffsetMin: 540 },
  "Asia/Shanghai": { id: "shanghai", name: "Shanghai", region: "China", lat: 31.23, lon: 121.47, elevM: 4, timezone: "Asia/Shanghai", utcOffsetMin: 480 },
  "Asia/Hong_Kong": { id: "hongkong", name: "Hong Kong", region: "China", lat: 22.32, lon: 114.17, elevM: 32, timezone: "Asia/Hong_Kong", utcOffsetMin: 480 },
  "Asia/Taipei": { id: "taipei", name: "Taipei", region: "Taiwan", lat: 25.03, lon: 121.57, elevM: 10, timezone: "Asia/Taipei", utcOffsetMin: 480 },
  "Asia/Kolkata": { id: "mumbai", name: "Mumbai", region: "India", lat: 19.08, lon: 72.88, elevM: 14, timezone: "Asia/Kolkata", utcOffsetMin: 330 },
  "Asia/Dubai": { id: "dubai", name: "Dubai", region: "UAE", lat: 25.2, lon: 55.27, elevM: 5, timezone: "Asia/Dubai", utcOffsetMin: 240 },
  "Asia/Riyadh": { id: "riyadh", name: "Riyadh", region: "Saudi Arabia", lat: 24.71, lon: 46.68, elevM: 612, timezone: "Asia/Riyadh", utcOffsetMin: 180 },
  "Australia/Sydney": { id: "sydney", name: "Sydney", region: "Australia", lat: -33.87, lon: 151.21, elevM: 19, timezone: "Australia/Sydney", utcOffsetMin: 660 },
  "Australia/Melbourne": { id: "melbourne", name: "Melbourne", region: "Australia", lat: -37.81, lon: 144.96, elevM: 31, timezone: "Australia/Melbourne", utcOffsetMin: 660 },
  "Australia/Perth": { id: "perth", name: "Perth", region: "Australia", lat: -31.95, lon: 115.86, elevM: 15, timezone: "Australia/Perth", utcOffsetMin: 480 },
  "Pacific/Auckland": { id: "auckland", name: "Auckland", region: "New Zealand", lat: -36.85, lon: 174.76, elevM: 26, timezone: "Pacific/Auckland", utcOffsetMin: 780 },
  "Atlantic/Reykjavik": EDITORIAL_STATIONS[2],
  "Europe/London": EDITORIAL_STATIONS[5],
  "Europe/Dublin": { id: "dublin", name: "Dublin", region: "Ireland", lat: 53.35, lon: -6.26, elevM: 20, timezone: "Europe/Dublin", utcOffsetMin: 0 },
  "Europe/Paris": { id: "paris", name: "Paris", region: "France", lat: 48.86, lon: 2.35, elevM: 35, timezone: "Europe/Paris", utcOffsetMin: 60 },
  "Europe/Berlin": { id: "berlin", name: "Berlin", region: "Germany", lat: 52.52, lon: 13.4, elevM: 34, timezone: "Europe/Berlin", utcOffsetMin: 60 },
  "Europe/Amsterdam": { id: "amsterdam", name: "Amsterdam", region: "Netherlands", lat: 52.37, lon: 4.9, elevM: 2, timezone: "Europe/Amsterdam", utcOffsetMin: 60 },
  "Europe/Madrid": { id: "madrid", name: "Madrid", region: "Spain", lat: 40.42, lon: -3.7, elevM: 667, timezone: "Europe/Madrid", utcOffsetMin: 60 },
  "Europe/Rome": { id: "rome", name: "Rome", region: "Italy", lat: 41.9, lon: 12.5, elevM: 21, timezone: "Europe/Rome", utcOffsetMin: 60 },
  "Europe/Zurich": { id: "zurich", name: "Zurich", region: "Switzerland", lat: 47.37, lon: 8.54, elevM: 408, timezone: "Europe/Zurich", utcOffsetMin: 60 },
  "Europe/Stockholm": { id: "stockholm", name: "Stockholm", region: "Sweden", lat: 59.33, lon: 18.07, elevM: 28, timezone: "Europe/Stockholm", utcOffsetMin: 60 },
  "Europe/Oslo": { id: "oslo", name: "Oslo", region: "Norway", lat: 59.91, lon: 10.75, elevM: 23, timezone: "Europe/Oslo", utcOffsetMin: 60 },
  "Europe/Athens": { id: "athens", name: "Athens", region: "Greece", lat: 37.98, lon: 23.73, elevM: 70, timezone: "Europe/Athens", utcOffsetMin: 120 },
  "Europe/Istanbul": { id: "istanbul", name: "Istanbul", region: "Turkey", lat: 41.01, lon: 28.98, elevM: 40, timezone: "Europe/Istanbul", utcOffsetMin: 180 },
  "America/New_York": { id: "newyork", name: "New York", region: "United States", lat: 40.71, lon: -74.01, elevM: 10, timezone: "America/New_York", utcOffsetMin: -300 },
  "America/Chicago": { id: "chicago", name: "Chicago", region: "United States", lat: 41.88, lon: -87.63, elevM: 181, timezone: "America/Chicago", utcOffsetMin: -360 },
  "America/Denver": { id: "denver", name: "Denver", region: "United States", lat: 39.74, lon: -104.99, elevM: 1609, timezone: "America/Denver", utcOffsetMin: -420 },
  "America/Los_Angeles": { id: "losangeles", name: "Los Angeles", region: "United States", lat: 34.05, lon: -118.24, elevM: 89, timezone: "America/Los_Angeles", utcOffsetMin: -480 },
  "America/Toronto": { id: "toronto", name: "Toronto", region: "Canada", lat: 43.65, lon: -79.38, elevM: 76, timezone: "America/Toronto", utcOffsetMin: -300 },
  "America/Mexico_City": { id: "mexicocity", name: "Mexico City", region: "Mexico", lat: 19.43, lon: -99.13, elevM: 2240, timezone: "America/Mexico_City", utcOffsetMin: -360 },
  "America/La_Paz": EDITORIAL_STATIONS[3],
  "America/Santiago": EDITORIAL_STATIONS[4],
  "America/Sao_Paulo": { id: "saopaulo", name: "São Paulo", region: "Brazil", lat: -23.55, lon: -46.63, elevM: 760, timezone: "America/Sao_Paulo", utcOffsetMin: -180 },
  "America/Argentina/Buenos_Aires": { id: "buenosaires", name: "Buenos Aires", region: "Argentina", lat: -34.6, lon: -58.38, elevM: 25, timezone: "America/Argentina/Buenos_Aires", utcOffsetMin: -180 },
  "Africa/Cairo": { id: "cairo", name: "Cairo", region: "Egypt", lat: 30.04, lon: 31.24, elevM: 23, timezone: "Africa/Cairo", utcOffsetMin: 120 },
  "Africa/Johannesburg": { id: "johannesburg", name: "Johannesburg", region: "South Africa", lat: -26.2, lon: 28.05, elevM: 1753, timezone: "Africa/Johannesburg", utcOffsetMin: 120 },
  "Africa/Nairobi": { id: "nairobi", name: "Nairobi", region: "Kenya", lat: -1.29, lon: 36.82, elevM: 1795, timezone: "Africa/Nairobi", utcOffsetMin: 180 },
};

/** Infers an initial station purely from browser IANA timezone; falls back to Jakarta. */
export function inferStationFromTimezone(): StationMeta {
  if (typeof Intl === "undefined") return DEFAULT_STATION;
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz && TIMEZONE_MAP[tz]) return TIMEZONE_MAP[tz];
  } catch {
    // Non-fatal fallback
  }
  return DEFAULT_STATION;
}

/**
 * Deterministic elevation-aware ISA fallback weather.
 * Sea level (0 m) yields exact ICAO ISA (15.0 °C, 1013.25 hPa); high-altitude
 * stations like La Paz (+3,640 m) yield physically honest ~646 hPa & −8.7 °C.
 */
export function isaFallbackWeather(station: StationMeta): StationWeather {
  const isa = atmosphereAt(station.elevM);
  return {
    temperatureC: isa.tempC,
    pressureHpa: isa.pressureHpa,
    windKmh: 12.0,
    windDeg: 112,
    windCardinal: degreesToCardinal(112),
    cloudPct: 30,
    sunriseIso: null,
    sunsetIso: null,
    nextSunriseIso: null,
    nextSunsetIso: null,
  };
}

function parseOpenMeteoResponse(raw: unknown): StationWeather | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as { current?: unknown; daily?: unknown };
  if (!obj.current || typeof obj.current !== "object") return null;
  const c = obj.current as Record<string, unknown>;

  const temperatureC = c.temperature_2m;
  const pressureHpa = c.surface_pressure;
  const windKmh = c.wind_speed_10m;
  const windDeg = c.wind_direction_10m;
  const cloudPct = c.cloud_cover;

  if (
    typeof temperatureC !== "number" ||
    typeof pressureHpa !== "number" ||
    typeof windKmh !== "number" ||
    typeof windDeg !== "number" ||
    typeof cloudPct !== "number"
  ) {
    return null;
  }

  let sunriseIso: string | null = null;
  let sunsetIso: string | null = null;
  let nextSunriseIso: string | null = null;
  let nextSunsetIso: string | null = null;

  if (obj.daily && typeof obj.daily === "object") {
    const d = obj.daily as Record<string, unknown>;
    if (Array.isArray(d.sunrise)) {
      if (typeof d.sunrise[0] === "string") sunriseIso = d.sunrise[0];
      if (typeof d.sunrise[1] === "string") nextSunriseIso = d.sunrise[1];
    }
    if (Array.isArray(d.sunset)) {
      if (typeof d.sunset[0] === "string") sunsetIso = d.sunset[0];
      if (typeof d.sunset[1] === "string") nextSunsetIso = d.sunset[1];
    }
  }

  return {
    temperatureC,
    pressureHpa,
    windKmh,
    windDeg,
    windCardinal: degreesToCardinal(windDeg),
    cloudPct,
    sunriseIso,
    sunsetIso,
    nextSunriseIso,
    nextSunsetIso,
  };
}

/** Fetches live Open-Meteo surface weather with 3.5 s timeout, 15 min cache, and ISA fallback. */
export function fetchStationWeather(
  station: StationMeta,
  signal?: AbortSignal,
): Promise<LiveEnvelope<StationWeather>> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${station.lat.toFixed(3)}` +
    `&longitude=${station.lon.toFixed(3)}` +
    `&current=temperature_2m,surface_pressure,wind_speed_10m,wind_direction_10m,cloud_cover` +
    `&daily=sunrise,sunset&forecast_days=2&timezone=auto`;

  return fetchLiveWithFallback<StationWeather>({
    cacheKey: `langit:weather:v1:${station.id}:${station.lat.toFixed(2)},${station.lon.toFixed(2)}`,
    url,
    ttlMs: 15 * 60 * 1000,
    timeoutMs: 3500,
    parse: parseOpenMeteoResponse,
    fallback: () => isaFallbackWeather(station),
    liveLabel: `Open-Meteo · ${station.name}`,
    fallbackLabel:
      station.elevM > 50
        ? `Model · ISA (${station.elevM.toLocaleString("en-US")} m)`
        : "Model · ISA Standard",
    signal,
  });
}

/**
 * Click-only browser geolocation helper (NEVER invoked automatically on page load).
 */
export function requestUserLocation(): Promise<
  { ok: true; station: StationMeta } | { ok: false; reason: string }
> {
  if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
    return Promise.resolve({ ok: false, reason: "Geolocation is unavailable in this browser." });
  }

  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(3));
        const lon = Number(pos.coords.longitude.toFixed(3));
        const elevM =
          typeof pos.coords.altitude === "number" && Number.isFinite(pos.coords.altitude)
            ? Math.max(0, Math.round(pos.coords.altitude))
            : 0;
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
        const utcOffsetMin = -new Date().getTimezoneOffset();

        resolve({
          ok: true,
          station: {
            id: `gps-${lat}-${lon}`,
            name: "Your location",
            region: `${Math.abs(lat).toFixed(2)}° ${lat >= 0 ? "N" : "S"} · ${Math.abs(lon).toFixed(2)}° ${lon >= 0 ? "E" : "W"}`,
            lat,
            lon,
            elevM,
            timezone: tz,
            utcOffsetMin,
          },
        });
      },
      (err) => {
        const reason =
          err.code === err.PERMISSION_DENIED
            ? "Location access declined — staying on timezone station."
            : "Could not read GPS fix — staying on timezone station.";
        resolve({ ok: false, reason });
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 600000 },
    );
  });
}

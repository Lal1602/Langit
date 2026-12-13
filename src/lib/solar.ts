/**
 * Pure solar astronomy & atmospheric optics module:
 * - NOAA solar elevation & azimuth for any UTC timestamp and latitude/longitude
 * - Kasten & Young (1989) relative optical air mass (AM 1.0x at zenith -> ~38x at 0°)
 * - Rayleigh λ⁻⁴ optical transmission across blue (450 nm), green (550 nm), red (650 nm)
 * - Twilight phase classification (USNO/NOAA: civil, nautical, astronomical)
 * - Calibrated natural sky palette with mathematically enforced WCAG AA inks
 */

import { clamp, hexToRgb, mixRgb, rgbToCss, smoothstep, type RGB } from "./math";

export type TwilightPhaseId =
  | "day"
  | "golden"
  | "civil"
  | "nautical"
  | "astronomical"
  | "night";

export type DaypartId = "day" | "dawn" | "dusk" | "night";

export interface SolarPosition {
  elevationDeg: number;
  azimuthDeg: number;
  declinationDeg: number;
  /** Local solar side of the meridian ("east" morning / "west" afternoon). */
  side: "east" | "west";
  /** Approximate sunrise & sunset in UTC minutes [0..1440), or null in polar day/night. */
  sunriseUtcMin: number | null;
  sunsetUtcMin: number | null;
}

export interface RayleighTransmission {
  /** 450 nm blue transmittance [0..1] */
  blue: number;
  /** 550 nm green transmittance [0..1] */
  green: number;
  /** 650 nm red transmittance [0..1] */
  red: number;
}

export interface SkyPalette {
  zenith: string;
  mid: string;
  horizon: string;
  sunDisc: string;
  upperInk: string;
  lowerInk: string;
  daypart: DaypartId;
  horizonLuminance: number;
  zenithRgb: RGB;
  midRgb: RGB;
  horizonRgb: RGB;
}

export interface SolarState {
  elevationDeg: number;
  azimuthDeg: number;
  side: "east" | "west";
  /** Normalized position along the semicircular sky dome [0 = -18° E, 0.5 = 90° zenith, 1 = -18° W]. */
  domeProgress: number;
  airMass: number;
  phaseId: TwilightPhaseId;
  phaseLabel: string;
  transmission: RayleighTransmission;
  palette: SkyPalette;
  sunriseUtcMin: number | null;
  sunsetUtcMin: number | null;
}

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;

/** NOAA Solar Calculations spreadsheet algorithm (accurate within ~0.05°). */
export function solarPosition(utcMs: number, latDeg: number, lonDeg: number): SolarPosition {
  const jd = utcMs / 86400000 + 2440587.5;
  const jc = (jd - 2451545) / 36525;

  const meanLongDeg = (280.46646 + jc * (36000.76983 + jc * 0.0003032)) % 360;
  const meanAnomDeg = 357.52911 + jc * (35999.05029 - 0.0001537 * jc);
  const eccent = 0.016708634 - jc * (0.000042037 + 0.0000001267 * jc);

  const mRad = meanAnomDeg * DEG;
  const sunEqOfCtr =
    Math.sin(mRad) * (1.914602 - jc * (0.004817 + 0.000014 * jc)) +
    Math.sin(2 * mRad) * (0.019993 - 0.000101 * jc) +
    Math.sin(3 * mRad) * 0.000289;

  const trueLongDeg = meanLongDeg + sunEqOfCtr;
  const omegaDeg = 125.04 - 1934.136 * jc;
  const appLongDeg = trueLongDeg - 0.00569 - 0.00478 * Math.sin(omegaDeg * DEG);

  const meanObliqDeg =
    23 + (26 + (21.448 - jc * (46.815 + jc * (0.00059 - jc * 0.001813))) / 60) / 60;
  const obliqCorrDeg = meanObliqDeg + 0.00256 * Math.cos(omegaDeg * DEG);

  const declRad = Math.asin(Math.sin(obliqCorrDeg * DEG) * Math.sin(appLongDeg * DEG));
  const declDeg = declRad * RAD;

  const y = Math.tan((obliqCorrDeg / 2) * DEG) ** 2;
  const l0Rad = meanLongDeg * DEG;
  const eqTimeMin =
    4 *
    RAD *
    (y * Math.sin(2 * l0Rad) -
      2 * eccent * Math.sin(mRad) +
      4 * eccent * y * Math.sin(mRad) * Math.cos(2 * l0Rad) -
      0.5 * y * y * Math.sin(4 * l0Rad) -
      1.25 * eccent * eccent * Math.sin(2 * mRad));

  const utcDate = new Date(utcMs);
  const utcMinutes =
    utcDate.getUTCHours() * 60 + utcDate.getUTCMinutes() + utcDate.getUTCSeconds() / 60;

  const trueSolarMin = (((utcMinutes + eqTimeMin + 4 * lonDeg) % 1440) + 1440) % 1440;
  const hourAngleDeg = trueSolarMin / 4 - 180;
  const haRad = hourAngleDeg * DEG;
  const latRad = clamp(latDeg, -89.9, 89.9) * DEG;

  const cosZenith = clamp(
    Math.sin(latRad) * Math.sin(declRad) + Math.cos(latRad) * Math.cos(declRad) * Math.cos(haRad),
    -1,
    1,
  );
  const zenithRad = Math.acos(cosZenith);
  const geometricEl = 90 - zenithRad * RAD;

  // Approximate atmospheric refraction correction near horizon (NOAA).
  let refractionDeg = 0;
  if (geometricEl > 85) {
    refractionDeg = 0;
  } else if (geometricEl > 5) {
    const t = Math.tan(geometricEl * DEG);
    refractionDeg = (58.1 / t - 0.07 / t ** 3 + 0.000086 / t ** 5) / 3600;
  } else if (geometricEl > -0.575) {
    refractionDeg =
      (1735 +
        geometricEl *
          (-518.2 + geometricEl * (103.4 + geometricEl * (-12.79 + geometricEl * 0.711)))) /
      3600;
  } else {
    refractionDeg = -20.774 / Math.tan(geometricEl * DEG) / 3600;
  }

  const elevationDeg = clamp(geometricEl + refractionDeg, -90, 90);

  const denom = Math.cos(latRad) * Math.sin(zenithRad);
  let azimuthDeg = 180;
  if (Math.abs(denom) > 1e-6) {
    const cosAz = clamp(
      (Math.sin(latRad) * cosZenith - Math.sin(declRad)) / denom,
      -1,
      1,
    );
    const rawAz = Math.acos(cosAz) * RAD;
    azimuthDeg = hourAngleDeg > 0 ? (rawAz + 180) % 360 : (540 - rawAz) % 360;
  }

  // Sunrise & sunset in UTC minutes (solar zenith 90.833° accounts for solar disc + refraction).
  const cosHaSun =
    Math.cos(90.833 * DEG) / (Math.cos(latRad) * Math.cos(declRad)) -
    Math.tan(latRad) * Math.tan(declRad);

  let sunriseUtcMin: number | null = null;
  let sunsetUtcMin: number | null = null;
  if (cosHaSun >= -1 && cosHaSun <= 1) {
    const haSunriseDeg = Math.acos(cosHaSun) * RAD;
    const solarNoonUtc = 720 - 4 * lonDeg - eqTimeMin;
    sunriseUtcMin = (((solarNoonUtc - haSunriseDeg * 4) % 1440) + 1440) % 1440;
    sunsetUtcMin = (((solarNoonUtc + haSunriseDeg * 4) % 1440) + 1440) % 1440;
  }

  return {
    elevationDeg,
    azimuthDeg,
    declinationDeg: declDeg,
    side: hourAngleDeg <= 0 ? "east" : "west",
    sunriseUtcMin,
    sunsetUtcMin,
  };
}

/**
 * Kasten & Young (1989) relative optical air mass formula:
 * AM(90°) = 1.00, AM(30°) = 2.00, AM(10°) = 5.60, AM(0°) ≈ 37.92.
 */
export function kastenYoungAirMass(elevationDeg: number): number {
  const el = clamp(elevationDeg, 0, 90);
  const rad = el * DEG;
  return 1 / (Math.sin(rad) + 0.50572 * Math.pow(el + 6.07995, -1.6364));
}

/**
 * Rayleigh λ⁻⁴ optical transmittance across visible wavelengths:
 * sea-level zenith optical depths τ(450 nm)=0.22, τ(550 nm)=0.10, τ(650 nm)=0.05.
 */
export function rayleighTransmittance(elevationDeg: number): RayleighTransmission {
  if (elevationDeg <= -12) {
    return { blue: 0, green: 0, red: 0 };
  }
  const am = kastenYoungAirMass(Math.max(0, elevationDeg));
  const twilightFade = elevationDeg < 0 ? smoothstep(-12, 0, elevationDeg) : 1;
  return {
    blue: Math.exp(-0.22 * am) * twilightFade,
    green: Math.exp(-0.1 * am) * twilightFade,
    red: Math.exp(-0.05 * am) * twilightFade,
  };
}

export function classifyTwilight(elevationDeg: number): {
  phaseId: TwilightPhaseId;
  phaseLabel: string;
} {
  if (elevationDeg > 6) return { phaseId: "day", phaseLabel: "Daylight" };
  if (elevationDeg >= 0) return { phaseId: "golden", phaseLabel: "Golden hour" };
  if (elevationDeg >= -6) return { phaseId: "civil", phaseLabel: "Civil twilight" };
  if (elevationDeg >= -12) return { phaseId: "nautical", phaseLabel: "Nautical twilight" };
  if (elevationDeg >= -18) return { phaseId: "astronomical", phaseLabel: "Astronomical twilight" };
  return { phaseId: "night", phaseLabel: "Astronomical night" };
}

/** WCAG 2.1 relative luminance for RGB in [0..1]. */
export function relativeLuminance([r, g, b]: RGB): number {
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

// Calibrated natural sky stops aligned with the locked Langit palette.
const ZENITH_NIGHT = hexToRgb("#080C15");
const ZENITH_TWILIGHT = hexToRgb("#121F38");
const ZENITH_GOLDEN = hexToRgb("#182C4C");
const ZENITH_DAY = hexToRgb("#1B395F");

const MID_NIGHT = hexToRgb("#0F182B");
const MID_TWILIGHT = hexToRgb("#213454");
const MID_GOLDEN_EAST = hexToRgb("#3A5278");
const MID_GOLDEN_WEST = hexToRgb("#324568");
const MID_DAY = hexToRgb("#2C5685");

const HORIZON_NIGHT = hexToRgb("#1A2B48");
const HORIZON_NAUTICAL = hexToRgb("#24334F");
const HORIZON_DAWN = hexToRgb("#E1B392");
const HORIZON_DUSK = hexToRgb("#D98A64");
const HORIZON_DAY = hexToRgb("#DCE5EC");
const HAZE_OVERCAST = hexToRgb("#9AA9B8");

const SUN_WHITE = hexToRgb("#F7F5F0");
const SUN_COPPER = hexToRgb("#E49B6E");

/**
 * Computes physically grounded sky colours driven by solar elevation,
 * Rayleigh transmittance, solar side (dawn vs dusk), and cloud cover.
 * Upper sky luminance stays capped so --color-cloud & --color-brass-sky
 * remain >= WCAG AA; horizon ink switches automatically by exact luminance.
 */
export function skyPaletteAt(
  elevationDeg: number,
  side: "east" | "west",
  cloudPct = 30,
): SkyPalette {
  const el = clamp(elevationDeg, -90, 90);
  const tNightToTwil = smoothstep(-18, -6, el);
  const tTwilToGold = smoothstep(-6, 1.5, el);
  const tGoldToDay = smoothstep(2, 24, el);
  const cloudFactor = clamp((cloudPct - 35) / 65, 0, 1) * 0.22 * smoothstep(-2, 12, el);

  const midGold = side === "east" ? MID_GOLDEN_EAST : MID_GOLDEN_WEST;
  const horizonGold = side === "east" ? HORIZON_DAWN : HORIZON_DUSK;

  let zenithRgb = mixRgb(ZENITH_NIGHT, ZENITH_TWILIGHT, tNightToTwil);
  zenithRgb = mixRgb(zenithRgb, ZENITH_GOLDEN, tTwilToGold);
  zenithRgb = mixRgb(zenithRgb, ZENITH_DAY, tGoldToDay);

  let midRgb = mixRgb(MID_NIGHT, MID_TWILIGHT, tNightToTwil);
  midRgb = mixRgb(midRgb, midGold, tTwilToGold);
  midRgb = mixRgb(midRgb, MID_DAY, tGoldToDay);

  // Crisp transition across -4°..+1° so horizon luminance avoids the low-contrast grey deadzone.
  const tHorizonBright = smoothstep(-4.5, 0.8, el);
  let horizonRgb = mixRgb(HORIZON_NIGHT, HORIZON_NAUTICAL, tNightToTwil);
  horizonRgb = mixRgb(horizonRgb, horizonGold, tHorizonBright);
  horizonRgb = mixRgb(horizonRgb, HORIZON_DAY, tGoldToDay);

  if (cloudFactor > 0.001) {
    horizonRgb = mixRgb(horizonRgb, HAZE_OVERCAST, cloudFactor);
  }

  const sunRgb = mixRgb(SUN_COPPER, SUN_WHITE, smoothstep(0, 26, el));
  const horizonLuminance = relativeLuminance(horizonRgb);

  // Switch horizon ink cleanly by WCAG relative luminance (ink #16212C vs cloud #F7F5F0).
  const lowerInk = horizonLuminance >= 0.22 ? "#16212C" : "#F7F5F0";

  let daypart: DaypartId = "night";
  if (el >= 7) daypart = "day";
  else if (el >= -7) daypart = side === "east" ? "dawn" : "dusk";

  return {
    zenith: rgbToCss(zenithRgb),
    mid: rgbToCss(midRgb),
    horizon: rgbToCss(horizonRgb),
    sunDisc: rgbToCss(sunRgb),
    upperInk: "#F7F5F0",
    lowerInk,
    daypart,
    horizonLuminance,
    zenithRgb,
    midRgb,
    horizonRgb,
  };
}

/**
 * Converts elevation (-18°..+90°) and solar side ("east" | "west") into
 * normalized position [0..1] along the semicircular sky dome.
 */
export function elevationToDomeProgress(elevationDeg: number, side: "east" | "west"): number {
  const clamped = clamp(elevationDeg, -18, 90);
  const half = (clamped + 18) / 108; // 0 at -18°, 1 at +90°
  return side === "east" ? half * 0.5 : 1 - half * 0.5;
}

/** Converts normalized dome progress [0..1] back into elevation (-18°..+90°) and side. */
export function domeProgressToElevation(progress: number): {
  elevationDeg: number;
  side: "east" | "west";
  azimuthDeg: number;
} {
  const p = clamp(progress, 0, 1);
  const side: "east" | "west" = p <= 0.5 ? "east" : "west";
  const half = side === "east" ? p * 2 : (1 - p) * 2;
  const elevationDeg = -18 + half * 108;
  const azimuthDeg = 75 + p * 210; // ~75° ENE sunrise -> 180° S meridian -> ~285° WNW sunset
  return { elevationDeg, side, azimuthDeg };
}

/** Builds a complete SolarState snapshot from explicit elevation + azimuth + side. */
export function buildSolarState(
  elevationDeg: number,
  azimuthDeg: number,
  side: "east" | "west",
  cloudPct = 30,
  sunriseUtcMin: number | null = null,
  sunsetUtcMin: number | null = null,
): SolarState {
  const airMass = kastenYoungAirMass(elevationDeg);
  const { phaseId, phaseLabel } = classifyTwilight(elevationDeg);
  const transmission = rayleighTransmittance(elevationDeg);
  const palette = skyPaletteAt(elevationDeg, side, cloudPct);
  const domeProgress = elevationToDomeProgress(elevationDeg, side);

  return {
    elevationDeg,
    azimuthDeg,
    side,
    domeProgress,
    airMass,
    phaseId,
    phaseLabel,
    transmission,
    palette,
    sunriseUtcMin,
    sunsetUtcMin,
  };
}

/**
 * Synodic lunar phase [0..1): 0 = new moon, 0.25 = first quarter, 0.5 = full moon,
 * 0.75 = last quarter. Reference new moon epoch: 2000-01-06T18:14:00Z.
 */
export function lunarPhaseAt(utcMs: number): { phase: number; illumination: number } {
  const SYNODIC_DAYS = 29.530588853;
  const REF_NEW_MOON_MS = Date.UTC(2000, 0, 6, 18, 14, 0);
  const days = (utcMs - REF_NEW_MOON_MS) / 86400000;
  const phase = (((days / SYNODIC_DAYS) % 1) + 1) % 1;
  const illumination = 0.5 * (1 - Math.cos(phase * Math.PI * 2));
  return { phase, illumination };
}

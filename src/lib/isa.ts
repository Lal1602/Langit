/**
 * ICAO Doc 7488/3 (1993) & U.S. Standard Atmosphere (1976) pure physics model
 * covering 0 m to 100,000 m (Kármán line).
 */

import { clamp } from "./math";

export interface AtmosphereState {
  altitudeMetres: number;
  tempC: number;
  tempK: number;
  pressureHpa: number;
  pressureAtm: number;
  densityKgM3: number;
  densityRatio: number;
  soundSpeedMs: number;
  layerName: string;
}

const G0 = 9.80665; // m/s²
const R_AIR = 287.05287; // J/(kg·K)
const GAMMA = 1.4;
const P0 = 101325; // Pa (1013.25 hPa)
const T0 = 288.15; // K (15.0 °C)
const RHO0 = P0 / (R_AIR * T0); // ~1.225 kg/m³
const R_EARTH = 6356766; // m (for geometric -> geopotential conversion)

interface IsaBand {
  readonly hBase: number; // geopotential metres
  readonly hTop: number;
  readonly tBase: number; // K
  readonly lapse: number; // K/m
  readonly pBase: number; // Pa
}

function buildIsaBands(): readonly IsaBand[] {
  const specs = [
    { hBase: 0, hTop: 11000, lapse: -0.0065 },
    { hBase: 11000, hTop: 20000, lapse: 0 },
    { hBase: 20000, hTop: 32000, lapse: 0.001 },
    { hBase: 32000, hTop: 47000, lapse: 0.0028 },
    { hBase: 47000, hTop: 51000, lapse: 0 },
    { hBase: 51000, hTop: 71000, lapse: -0.0028 },
    { hBase: 71000, hTop: 84852, lapse: -0.002 },
  ] as const;

  const bands: IsaBand[] = [];
  let tCur = T0;
  let pCur = P0;

  for (const s of specs) {
    bands.push({
      hBase: s.hBase,
      hTop: s.hTop,
      tBase: tCur,
      lapse: s.lapse,
      pBase: pCur,
    });
    const dh = s.hTop - s.hBase;
    if (s.lapse === 0) {
      pCur = pCur * Math.exp((-G0 * dh) / (R_AIR * tCur));
    } else {
      const tNext = tCur + s.lapse * dh;
      pCur = pCur * Math.pow(tNext / tCur, -G0 / (R_AIR * s.lapse));
      tCur = tNext;
    }
  }

  return bands;
}

const ISA_BANDS = buildIsaBands();
const MESOPAUSE_BAND = ISA_BANDS[ISA_BANDS.length - 1];
const MESOPAUSE_T =
  MESOPAUSE_BAND.tBase + MESOPAUSE_BAND.lapse * (MESOPAUSE_BAND.hTop - MESOPAUSE_BAND.hBase);
const MESOPAUSE_P =
  MESOPAUSE_BAND.pBase *
  Math.pow(MESOPAUSE_T / MESOPAUSE_BAND.tBase, -G0 / (R_AIR * MESOPAUSE_BAND.lapse));

function layerNameAt(metres: number): string {
  if (metres < 2000) return "Boundary Layer";
  if (metres < 11000) return "Troposphere";
  if (metres < 20000) return "Tropopause";
  if (metres < 47000) return "Stratosphere";
  if (metres < 51000) return "Stratopause";
  if (metres < 85000) return "Mesosphere";
  if (metres < 99500) return "Thermosphere";
  return "Kármán Line";
}

/**
 * Pure atmospheric profile from 0 m to 100,000 m following ICAO Doc 7488
 * up to 86 km geometric (84.852 km geopotential) and US76 lower-thermosphere
 * exponential scale height up to the 100 km Kármán line.
 */
export function atmosphereAt(metres: number): AtmosphereState {
  const z = clamp(metres, 0, 100000);
  const h = (R_EARTH * z) / (R_EARTH + z);

  let tempK: number;
  let pressurePa: number;

  if (h <= MESOPAUSE_BAND.hTop) {
    const band = ISA_BANDS.find((b) => h <= b.hTop) ?? MESOPAUSE_BAND;
    const dh = h - band.hBase;
    if (band.lapse === 0) {
      tempK = band.tBase;
      pressurePa = band.pBase * Math.exp((-G0 * dh) / (R_AIR * tempK));
    } else {
      tempK = band.tBase + band.lapse * dh;
      pressurePa = band.pBase * Math.pow(tempK / band.tBase, -G0 / (R_AIR * band.lapse));
    }
  } else {
    // 86 km -> 100 km lower thermosphere (US76 scale height ~5.7 km; density < 10^-6 at 100 km).
    const dh = z - 86000;
    const tFrac = clamp(dh / 14000, 0, 1);
    tempK = MESOPAUSE_T + tFrac * 8.1; // ~186.9 K -> ~195.0 K at 100 km
    pressurePa = MESOPAUSE_P * Math.exp(-dh / 5700);
  }

  const densityKgM3 = pressurePa / (R_AIR * tempK);
  const soundSpeedMs = Math.sqrt(GAMMA * R_AIR * tempK);

  return {
    altitudeMetres: z,
    tempC: tempK - 273.15,
    tempK,
    pressureHpa: pressurePa / 100,
    pressureAtm: pressurePa / P0,
    densityKgM3,
    densityRatio: densityKgM3 / RHO0,
    soundSpeedMs,
    layerName: layerNameAt(z),
  };
}

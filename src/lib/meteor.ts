/**
 * Pure mesospheric meteoroid entry, ram-pressure compression heating, and
 * atomic emission spectrum model (`50 -> 105 km`) for Nº 02 · Langit Fig. 3.
 *
 * Scientific grounding (NASA / American Meteor Society / ICAO ISA):
 * - Entry velocities span 11.2 km/s (Earth escape floor) to 72.0 km/s (retrograde head-on).
 * - Luminous heating comes primarily from adiabatic ram-pressure compression of
 *   air ahead of the meteoroid bow shock (~rho * v^3), not simple surface friction.
 * - Characteristic optical emission lines:
 *   * Stony chondrite: Na I 589.3 nm (amber), Mg I 518.4 nm (green), Fe I 527.0 nm
 *   * Iron–nickel: Fe I 527.0 / 532.8 / 540.6 nm (copper-gold), Ni I 547.7 nm
 *   * Cometary ice: CN 388.3 nm (violet-blue), C2 516.5 nm (pale cyan), O I 630.0 nm
 */

import { atmosphereAt } from "./isa";
import { clamp } from "./math";

export type MeteorCompositionId = "chondrite" | "iron" | "comet";

export interface SpectralLine {
  readonly element: string;
  readonly nm: number;
  readonly hex: string;
  readonly strength: number; // 0.3..1.0
}

export interface MeteorSpec {
  readonly id: MeteorCompositionId;
  readonly name: string;
  readonly densityKgM3: number;
  /** Resistance factor to aerodynamic fragmentation & ablation (higher = penetrates deeper). */
  readonly strengthFactor: number;
  readonly defaultSpeedKmS: number;
  readonly defaultAngleDeg: number;
  readonly headHex: string;
  readonly wakeHex: string;
  readonly glowRgba: string;
  readonly lines: readonly SpectralLine[];
}

export const METEOR_SPECS: Record<MeteorCompositionId, MeteorSpec> = {
  chondrite: {
    id: "chondrite",
    name: "Stony chondrite",
    densityKgM3: 3300,
    strengthFactor: 1.0,
    defaultSpeedKmS: 42,
    defaultAngleDeg: 42,
    headHex: "#F7EFE0",
    wakeHex: "#D98A64",
    glowRgba: "rgba(217, 138, 100, 0.88)",
    lines: [
      { element: "Mg I", nm: 518.4, hex: "#7EC8A0", strength: 0.92 },
      { element: "Fe I", nm: 527.0, hex: "#D9A464", strength: 0.68 },
      { element: "O I", nm: 557.7, hex: "#8AD4AC", strength: 0.52 },
      { element: "Na I", nm: 589.3, hex: "#E6AF5B", strength: 1.0 },
    ],
  },
  iron: {
    id: "iron",
    name: "Iron–nickel",
    densityKgM3: 7800,
    strengthFactor: 2.35,
    defaultSpeedKmS: 22,
    defaultAngleDeg: 54,
    headHex: "#F7E9D2",
    wakeHex: "#B89A58",
    glowRgba: "rgba(184, 154, 88, 0.92)",
    lines: [
      { element: "Cr I", nm: 520.8, hex: "#9EC89A", strength: 0.45 },
      { element: "Fe I", nm: 527.0, hex: "#CFA058", strength: 0.95 },
      { element: "Fe I", nm: 532.8, hex: "#D99452", strength: 1.0 },
      { element: "Fe I", nm: 540.6, hex: "#D98A64", strength: 0.88 },
      { element: "Ni I", nm: 547.7, hex: "#E2CB92", strength: 0.65 },
    ],
  },
  comet: {
    id: "comet",
    name: "Cometary ice",
    densityKgM3: 650,
    strengthFactor: 0.34,
    defaultSpeedKmS: 64,
    defaultAngleDeg: 30,
    headHex: "#F2F7FB",
    wakeHex: "#DCE5EC",
    glowRgba: "rgba(220, 229, 236, 0.86)",
    lines: [
      { element: "CN", nm: 388.3, hex: "#8391D8", strength: 0.96 },
      { element: "C₂", nm: 516.5, hex: "#9BC7D8", strength: 0.85 },
      { element: "O I", nm: 557.7, hex: "#7EC8A0", strength: 0.6 },
      { element: "O I", nm: 630.0, hex: "#BD6363", strength: 0.48 },
    ],
  },
};

export interface TrajectorySummary {
  readonly composition: MeteorCompositionId;
  readonly entrySpeedKmS: number;
  readonly entryAngleDeg: number;
  /** Altitude (km) where compressed-air bow shock becomes luminous. */
  readonly onsetKm: number;
  /** Altitude (km) of maximum ram-pressure luminosity & ablation. */
  readonly peakKm: number;
  /** Terminal altitude (km) where meteoroid finishes vaporising or enters dark flight. */
  readonly endKm: number;
  /** Peak bow-shock stagnation air temperature (Kelvin). */
  readonly peakShockTempK: number;
  /** Peak aerodynamic ram pressure ahead of nose (kPa). */
  readonly peakRamKpa: number;
  /** Whether a solid cooled iron fragment survives to dark flight below 52 km. */
  readonly survivesDarkFlight: boolean;
  readonly fateLabel: string;
}

/**
 * Pure entry physics evaluator using ICAO ISA atmospheric density profile (50–105 km).
 * Higher speed & gentler entry angle burn up higher; dense iron at slower steep entry
 * penetrates deeply into the lower mesosphere.
 */
export function evaluateMeteorEntry(
  composition: MeteorCompositionId,
  rawSpeedKmS: number,
  rawAngleDeg: number,
): TrajectorySummary {
  const speed = clamp(rawSpeedKmS, 11, 72);
  const angle = clamp(rawAngleDeg, 15, 75);
  const sinAngle = Math.sin((angle * Math.PI) / 180);
  const speedNorm = (speed - 11) / (72 - 11); // 0..1

  // Onset altitude: faster & fragile bodies ignite higher in tenuous 92–104 km air.
  const baseOnset = composition === "comet" ? 102 : composition === "chondrite" ? 95 : 88;
  const onsetKm = clamp(baseOnset + speedNorm * 5 - (sinAngle - 0.5) * 4, 83, 105);

  // Penetration depth scales with bulk strength & steepness, inversely with entry speed.
  const spanKm =
    (composition === "comet" ? 13 : composition === "chondrite" ? 19 : 29.5) *
    (0.76 + sinAngle * 0.42) *
    (1.06 - speedNorm * 0.24);

  const rawEnd = onsetKm - spanKm;
  const survivesDarkFlight =
    composition === "iron" && speed <= 26 && angle >= 42 && rawEnd <= 58;
  const endKm = clamp(survivesDarkFlight ? 51.5 : rawEnd, 51.5, 92);
  const peakKm = clamp(endKm + (onsetKm - endKm) * 0.32, endKm + 2, onsetKm - 2);

  // Stagnation bow-shock temperature (physical mesospheric luminous plasma ~2,600–8,400 K)
  // & aerodynamic ram pressure P_ram = 0.5 * rho(peakKm) * v^2.
  const peakIsa = atmosphereAt(Math.min(100000, peakKm * 1000));
  const vMs = speed * 1000;
  const peakRamKpa = (0.5 * peakIsa.densityKgM3 * vMs * vMs) / 1000;
  const peakShockTempK = Math.round(
    clamp(2300 + Math.pow(speedNorm, 0.85) * 5400 + (composition === "iron" ? 450 : 0), 2200, 8600),
  );

  const fateLabel = survivesDarkFlight
    ? `Dark flight below ${endKm.toFixed(1)} km · Iron fragment survives`
    : composition === "comet"
      ? `Shattered at ${endKm.toFixed(1)} km · Seeds 82 km ice smoke`
      : `Vaporised at ${endKm.toFixed(1)} km · Persistent dust trail`;

  return {
    composition,
    entrySpeedKmS: speed,
    entryAngleDeg: angle,
    onsetKm,
    peakKm,
    endKm,
    peakShockTempK,
    peakRamKpa,
    survivesDarkFlight,
    fateLabel,
  };
}

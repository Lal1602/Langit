"use client";

import type { ReactNode } from "react";
import { useSkyStore } from "@/lib/sky-store";
import { lunarPhaseAt } from "@/lib/solar";

const DIE_PAPER = "#F7F5F0";
const DIE_INK = "#16212C";
const DIE_BRASS = "#B89A58";
const DIE_COPPER = "#D98A64";

/** Crisp white die-cut sticker halo matching physical printed meteorological seals. */
function DieCut({
  viewBox = "0 0 120 120",
  shape,
  strokeWidth = 9,
  children,
}: {
  viewBox?: string;
  shape: ReactNode;
  strokeWidth?: number;
  children: ReactNode;
}) {
  return (
    <svg
      viewBox={viewBox}
      className="block h-auto w-full overflow-visible drop-shadow-[0_10px_22px_rgba(8,12,21,0.28)]"
    >
      <g
        fill={DIE_PAPER}
        stroke={DIE_PAPER}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      >
        {shape}
      </g>
      {children}
    </svg>
  );
}

/** Circular meteorological wax/brass almanac seal for 01 · Sekarang. */
export function AlmanacSeal() {
  return (
    <DieCut shape={<circle cx="60" cy="60" r="46" />}>
      <circle cx="60" cy="60" r="42" fill={DIE_INK} />
      <circle
        cx="60"
        cy="60"
        r="36"
        fill="none"
        stroke={DIE_BRASS}
        strokeWidth="1"
        strokeOpacity="0.55"
      />
      <defs>
        <path id="langit-seal-ring" d="M 60,60 m -27,0 a 27,27 0 1,1 54,0 a 27,27 0 1,1 -54,0" />
      </defs>
      <text
        fill={DIE_PAPER}
        fontSize="6.7"
        letterSpacing="2.1"
        style={{ fontFamily: "var(--font-mono)" }}
      >
        <textPath href="#langit-seal-ring" startOffset="0%">
          A LIVING ALMANAC · LANGIT · Nº 02 ·
        </textPath>
      </text>
      {/* Tiny horizon arc & zenith mark inside */}
      <path d="M 43 65 Q 60 51 77 65" fill="none" stroke={DIE_BRASS} strokeWidth="1.6" />
      <circle cx="60" cy="54" r="2.6" fill={DIE_COPPER} />
    </DieCut>
  );
}

/** Live astronomical Sun/Moon celestial disc adapting automatically to the dragged sun! */
export function SkyOrbSticker() {
  const { solar, utcMs } = useSkyStore();
  const isDay = solar.elevationDeg > -4;
  const moon = lunarPhaseAt(utcMs);

  // Simple crescent/gibbous lit arc path for radius 34
  const r = 34;
  const rx = Math.abs(Math.cos(moon.phase * Math.PI * 2)) * r;
  const waxing = moon.phase < 0.5;
  const gibbous = moon.phase > 0.25 && moon.phase < 0.75;
  const litMoonPath = waxing
    ? `M 0 ${-r} A ${r} ${r} 0 0 1 0 ${r} A ${rx.toFixed(1)} ${r} 0 0 ${gibbous ? 1 : 0} 0 ${-r} Z`
    : `M 0 ${-r} A ${r} ${r} 0 0 0 0 ${r} A ${rx.toFixed(1)} ${r} 0 0 ${gibbous ? 0 : 1} 0 ${-r} Z`;

  return (
    <DieCut shape={<circle cx="60" cy="60" r="44" />}>
      {isDay ? (
        <>
          <circle cx="60" cy="60" r="40" fill="#2A4D78" />
          <circle cx="60" cy="60" r="23" fill={solar.elevationDeg < 14 ? DIE_COPPER : "#E9C57B"} />
          <circle
            cx="60"
            cy="60"
            r="31"
            fill="none"
            stroke={DIE_PAPER}
            strokeWidth="1"
            strokeOpacity="0.45"
            strokeDasharray="3 4"
          />
          <text
            x="60"
            y="63"
            textAnchor="middle"
            fill={DIE_INK}
            fontSize="9"
            style={{ fontFamily: "var(--font-mono)" }}
          >
            {Math.round(solar.elevationDeg)}°
          </text>
        </>
      ) : (
        <>
          <circle cx="60" cy="60" r="40" fill="#0D1629" />
          <g transform="translate(60 60)">
            <path d={litMoonPath} fill="#EFE6D3" />
          </g>
          <circle cx="48" cy="48" r="4" fill={DIE_INK} fillOpacity="0.08" />
          <circle cx="69" cy="67" r="5.5" fill={DIE_INK} fillOpacity="0.08" />
        </>
      )}
    </DieCut>
  );
}

/** Torn-off archival meteorological dispatch ticket showing live Open-Meteo / ISA telemetry. */
export function WeatherTicket() {
  const { station, weather, solar } = useSkyStore();
  const shape = <path d="M6 6 H184 V38 a8 8 0 0 0 0 16 V86 H6 V54 a8 8 0 0 0 0 -16 Z" />;
  const phaseTag =
    solar.phaseId === "day"
      ? "DAY"
      : solar.phaseId === "golden"
        ? "GOLD"
        : solar.phaseId === "night"
          ? "NIGHT"
          : "DUSK";

  return (
    <DieCut viewBox="0 0 190 92" shape={shape} strokeWidth={8}>
      <path d="M6 6 H184 V38 a8 8 0 0 0 0 16 V86 H6 V54 a8 8 0 0 0 0 -16 Z" fill={DIE_PAPER} />
      <path d="M132 14 V78" stroke={DIE_INK} strokeWidth="1.2" strokeDasharray="3 4" opacity="0.42" />
      <g fill={DIE_INK}>
        <text x="18" y="26" fontSize="7.2" letterSpacing="1.3" opacity="0.62" style={{ fontFamily: "var(--font-mono)" }}>
          SOUNDING · {station.name.toUpperCase().slice(0, 10)}
        </text>
        <text x="18" y="49" fontSize="10" letterSpacing="0.5" opacity="0.72" style={{ fontFamily: "var(--font-mono)" }}>
          BARO {weather.data.pressureHpa.toFixed(0)} HPA
        </text>
        <text x="18" y="73" fontSize="21" fontStyle="italic" style={{ fontFamily: "var(--font-display)" }}>
          {weather.data.temperatureC.toFixed(1)} °C
        </text>
        <text x="158" y="34" fontSize="6.8" letterSpacing="1.1" opacity="0.6" textAnchor="middle" style={{ fontFamily: "var(--font-mono)" }}>
          WIND
        </text>
        <text x="158" y="54" fontSize="14" textAnchor="middle" style={{ fontFamily: "var(--font-display)" }}>
          {Math.round(weather.data.windKmh)}
        </text>
        <text x="158" y="69" fontSize="6.4" letterSpacing="0.6" opacity="0.68" textAnchor="middle" style={{ fontFamily: "var(--font-mono)" }}>
          {weather.data.windCardinal} · {phaseTag}
        </text>
      </g>
    </DieCut>
  );
}

/** Perforated archival Tropopause cloud postage stamp for 05 · Troposfer. */
export function CloudPostageStamp() {
  const shape = <rect x="8" y="8" width="104" height="124" rx="2" />;
  return (
    <DieCut viewBox="0 0 120 140" shape={shape} strokeWidth={8}>
      <rect x="8" y="8" width="104" height="124" fill="#1D3B60" />
      <rect x="13" y="13" width="94" height="114" fill="none" stroke={DIE_BRASS} strokeWidth="0.9" strokeOpacity="0.65" />
      {/* Etched Cumulonimbus anvil icon */}
      <path
        d="M28 84 Q34 72 46 74 Q48 54 60 52 Q72 54 74 74 Q86 72 92 84 Z M32 52 Q60 44 88 52 Q78 58 60 57 Q42 58 32 52 Z"
        fill={DIE_PAPER}
        fillOpacity="0.9"
      />
      <line x1="20" y1="44" x2="100" y2="44" stroke={DIE_BRASS} strokeWidth="1" strokeDasharray="3 3" />
      <text x="60" y="31" textAnchor="middle" fill={DIE_BRASS} fontSize="7.2" letterSpacing="1.4" style={{ fontFamily: "var(--font-mono)" }}>
        11 KM LID
      </text>
      <text x="60" y="106" textAnchor="middle" fill={DIE_PAPER} fontSize="8" letterSpacing="1.2" style={{ fontFamily: "var(--font-mono)" }}>
        WMO ATLAS
      </text>
      <text x="60" y="119" textAnchor="middle" fill="#DCE5EC" fontSize="6.5" letterSpacing="1" style={{ fontFamily: "var(--font-mono)" }}>
        10 GENERA
      </text>
    </DieCut>
  );
}

/** Deep-space Kármán Line collector badge for 08 · Termosfer. */
export function KarmanSeal() {
  return (
    <DieCut shape={<circle cx="60" cy="60" r="46" />}>
      <circle cx="60" cy="60" r="42" fill="#080C15" />
      <circle cx="60" cy="60" r="35" fill="none" stroke={DIE_BRASS} strokeWidth="1.1" strokeDasharray="2 3" />
      <path d="M 28 74 Q 60 58 92 74" fill="none" stroke="#7EC8A0" strokeWidth="1.4" strokeOpacity="0.85" />
      <path d="M 26 80 Q 60 65 94 80" fill="none" stroke={DIE_BRASS} strokeWidth="1.4" />
      <text x="60" y="45" textAnchor="middle" fill={DIE_BRASS} fontSize="7.5" letterSpacing="1.6" style={{ fontFamily: "var(--font-mono)" }}>
        KÁRMÁN
      </text>
      <text x="60" y="62" textAnchor="middle" fill={DIE_PAPER} fontSize="15" fontStyle="italic" style={{ fontFamily: "var(--font-display)" }}>
        100 km
      </text>
    </DieCut>
  );
}

"use client";

import { useCallback, useRef, type KeyboardEvent, type PointerEvent } from "react";
import { scattering } from "@/content/copy";
import { clamp, hexToRgb, mixRgb, rgbToCss, smoothstep } from "@/lib/math";
import { resetSolarToNow, setSolarByElevation, useSkyStore } from "@/lib/sky-store";

const OBS_X = 300;
const OBS_Y = 172;
const ARC_RX = 228;
const ARC_RY = 136;

const RAY_BLUE = hexToRgb("#4E7FB3");
const RAY_GOLD = hexToRgb("#C59C79");
const RAY_COPPER = hexToRgb("#D98A64");
const RAY_TWILIGHT = hexToRgb("#5D6B8E");

function rayPoint(elevationDeg: number) {
  const el = clamp(elevationDeg, -18, 90);
  const rad = (el * Math.PI) / 180;
  // Angle 90° -> straight up (OBS_X, OBS_Y - ARC_RY); 0° -> left horizon (OBS_X - ARC_RX, OBS_Y)
  return {
    x: OBS_X - ARC_RX * Math.cos(rad),
    y: OBS_Y - ARC_RY * Math.sin(rad),
  };
}

function rayColorAt(elevationDeg: number): string {
  if (elevationDeg < -2) {
    return rgbToCss(mixRgb(RAY_TWILIGHT, RAY_COPPER, smoothstep(-14, -2, elevationDeg)));
  }
  if (elevationDeg < 14) {
    return rgbToCss(mixRgb(RAY_COPPER, RAY_GOLD, smoothstep(-2, 14, elevationDeg)));
  }
  return rgbToCss(mixRgb(RAY_GOLD, RAY_BLUE, smoothstep(12, 42, elevationDeg)));
}

const PRESET_ANGLES: Record<string, number> = {
  "90°": 90,
  "30°": 30,
  "10°": 10,
  "0°": 0,
};

/**
 * Interactive Rayleigh λ⁻⁴ & Kasten–Young optical path apparatus in 02 · Cahaya,
 * bidirectionally synchronized with 01 · Sekarang via sky-store.
 */
export function ScatteringLab() {
  const { solar, manualOverride } = useSkyStore();
  const svgRef = useRef<SVGSVGElement>(null);
  const draggingRef = useRef(false);

  const displayEl = clamp(solar.elevationDeg, -18, 90);
  const pt = rayPoint(displayEl);
  const rayHex = rayColorAt(displayEl);

  const mapPointerToElevation = useCallback((clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const sx = ((clientX - rect.left) / rect.width) * 600;
    const sy = ((clientY - rect.top) / rect.height) * 240;
    const nx = Math.max(0.001, (OBS_X - sx) / ARC_RX); // keep on left quadrant
    const ny = (OBS_Y - sy) / ARC_RY;
    const deg = (Math.atan2(ny, nx) * 180) / Math.PI;
    setSolarByElevation(clamp(deg, -18, 90));
  }, []);

  const handlePointerDown = (e: PointerEvent<SVGSVGElement>) => {
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    mapPointerToElevation(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: PointerEvent<SVGSVGElement>) => {
    if (!draggingRef.current) return;
    mapPointerToElevation(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: PointerEvent<SVGSVGElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleHandleKey = (e: KeyboardEvent<SVGGElement>) => {
    const step = e.shiftKey ? 10 : 2;
    if (e.key === "ArrowUp" || e.key === "ArrowRight") {
      e.preventDefault();
      setSolarByElevation(displayEl + step);
    } else if (e.key === "ArrowDown" || e.key === "ArrowLeft") {
      e.preventDefault();
      setSolarByElevation(displayEl - step);
    } else if (e.key === "Home") {
      e.preventDefault();
      resetSolarToNow();
    }
  };

  const amText =
    solar.elevationDeg < -6
      ? "Night (< −6°)"
      : `AM ${solar.airMass.toFixed(solar.airMass >= 10 ? 1 : 2)}×`;

  const bands = [
    { label: "Blue · 450 nm", pct: Math.round(solar.transmission.blue * 100), color: "#4E7FB3" },
    { label: "Green · 550 nm", pct: Math.round(solar.transmission.green * 100), color: "#6F9B82" },
    { label: "Red · 650 nm", pct: Math.round(solar.transmission.red * 100), color: "#C66C4D" },
  ];

  return (
    <div className="border-t border-[var(--color-ink)]/16 pt-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3">
        <span className="atlas-mono text-[var(--color-brass-ink)]">
          Drag the sun along the sky arc · Live colour beam
        </span>
        <span className="atlas-mono text-[var(--color-ink)]" aria-live="polite">
          {displayEl >= 0 ? "+" : ""}
          {displayEl.toFixed(1)}° · {amText} · {solar.phaseLabel}
        </span>
      </div>

      {/* Live sky-colour swatch showing the exact sky hue produced by the current sun elevation */}
      <div
        className="mb-4 flex items-center justify-between px-4 py-2.5 text-xs transition-colors duration-300"
        style={{
          background: `linear-gradient(90deg, ${solar.palette.zenith} 0%, ${solar.palette.mid} 55%, ${solar.palette.horizon} 100%)`,
          color: "#F7F5F0",
        }}
      >
        <span className="atlas-mono text-[9.5px] [text-shadow:0_1px_6px_rgba(8,12,21,0.75)]">
          LIVE SKY SPECTRUM AT {Math.round(displayEl)}°
        </span>
        <span className="atlas-mono text-[9.5px] [text-shadow:0_1px_6px_rgba(8,12,21,0.75)]">
          {solar.phaseLabel.toUpperCase()}
        </span>
      </div>

      {/* Interactive geometric L4 diagram */}
      <svg
        ref={svgRef}
        className="mt-5 block h-auto w-full cursor-grab select-none active:cursor-grabbing"
        viewBox="0 0 600 240"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={{ touchAction: "none" }}
      >
        {/* Upper atmospheric shell arc */}
        <path
          d="M 24 205 Q 300 53 576 205"
          fill="none"
          stroke="#4E7FB3"
          strokeWidth="1.2"
          strokeDasharray="4 4"
          opacity="0.65"
        />
        {/* Shaded thin atmosphere band */}
        <path
          d="M 24 205 Q 300 53 576 205 L 576 227 Q 300 117 24 227 Z"
          fill="#DCE5EC"
          opacity="0.7"
        />
        {/* Solid Earth limb arc */}
        <path d="M 24 227 Q 300 117 576 227" fill="none" stroke="#16212C" strokeWidth="1.5" />

        {/* Quarter-arc elevation guide rail (0° horizon -> 90° zenith) */}
        <path
          d={`M ${OBS_X - ARC_RX} ${OBS_Y} A ${ARC_RX} ${ARC_RY} 0 0 1 ${OBS_X} ${OBS_Y - ARC_RY}`}
          fill="none"
          stroke="#6D5622"
          strokeWidth="0.9"
          strokeDasharray="3 4"
          opacity="0.5"
        />

        {/* Reference tick dots at 90°, 30°, 10°, 0° */}
        {[90, 30, 10, 0].map((deg) => {
          const p = rayPoint(deg);
          return (
            <circle
              key={deg}
              cx={p.x.toFixed(1)}
              cy={p.y.toFixed(1)}
              r="2.2"
              fill="#6D5622"
              opacity="0.55"
            />
          );
        })}

        {/* Observer dot at Earth limb apex */}
        <circle cx={OBS_X} cy={OBS_Y} r="4" fill="#16212C" />
        <text
          x={OBS_X}
          y="191"
          textAnchor="middle"
          fill="#4C5B6B"
          fontSize="10"
          letterSpacing="1.2"
          fontFamily="var(--font-mono)"
        >
          OBSERVER (0 M)
        </text>

        {/* Static angle labels */}
        <text x={OBS_X + 12} y="38" fill="#4C5B6B" fontSize="10" fontFamily="var(--font-mono)">
          90° ZENITH · AM 1.0×
        </text>
        <text x="34" y="160" fill="#4C5B6B" fontSize="10" fontFamily="var(--font-mono)">
          0° HORIZON · AM 38×
        </text>

        {/* Live sunbeam from draggable sun to observer */}
        <line
          x1={pt.x.toFixed(1)}
          y1={pt.y.toFixed(1)}
          x2={OBS_X}
          y2={OBS_Y}
          stroke={rayHex}
          strokeWidth="2.4"
        />

        {/* Draggable sun handle */}
        <g
          transform={`translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)})`}
          role="slider"
          tabIndex={0}
          aria-label="Solar elevation angle in scattering diagram"
          aria-valuemin={-18}
          aria-valuemax={90}
          aria-valuenow={Math.round(displayEl)}
          aria-valuetext={`${displayEl.toFixed(1)} degrees, ${amText}, ${solar.phaseLabel}`}
          onKeyDown={handleHandleKey}
          className="solar-handle cursor-grab active:cursor-grabbing"
        >
          <circle r="24" fill="transparent" />
          <circle
            className="solar-focus-ring"
            r="16"
            fill="none"
            stroke="#6D5622"
            strokeWidth="1.4"
            opacity="0"
          />
          <circle r="11" fill="none" stroke={rayHex} strokeWidth="1.2" opacity="0.7" />
          <circle r="5.5" fill={rayHex} stroke="#F7F5F0" strokeWidth="1.2" />
        </g>
      </svg>

      {/* Accessible range control + hint + reset */}
      <div className="mt-4 border-t border-[var(--color-ink)]/12 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label htmlFor="scattering-elevation" className="atlas-mono text-[var(--color-brass-ink)]">
            {scattering.hint}
          </label>
          {manualOverride ? (
            <button
              type="button"
              onClick={resetSolarToNow}
              className="atlas-mono min-h-11 border border-[var(--color-ink)]/30 px-3 py-1.5 text-[var(--color-ink)] transition-colors hover:border-[var(--color-ink)] hover:bg-[var(--color-ink)] hover:text-[var(--color-cloud)]"
            >
              Return to now
            </button>
          ) : null}
        </div>

        <input
          id="scattering-elevation"
          type="range"
          min={-18}
          max={90}
          step={0.5}
          value={displayEl}
          onChange={(e) => setSolarByElevation(Number(e.target.value))}
          className="mt-3 h-2 w-full cursor-pointer accent-[var(--color-brass-ink)]"
        />

        {/* Live Rayleigh wavelength transmittance bars (450 nm / 550 nm / 650 nm) */}
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          {bands.map((b) => (
            <div key={b.label}>
              <div className="flex items-baseline justify-between gap-2">
                <span className="atlas-mono text-[var(--color-ink-soft)]">{b.label}</span>
                <span className="font-mono text-xs tabular-nums text-[var(--color-ink)]">
                  {b.pct}%
                </span>
              </div>
              <div className="mt-1.5 h-1.5 w-full bg-[var(--color-ink)]/10">
                <div
                  className="h-full transition-[width] duration-75"
                  style={{ width: `${b.pct}%`, backgroundColor: b.color }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Interactive 4-row Air Mass reference presets */}
      <ol className="mt-6 divide-y divide-[var(--color-ink)]/12 border-t border-[var(--color-ink)]/14">
        {scattering.airMassTable.map((row) => {
          const targetDeg = PRESET_ANGLES[row.elevation] ?? 0;
          const isNear = Math.abs(displayEl - targetDeg) < 3.5;

          return (
            <li key={row.elevation}>
              <button
                type="button"
                aria-pressed={isNear}
                onClick={() => setSolarByElevation(targetDeg)}
                className={`grid min-h-11 w-full grid-cols-[3.25rem_1fr_auto] items-baseline gap-x-4 gap-y-1 py-3.5 text-left transition-colors hover:bg-[var(--color-ink)]/[0.03] ${
                  isNear ? "bg-[var(--color-ink)]/[0.04]" : ""
                }`}
              >
                <span className="flex items-center gap-2 font-mono text-xs tabular-nums text-[var(--color-ink)]">
                  <span
                    className="inline-block h-2.5 w-2.5 shrink-0"
                    style={{ backgroundColor: row.hue }}
                    aria-hidden="true"
                  />
                  {row.elevation}
                </span>
                <span>
                  <span className="block text-sm font-medium text-[var(--color-ink)]">
                    {row.label}
                  </span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-[var(--color-ink-soft)]">
                    {row.note}
                  </span>
                </span>
                <span className="text-right">
                  <span className="atlas-mono block text-[var(--color-brass-ink)]">
                    AM {row.airMass}
                  </span>
                  <span className="font-mono text-[11px] text-[var(--color-ink-soft)]">
                    {row.pathKm}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

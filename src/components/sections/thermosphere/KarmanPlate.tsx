"use client";

import { useEffect, useRef, useState } from "react";
import { landmarks, thermosphere } from "@/content/copy";
import { useBalloon } from "@/lib/balloon";
import { env } from "@/lib/env";
import { atmosphereAt } from "@/lib/isa";
import { clamp, seeded } from "@/lib/math";
import { addTick } from "@/lib/ticker";

type LensMode = "split" | "ground" | "space";

/**
 * Fig. 4 — True-Scale 0 → 100 km Atmospheric Cross-Section Plate &
 * Interactive Zero Atmospheric Scintillation Comparator.
 * - All 8 real landmarks (syncing the balloon burst entry to the visitor's hash altitude)
 *   pin interactively to their true geometric position on the 0–100 km bar.
 * - Live dual-aperture starfield eyepiece contrasts turbulent sea-level twinkling (0 km)
 *   against razor-still vacuum starlight above the 100 km Kármán line.
 */
export function KarmanPlate() {
  const balloon = useBalloon();
  const [selectedM, setSelectedM] = useState<number>(100000);
  const [lensMode, setLensMode] = useState<LensMode>("split");

  const lensBoxRef = useRef<HTMLDivElement>(null);
  const lensCanvasRef = useRef<HTMLCanvasElement>(null);
  const inViewRef = useRef(true);
  const modeRef = useRef<LensMode>(lensMode);

  useEffect(() => {
    modeRef.current = lensMode;
  }, [lensMode]);

  const resolvedLandmarks = [...landmarks]
    .map((lm) =>
      lm.m === 32000
        ? {
            ...lm,
            m: balloon.burstMetres,
            label: `${(balloon.burstMetres / 1000).toFixed(1)} km`,
            title: balloon.signed ? `${balloon.name}'s balloon burst` : lm.title,
          }
        : lm,
    )
    .sort((a, b) => b.m - a.m);

  const activeLandmark =
    resolvedLandmarks.find((lm) => lm.m === selectedM) ?? resolvedLandmarks[0];
  const activeKm = activeLandmark.m / 1000;
  const activeIsa = atmosphereAt(activeLandmark.m);
  const markerX = 12 + clamp(activeKm, 0, 100) * 4.96;

  // Live L2 Scintillation Comparator Canvas (0 km turbulent air vs 100 km still vacuum)
  useEffect(() => {
    const box = lensBoxRef.current;
    const canvas = lensCanvasRef.current;
    if (!box || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const rng = seeded(0x410085a2);
    const stars = Array.from({ length: 30 }, (_, i) => ({
      x: 0.08 + rng() * 0.84,
      y: 0.18 + rng() * 0.7,
      r: i < 4 ? 1.85 + rng() * 0.55 : 0.75 + rng() * 1.05,
      baseAlpha: i < 4 ? 0.92 : 0.42 + rng() * 0.48,
      phase: rng() * Math.PI * 2,
      freq: 5.5 + rng() * 7.5,
      jx: rng() * Math.PI * 2,
      jy: rng() * Math.PI * 2,
      warmTint: i % 5 === 0,
    }));

    let cssW = box.clientWidth || 480;
    let cssH = box.clientHeight || 156;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const drawField = (time: number) => {
      const mode = modeRef.current;
      const t = env.reduced ? 0 : time;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = "#060911";
      ctx.fillRect(0, 0, cssW, cssH);

      const renderHalf = (x0: number, width: number, turbulent: boolean) => {
        ctx.save();
        ctx.beginPath();
        ctx.rect(x0, 0, width, cssH);
        ctx.clip();

        // Subtle atmospheric haze tint on turbulent 0 km side vs pure black-slate vacuum
        if (turbulent) {
          const haze = ctx.createLinearGradient(0, 0, 0, cssH);
          haze.addColorStop(0, "rgba(26, 43, 72, 0.36)");
          haze.addColorStop(1, "rgba(18, 32, 54, 0.2)");
          ctx.fillStyle = haze;
          ctx.fillRect(x0, 0, width, cssH);
        }

        for (const s of stars) {
          const basePx = x0 + s.x * width;
          const basePy = s.y * cssH;

          if (turbulent && !env.reduced) {
            // Turbulent tropospheric air pockets refract starlight: rapid jitter + intensity flicker + chromatic fringe
            const flicker =
              0.42 +
              0.58 *
                (0.55 +
                  0.3 * Math.sin(t * s.freq + s.phase) +
                  0.15 * Math.sin(t * s.freq * 2.13 + s.jx));
            const dx = Math.sin(t * 7.2 + s.jx) * 1.15;
            const dy = Math.cos(t * 6.4 + s.jy) * 1.15;
            const px = basePx + dx;
            const py = basePy + dy;

            // Faint refractive atmospheric seeing halo on brighter stars
            if (s.r > 1.5) {
              const halo = ctx.createRadialGradient(px, py, 0.5, px, py, s.r * 3.8);
              halo.addColorStop(0, `rgba(182, 206, 238, ${(0.24 * flicker).toFixed(2)})`);
              halo.addColorStop(1, "rgba(182, 206, 238, 0)");
              ctx.fillStyle = halo;
              ctx.beginPath();
              ctx.arc(px, py, s.r * 3.8, 0, Math.PI * 2);
              ctx.fill();
            }

            ctx.fillStyle = s.warmTint
              ? `rgba(232, 205, 168, ${(s.baseAlpha * flicker).toFixed(2)})`
              : `rgba(232, 240, 250, ${(s.baseAlpha * flicker).toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(px, py, s.r * (0.85 + flicker * 0.28), 0, Math.PI * 2);
            ctx.fill();
          } else {
            // Vacuum (100 km) or reduced-motion calm pinpoint: zero jitter, zero scintillation
            ctx.fillStyle = s.warmTint
              ? `rgba(242, 232, 212, ${s.baseAlpha.toFixed(2)})`
              : `rgba(247, 245, 240, ${s.baseAlpha.toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(basePx, basePy, s.r * 0.92, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        ctx.restore();
      };

      if (mode === "split") {
        const half = cssW * 0.5;
        renderHalf(0, half, true);
        renderHalf(half, half, false);

        ctx.strokeStyle = "rgba(184, 154, 88, 0.65)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(half + 0.5, 0);
        ctx.lineTo(half + 0.5, cssH);
        ctx.stroke();
      } else if (mode === "ground") {
        renderHalf(0, cssW, true);
      } else {
        renderHalf(0, cssW, false);
      }
    };

    const resize = () => {
      const nextCssW = Math.max(220, box.clientWidth);
      const nextCssH = Math.max(120, box.clientHeight);
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      const nextW = Math.round(nextCssW * nextDpr);
      const nextH = Math.round(nextCssH * nextDpr);
      cssW = nextCssW;
      cssH = nextCssH;
      dpr = nextDpr;
      if (canvas.width !== nextW || canvas.height !== nextH) {
        canvas.width = nextW;
        canvas.height = nextH;
      }
      drawField(0);
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(box);

    const io = new IntersectionObserver(
      (entries) => {
        inViewRef.current = entries[0]?.isIntersecting ?? true;
      },
      { rootMargin: "120px 0px" },
    );
    io.observe(box);

    let lastReducedKey = "";
    const off = addTick((time) => {
      if (!inViewRef.current) return;
      if (env.reduced) {
        const key = `${modeRef.current}:${cssW}x${cssH}`;
        if (key !== lastReducedKey) {
          lastReducedKey = key;
          drawField(0);
        }
        return;
      }
      drawField(time);
    });

    return () => {
      off();
      ro.disconnect();
      io.disconnect();
    };
  }, []);

  return (
    <div className="space-y-10">
      <div className="border-t border-[var(--color-cloud)]/18 pt-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3">
          <span className="atlas-mono text-[var(--color-brass)]">
            Measured Plate · 0 → 100 km
          </span>
          <span className="atlas-mono text-[var(--color-cloud-soft)]">1.57% of R⊕</span>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-[var(--color-cloud-soft)]">
          {thermosphere.scaleCaption}
        </p>

        {/* Interactive True-Scale Proportional 0 -> 100 km Ruler (L4 SVG) */}
        <svg
          className="mt-5 block h-auto w-full"
          viewBox="0 0 520 124"
          role="img"
          aria-label={`True proportional bar of Earth's 100 km atmosphere with marker pinned at ${activeLandmark.title} (${activeLandmark.label})`}
        >
          {/* 0..100 km mapped horizontally across x=12..508 (4.96 px/km) */}
          <rect x="12" y="38" width="59.5" height="24" fill="#4E7FB3" fillOpacity="0.85" />
          <rect x="71.5" y="38" width="188.5" height="24" fill="#1A2B48" stroke="#7E86B0" strokeWidth="0.8" />
          <rect x="260" y="38" width="173.6" height="24" fill="#0F182B" stroke="#B6C2D1" strokeWidth="0.6" strokeOpacity="0.45" />
          <rect x="433.6" y="38" width="74.4" height="24" fill="#080C15" stroke="#B89A58" strokeWidth="1" />

          {/* Ozone highlight strip (20..35 km -> x=111.2..185.6) */}
          <rect x="111.2" y="38" width="74.4" height="24" fill="#7E86B0" fillOpacity="0.35" />

          {/* Subtle dots for all 8 real landmarks */}
          {resolvedLandmarks.map((lm) => {
            const lx = 12 + clamp(lm.m / 1000, 0, 100) * 4.96;
            const isSel = lm.m === activeLandmark.m;
            return (
              <circle
                key={lm.title}
                cx={lx.toFixed(1)}
                cy="50"
                r={isSel ? "4.5" : "2.4"}
                fill={isSel ? "#E2CB92" : "#F7F5F0"}
                fillOpacity={isSel ? "1" : "0.6"}
                stroke={isSel ? "#080C15" : "none"}
                strokeWidth={isSel ? "1.2" : "0"}
              />
            );
          })}

          {/* Active Landmark Vernier Pin */}
          <line
            x1={markerX.toFixed(1)}
            y1="26"
            x2={markerX.toFixed(1)}
            y2="68"
            stroke="#E2CB92"
            strokeWidth="1.4"
          />
          <polygon
            points={`${markerX.toFixed(1)},32 ${(markerX - 4).toFixed(1)},24 ${(markerX + 4).toFixed(1)},24`}
            fill="#E2CB92"
          />

          {/* Axis labels */}
          {[
            { km: 0, label: "0 km" },
            { km: 12, label: "12" },
            { km: 50, label: "50 km" },
            { km: 85, label: "85" },
            { km: 100, label: "100 km" },
          ].map((tick) => {
            const x = 12 + tick.km * 4.96;
            return (
              <g key={tick.km}>
                <line x1={x} y1="62" x2={x} y2="70" stroke="#B89A58" strokeWidth="1" />
                <text
                  x={x}
                  y="85"
                  textAnchor={tick.km === 0 ? "start" : tick.km === 100 ? "end" : "middle"}
                  fill={tick.km === 100 ? "#B89A58" : "#B6C2D1"}
                  fontSize="10"
                  fontFamily="var(--font-mono)"
                >
                  {tick.label}
                </text>
              </g>
            );
          })}

          <text x="12" y="16" fill="#DCE5EC" fontSize="9.5" fontFamily="var(--font-mono)">
            TROPO
          </text>
          <text x="158" y="16" textAnchor="middle" fill="#B6C2D1" fontSize="9.5" fontFamily="var(--font-mono)">
            STRATOSPHERE (+ O₃)
          </text>
          <text x="346" y="16" textAnchor="middle" fill="#B6C2D1" fontSize="9.5" fontFamily="var(--font-mono)">
            MESOSPHERE
          </text>
          <text x="508" y="16" textAnchor="end" fill="#B89A58" fontSize="9.5" fontFamily="var(--font-mono)">
            KÁRMÁN
          </text>
          <text x="12" y="112" fill="#B6C2D1" fontSize="9.5" fontFamily="var(--font-sans)">
            Select any benchmark below to inspect its exact position &amp; ISA air density along the 100 km span.
          </text>
        </svg>

        {/* Live selected landmark telemetry strip */}
        <div
          className="mt-4 flex flex-wrap items-baseline justify-between gap-3 border-y border-[var(--color-brass)]/35 bg-[#0A111F] px-3.5 py-2.5"
          aria-live="polite"
        >
          <span className="atlas-mono text-[var(--color-brass)]">
            {activeLandmark.title} · {activeKm.toFixed(activeKm < 10 ? 2 : 1)} km ({activeKm.toFixed(1)}% of Kármán)
          </span>
          <span className="font-mono text-xs tabular-nums text-[var(--color-cloud)]">
            {activeIsa.tempC.toFixed(1)} °C ·{" "}
            {activeIsa.pressureHpa < 0.05 ? "<0.01" : activeIsa.pressureHpa.toFixed(1)} hPa ·{" "}
            {activeIsa.densityRatio < 0.0001
              ? "<0.01%"
              : `${(activeIsa.densityRatio * 100).toFixed(activeIsa.densityRatio < 0.05 ? 2 : 1)}%`}{" "}
            air
          </span>
        </div>

        {/* Full 8-landmark interactive vertical ledger */}
        <ol className="mt-4 divide-y divide-[var(--color-cloud)]/12">
          {resolvedLandmarks.map((lm) => {
            const isSelected = lm.m === activeLandmark.m;
            return (
              <li key={lm.title}>
                <button
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedM(lm.m)}
                  className={`grid min-h-12 w-full grid-cols-[5.75rem_1fr] items-baseline gap-x-4 border-l-2 px-2.5 py-3 text-left transition-colors ${
                    isSelected
                      ? "border-[var(--color-brass)] bg-[var(--color-cloud)]/[0.06]"
                      : "border-transparent hover:bg-[var(--color-cloud)]/[0.03]"
                  }`}
                >
                  <span className="atlas-mono tabular-nums text-[var(--color-brass)]">{lm.label}</span>
                  <div>
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="text-sm font-medium text-[var(--color-cloud)]">
                        {lm.title}
                      </span>
                      <span className="atlas-mono text-[var(--color-cloud-soft)]">{lm.layer}</span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--color-cloud-soft)]">
                      {lm.note}
                    </p>
                  </div>
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      {/* Zero Atmospheric Scintillation Live Eyepiece Comparator (borderless open-void frame) */}
      <div className="border-t border-[var(--color-brass)]/50 pt-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="atlas-mono text-[var(--color-brass)]">
            Zero Atmospheric Scintillation · Above 100 km
          </span>
          <div className="flex gap-1.5">
            {(
              [
                { id: "split", label: "Split" },
                { id: "ground", label: "0 km" },
                { id: "space", label: "100 km" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={lensMode === opt.id}
                onClick={() => setLensMode(opt.id)}
                className={`atlas-mono min-h-11 border px-2.5 py-1 text-[9.5px] transition-colors ${
                  lensMode === opt.id
                    ? "border-[var(--color-brass)] bg-[var(--color-brass)]/18 text-[var(--color-cloud)]"
                    : "border-[var(--color-cloud)]/18 text-[var(--color-cloud-soft)] hover:text-[var(--color-cloud)]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div
          ref={lensBoxRef}
          className="relative mt-4 h-36 w-full overflow-hidden border border-[var(--color-cloud)]/14"
        >
          <canvas
            ref={lensCanvasRef}
            aria-label="Starlight scintillation comparator showing turbulent twinkling at 0 km sea level versus completely steady pinpoints above the 100 km Kármán line"
            className="block h-full w-full"
          />
          {lensMode !== "space" ? (
            <span className="atlas-mono pointer-events-none absolute top-2 left-2.5 text-[9px] text-[var(--color-cloud-soft)]">
              0 KM · TURBULENT AIR (TWINKLING)
            </span>
          ) : null}
          {lensMode !== "ground" ? (
            <span className="atlas-mono pointer-events-none absolute top-2 right-2.5 text-[9px] text-[var(--color-brass)]">
              100 KM · VACUUM (DEAD STILL)
            </span>
          ) : null}
        </div>

        <p className="atlas-italic mt-4 text-lg leading-relaxed text-[var(--color-cloud)]">
          {thermosphere.scintillationNote}
        </p>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { thermosphere } from "@/content/copy";
import { env } from "@/lib/env";
import { clamp, lerp, seeded } from "@/lib/math";
import { stageState } from "@/lib/stage-state";
import { addTick } from "@/lib/ticker";

const ALT_TOP_KM = 300;
const ALT_BOT_KM = 80;
const kmToNormY = (km: number) => clamp((ALT_TOP_KM - km) / (ALT_TOP_KM - ALT_BOT_KM), 0, 1);

interface KpMeta {
  scale: string;
  label: string;
  ovalLat: string;
  note: string;
}

function kpMetadata(kp: number): KpMeta {
  if (kp <= 3) {
    return {
      scale: `Kp ${kp} · Quiet`,
      label: "Polar auroral oval",
      ovalLat: "~66°–68° geomag. (Tromsø, Fairbanks)",
      note: "Calm solar wind produces pale green 557.7 nm curtains confined tightly around the Arctic and Antarctic circles.",
    };
  }
  if (kp <= 5) {
    return {
      scale: `Kp ${kp} · ${kp === 5 ? "G1 Minor" : "Active"}`,
      label: "Expanded sub-polar oval",
      ovalLat: "~58°–62° geomag. (Reykjavik, Oslo)",
      note: "Faster solar wind energises upper oxygen above 200 km, adding faint 630.0 nm crimson crowns atop the green arcs.",
    };
  }
  if (kp <= 7) {
    return {
      scale: `Kp ${kp} · ${kp === 6 ? "G2 Moderate" : "G3 Strong"}`,
      label: "Energetic storm precipitation",
      ovalLat: "~51°–55° geomag. (Edinburgh, northern US)",
      note: "High-energy electrons penetrate below 100 km, igniting sharp 427.8 nm blue-violet ionized nitrogen borders.",
    };
  }
  return {
    scale: `Kp ${kp} · ${kp === 8 ? "G4 Severe" : "G5 Extreme"}`,
    label: "Mid-latitude geomagnetic storm",
    ovalLat: "~42°–47° geomag. (Paris, Chicago, Hokkaido)",
    note: "Intense coronal mass ejection compresses Earth's magnetosphere; deep crimson 630.0 nm tops and vivid 427.8 nm lower fringes span the sky.",
  };
}

function emissionAtAltitude(km: number, kp: number): {
  index: number;
  species: string;
  wavelength: string;
  hex: string;
  lifetime: string;
  detail: string;
} {
  if (km < 100) {
    return {
      index: 2,
      species: "Ionized Nitrogen (N₂⁺)",
      wavelength: "427.8 nm",
      hex: "#8391D8",
      lifetime: "< 0.0001 s (prompt)",
      detail:
        kp >= 5
          ? "Energetic storm electrons punch down below the Kármán line, exciting dense molecular nitrogen into blue-violet lower borders."
          : "Below 100 km, nitrogen waits for higher-energy electrons — raise Kp to 5 or above to see this violet border ignite.",
    };
  }
  if (km <= 200) {
    return {
      index: 0,
      species: "Atomic Oxygen (O · ¹S → ¹D)",
      wavelength: "557.7 nm",
      hex: "#7EC8A0",
      lifetime: "~0.74 s radiative",
      detail:
        "Sweet-spot density: enough atomic oxygen for bright collisions, sparse enough for excited atoms to release 557.7 nm green photons before colliding again.",
    };
  }
  return {
    index: 1,
    species: "Atomic Oxygen (O · ¹D → ³P)",
    wavelength: "630.0 nm",
    hex: "#BD6363",
    lifetime: "~110 s forbidden",
    detail:
      "This deep crimson photon takes nearly two minutes to emit. Only above 200 km are collisions rare enough that the atom isn't quenched before glowing.",
  };
}

const KP_PRESETS = [
  { kp: 2, label: "Kp 2", tag: "Quiet" },
  { kp: 5, label: "Kp 5", tag: "G1 Minor" },
  { kp: 7, label: "Kp 7", tag: "G3 Strong" },
  { kp: 9, label: "Kp 9", tag: "G5 Extreme" },
] as const;

/**
 * Fig. 4i — Interactive Solar Wind Geomagnetic Index (`Kp 1 → Kp 9`) &
 * Particle-Collision Altitude Scanner (`85 → 300 km`).
 * Synchronizes `stageState.auroraKp` live into WebGL `SkyStage` so the entire
 * thermosphere sky backdrop breathes with the selected geomagnetic storm intensity.
 */
export function AuroraSpectrum() {
  const [kp, setKp] = useState(4);
  const [scanKm, setScanKm] = useState(145);

  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const draggingRef = useRef(false);
  const inViewRef = useRef(true);
  const stateRef = useRef({ kp: 4, scanKm: 145 });

  useEffect(() => {
    stateRef.current.kp = kp;
    stateRef.current.scanKm = scanKm;
    stageState.auroraKp = kp;
  }, [kp, scanKm]);

  // Live L2 2D Canvas: Stratified auroral curtain & precipitating solar-wind electrons (80 -> 300 km)
  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const rng = seeded(0x88a9025f);
    const ribbons = Array.from({ length: 26 }, (_, i) => ({
      xNorm: 0.08 + (i / 25) * 0.84,
      phase: rng() * Math.PI * 2,
      freq: 0.55 + rng() * 0.75,
      width: 14 + rng() * 20,
      amp: 0.55 + rng() * 0.45,
    }));
    const electrons = Array.from({ length: 20 }, () => ({
      xNorm: 0.14 + rng() * 0.72,
      km: 90 + rng() * 210,
      speedKmS: 48 + rng() * 68,
      depthBonus: rng(), // only high-energy ones reach below 100 km when Kp >= 5
    }));

    let cssW = stage.clientWidth || 480;
    let cssH = stage.clientHeight || 290;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const kmToY = (km: number) => lerp(18, cssH - 18, kmToNormY(km));

    const drawFrame = (time: number, dt: number) => {
      const { kp: curKp, scanKm: curScan } = stateRef.current;
      const kpNorm = clamp((curKp - 1) / 8, 0, 1);
      const t = env.reduced ? 0 : time;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);
      ctx.fillStyle = "rgba(6, 10, 19, 0.28)";
      ctx.fillRect(0, 0, cssW, cssH);

      const y300 = kmToY(300);
      const y200 = kmToY(200);
      const y100 = kmToY(100);
      const y80 = kmToY(80);

      // Vertical auroral curtain columns obeying true atomic emission stratification
      const redStrength = clamp((curKp - 2) / 7, 0.08, 1);
      const greenStrength = 0.34 + kpNorm * 0.66;
      const violetStrength = clamp((curKp - 4.2) / 4.8, 0, 1);

      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (const rib of ribbons) {
        const sway = Math.sin(t * rib.freq + rib.phase) * (8 + kpNorm * 14);
        const cx = rib.xNorm * cssW + sway;
        const pulse = (0.55 + 0.45 * Math.sin(t * (rib.freq * 1.4) + rib.phase)) * rib.amp;

        // Vertical gradient spanning 300 km (crimson) -> 150 km (green) -> 92 km (violet hem)
        const grad = ctx.createLinearGradient(cx, y300, cx, y80);
        grad.addColorStop(0, "rgba(189, 99, 99, 0)");
        grad.addColorStop(0.24, `rgba(189, 99, 99, ${(0.24 * redStrength * pulse).toFixed(3)})`);
        grad.addColorStop(0.48, `rgba(126, 200, 160, ${(0.34 * greenStrength * pulse).toFixed(3)})`);
        grad.addColorStop(0.76, `rgba(126, 200, 160, ${(0.42 * greenStrength * pulse).toFixed(3)})`);
        grad.addColorStop(0.89, `rgba(131, 145, 216, ${(0.44 * violetStrength * pulse).toFixed(3)})`);
        grad.addColorStop(1, "rgba(131, 145, 216, 0)");

        ctx.fillStyle = grad;
        ctx.fillRect(cx - rib.width * 0.5, y300, rib.width, y80 - y300);
      }
      ctx.restore();

      // Descending solar-wind electrons along near-vertical geomagnetic field lines
      if (!env.reduced) {
        const activeCount = Math.round(6 + kpNorm * 14);
        ctx.save();
        for (let i = 0; i < activeCount; i++) {
          const e = electrons[i];
          const minKm = curKp >= 5 && e.depthBonus > 0.45 ? 86 : 108;
          e.km -= e.speedKmS * (0.65 + kpNorm * 0.7) * dt;
          if (e.km < minKm) {
            e.km = 300;
          }
          const px = e.xNorm * cssW;
          const py = kmToY(e.km);
          const col =
            e.km > 200
              ? "rgba(189, 99, 99, 0.72)"
              : e.km >= 100
                ? "rgba(126, 200, 160, 0.8)"
                : "rgba(131, 145, 216, 0.85)";
          ctx.strokeStyle = col;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(px, py - 10);
          ctx.lineTo(px, py);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Altitude boundary guides: 200 km (O red threshold) & 100 km (Kármán / N2+ border)
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = "rgba(189, 99, 99, 0.45)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(46, y200);
      ctx.lineTo(cssW - 12, y200);
      ctx.stroke();

      ctx.strokeStyle = "rgba(184, 154, 88, 0.65)";
      ctx.beginPath();
      ctx.moveTo(46, y100);
      ctx.lineTo(cssW - 12, y100);
      ctx.stroke();

      // Active draggable particle-collision altitude scanner line
      const yScan = kmToY(curScan);
      ctx.setLineDash([]);
      ctx.strokeStyle = "rgba(226, 203, 146, 0.9)";
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(46, yScan);
      ctx.lineTo(cssW - 10, yScan);
      ctx.stroke();

      ctx.fillStyle = "#E2CB92";
      ctx.beginPath();
      ctx.arc(cssW - 12, yScan, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const resize = () => {
      const nextCssW = Math.max(220, stage.clientWidth);
      const nextCssH = Math.max(200, stage.clientHeight);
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
      drawFrame(0, 0);
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(stage);

    const io = new IntersectionObserver(
      (entries) => {
        inViewRef.current = entries[0]?.isIntersecting ?? true;
      },
      { rootMargin: "120px 0px" },
    );
    io.observe(stage);

    let lastReducedKey = "";
    const off = addTick((time, dt) => {
      if (!inViewRef.current) return;
      if (env.reduced) {
        const key = `${stateRef.current.kp}:${stateRef.current.scanKm}:${cssW}x${cssH}`;
        if (key !== lastReducedKey) {
          lastReducedKey = key;
          drawFrame(0, 0);
        }
        return;
      }
      drawFrame(time, dt);
    });

    return () => {
      off();
      ro.disconnect();
      io.disconnect();
    };
  }, []);

  const updateScanFromClientY = (clientY: number) => {
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const norm = clamp((clientY - rect.top - 18) / Math.max(1, rect.height - 36), 0, 1);
    const km = Math.round(clamp(lerp(ALT_TOP_KM, ALT_BOT_KM, norm), 85, 295));
    setScanKm(km);
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateScanFromClientY(e.clientY);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    updateScanFromClientY(e.clientY);
  };

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleScanKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 20 : 5;
    if (e.key === "ArrowUp" || e.key === "ArrowRight") {
      e.preventDefault();
      setScanKm((v) => clamp(v + step, 85, 295));
    } else if (e.key === "ArrowDown" || e.key === "ArrowLeft") {
      e.preventDefault();
      setScanKm((v) => clamp(v - step, 85, 295));
    } else if (e.key === "Home") {
      e.preventDefault();
      setScanKm(85);
    } else if (e.key === "End") {
      e.preventDefault();
      setScanKm(295);
    }
  };

  const kpInfo = kpMetadata(kp);
  const scanInfo = emissionAtAltitude(scanKm, kp);

  return (
    <div className="space-y-8">
      {/* Open-Void Interactive Aurora Emission Curtain & Kp Control (lets WebGL aurora shine through!) */}
      <div className="border-t border-[var(--color-cloud)]/18 pt-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3">
          <span className="atlas-mono text-[var(--color-brass)]">
            Solar Wind &amp; Emission Altitude (80 → 300 km)
          </span>
          <span className="atlas-mono tabular-nums text-[var(--color-cloud-soft)]" aria-live="polite">
            {kpInfo.scale.toUpperCase()} · SCAN {scanKm} KM
          </span>
        </div>

        {/* Draggable Altitude Collision Scanner Stage */}
        <div
          ref={stageRef}
          role="slider"
          tabIndex={0}
          aria-label="Drag vertically to scan auroral particle collision altitude from 85 to 295 kilometres"
          aria-valuemin={85}
          aria-valuemax={295}
          aria-valuenow={scanKm}
          aria-valuetext={`${scanKm} kilometres, ${scanInfo.species} ${scanInfo.wavelength}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onKeyDown={handleScanKeyDown}
          style={{ touchAction: "none" }}
          className="relative mt-2 h-64 w-full cursor-ns-resize overflow-hidden border-y border-[var(--color-cloud)]/14 select-none sm:h-72"
        >
          <canvas
            ref={canvasRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full"
          />

          {/* Altitude tick labels */}
          {[
            { km: 280, label: "280k" },
            { km: 200, label: "200k" },
            { km: 100, label: "100k" },
          ].map((tick) => (
            <span
              key={tick.km}
              aria-hidden="true"
              style={{ top: `${lerp(7, 93, kmToNormY(tick.km)).toFixed(1)}%` }}
              className={`pointer-events-none absolute left-1.5 -translate-y-1/2 font-mono text-[9.5px] tabular-nums ${
                tick.km === 100 ? "text-[var(--color-brass)]" : "text-[var(--color-cloud-soft)]/80"
              }`}
            >
              {tick.label}
            </span>
          ))}

          {/* Spectral region micro-callouts */}
          <span
            aria-hidden="true"
            className="atlas-mono pointer-events-none absolute top-2 right-3 text-[9px] text-[#BD6363]"
          >
            O · 630.0 NM (&gt;200 KM)
          </span>
          <span
            aria-hidden="true"
            style={{ top: "54%" }}
            className="atlas-mono pointer-events-none absolute right-3 -translate-y-1/2 text-[9px] text-[#7EC8A0]"
          >
            O · 557.7 NM (100–200 KM)
          </span>
          <span
            aria-hidden="true"
            className="atlas-mono pointer-events-none absolute right-3 bottom-2 text-[9px] text-[#8391D8]"
          >
            N₂⁺ · 427.8 NM (&lt;100 KM · KP ≥ 5)
          </span>
        </div>

        {/* Geomagnetic Kp 1..9 Slider + 4 NOAA Presets */}
        <div className="mt-4 border-t border-[var(--color-cloud)]/12 pt-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <label htmlFor="aurora-kp-slider" className="atlas-mono text-[var(--color-brass)]">
              Geomagnetic Storm Index (Kp 1 → Kp 9)
            </label>
            <span className="atlas-mono tabular-nums text-[var(--color-cloud)]">
              {kpInfo.scale}
            </span>
          </div>

          <input
            id="aurora-kp-slider"
            type="range"
            min={1}
            max={9}
            step={1}
            value={kp}
            onChange={(e) => setKp(Number(e.target.value))}
            className="mt-2.5 h-2 w-full cursor-pointer appearance-none bg-[var(--color-cloud)]/20 accent-[var(--color-aurora-g)]"
          />

          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {KP_PRESETS.map((p) => {
              const active = kp === p.kp;
              return (
                <button
                  key={p.kp}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setKp(p.kp)}
                  className={`min-h-11 border px-2.5 py-1.5 text-left transition-colors ${
                    active
                      ? "border-[var(--color-aurora-g)] bg-[var(--color-aurora-g)]/14 text-[var(--color-cloud)]"
                      : "border-[var(--color-cloud)]/16 text-[var(--color-cloud-soft)] hover:border-[var(--color-cloud)]/45 hover:text-[var(--color-cloud)]"
                  }`}
                >
                  <span className="atlas-mono block text-[10px]">{p.label}</span>
                  <span className="mt-0.5 block font-mono text-[9.5px] opacity-80">{p.tag}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-4 border-l-2 border-[var(--color-aurora-g)]/70 pl-3.5" aria-live="polite">
            <p className="atlas-mono text-[var(--color-cloud)]">
              {kpInfo.label} · {kpInfo.ovalLat}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--color-cloud-soft)]">
              {kpInfo.note}
            </p>
          </div>
        </div>

        {/* Active Collision Altitude Scanner Readout */}
        <div
          className="mt-4 border-t border-[var(--color-cloud)]/12 pt-4"
          aria-live="polite"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="flex items-center gap-2 font-mono text-xs text-[var(--color-cloud)]">
              <span
                className="inline-block h-2.5 w-4 shrink-0"
                style={{ backgroundColor: scanInfo.hex }}
                aria-hidden="true"
              />
              SCAN {scanKm} KM · {scanInfo.species} ({scanInfo.wavelength})
            </span>
            <span className="atlas-mono text-[9.5px] text-[var(--color-brass)]">
              {scanInfo.lifetime}
            </span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--color-cloud-soft)]">
            {scanInfo.detail}
          </p>
        </div>
      </div>

      {/* Interactive 3 Quantum Emission Line Cards (clicking snaps altitude scanner) */}
      <ol className="divide-y divide-[var(--color-cloud)]/14 border-y border-[var(--color-cloud)]/16">
        {thermosphere.aurora.lines.map((line, idx) => {
          const isActive = scanInfo.index === idx;
          const jumpToLine = () => {
            if (idx === 0) setScanKm(145);
            else if (idx === 1) {
              setScanKm(245);
              if (kp < 4) setKp(5);
            } else {
              setScanKm(94);
              if (kp < 5) setKp(7);
            }
          };

          return (
            <li key={line.wavelength}>
              <button
                type="button"
                aria-pressed={isActive}
                onClick={jumpToLine}
                className={`block w-full border-l-2 px-3 py-4 text-left transition-colors ${
                  isActive
                    ? "border-[var(--color-brass)] bg-[var(--color-cloud)]/[0.06]"
                    : "border-transparent hover:bg-[var(--color-cloud)]/[0.03]"
                }`}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="flex items-center gap-3">
                    <span
                      className="inline-block h-3 w-6 shrink-0"
                      style={{ backgroundColor: line.hex }}
                      aria-hidden="true"
                    />
                    <span className="font-mono text-sm tabular-nums text-[var(--color-cloud)]">
                      {line.wavelength}
                    </span>
                  </span>
                  <span className="atlas-mono text-[var(--color-cloud-soft)]">{line.altitude}</span>
                </div>
                <p className="atlas-mono mt-2 text-[var(--color-brass)]">{line.species}</p>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--color-cloud-soft)] sm:text-sm">
                  {line.note}
                </p>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

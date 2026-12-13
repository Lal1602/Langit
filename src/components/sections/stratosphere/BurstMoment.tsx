"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { stratosphere } from "@/content/copy";
import { triggerBurstSound } from "@/lib/audio";
import { axis } from "@/lib/axis";
import { formatMissionClock, useBalloon } from "@/lib/balloon";
import { env } from "@/lib/env";
import { atmosphereAt } from "@/lib/isa";
import { seeded } from "@/lib/math";
import { addTick } from "@/lib/ticker";

interface LatexShard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  w: number;
  h: number;
  alpha: number;
}

/**
 * Signature Moment inside 06 · Stratosfer: Silent Stratospheric Balloon Burst.
 * - Fires automatically when the visitor's scroll crosses their deterministic hash
 *   burst altitude (29.4–34.8 km), and offers an explicit Replay/Reset control.
 * - Renders a delicate 2D Canvas radial latex-ribbon & thin-air pressure halo burst,
 *   plays a subtle muffled low-pass transient via lib/audio.ts if sound is ON,
 *   and unfurls `/assets/companion/radiosonde-chute.png`.
 */
export function BurstMoment() {
  const profile = useBalloon();
  const [burstState, setBurstState] = useState<"tension" | "burst">("tension");

  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<"tension" | "burst">("tension");
  const autoFiredRef = useRef(false);
  const animRef = useRef<{
    active: boolean;
    elapsed: number;
    shards: LatexShard[];
  }>({ active: false, elapsed: 0, shards: [] });

  const fireBurst = useCallback((withSound: boolean) => {
    stateRef.current = "burst";
    setBurstState("burst");

    if (withSound) triggerBurstSound();

    if (env.reduced) return;

    const stage = stageRef.current;
    const cx = (stage?.clientWidth ?? 360) * 0.5;
    const cy = (stage?.clientHeight ?? 260) * 0.42;
    const rng = seeded((Date.now() & 0xffff) ^ 0x51a7);
    const shards: LatexShard[] = Array.from({ length: 28 }, (_, i) => {
      const angle = (i / 28) * Math.PI * 2 + (rng() - 0.5) * 0.25;
      const speed = 55 + rng() * 145;
      return {
        x: cx + Math.cos(angle) * (10 + rng() * 18),
        y: cy + Math.sin(angle) * (10 + rng() * 18),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 18,
        rot: rng() * Math.PI * 2,
        vrot: (rng() - 0.5) * 6.5,
        w: 5 + rng() * 9,
        h: 2 + rng() * 3.5,
        alpha: 0.88,
      };
    });

    animRef.current = { active: true, elapsed: 0, shards };
  }, []);

  const resetTension = useCallback(() => {
    stateRef.current = "tension";
    setBurstState("tension");
    animRef.current.active = false;
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext("2d");
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let cssW = stage.clientWidth || 360;
    let cssH = stage.clientHeight || 260;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      cssW = Math.max(200, stage.clientWidth);
      cssH = Math.max(180, stage.clientHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(stage);

    const off = addTick((_time, dt) => {
      // Auto-trigger cleanly once as visitor ascends across their personal burst altitude.
      const alt = axis.altitudeMetres;
      if (alt >= profile.burstMetres && !autoFiredRef.current) {
        autoFiredRef.current = true;
        fireBurst(true);
      } else if (alt < profile.burstMetres - 6000 && autoFiredRef.current) {
        autoFiredRef.current = false;
        if (stateRef.current === "burst") {
          resetTension();
        }
      }

      const anim = animRef.current;
      if (!anim.active) return;

      anim.elapsed += dt;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);

      const cx = cssW * 0.5;
      const cy = cssH * 0.42;

      // Soft pale-ivory thin-air expansion pressure halo (fades within 0.65 s)
      if (anim.elapsed < 0.7) {
        const p = anim.elapsed / 0.7;
        const r = 24 + (1 - Math.pow(1 - p, 3)) * 125;
        ctx.save();
        ctx.strokeStyle = `rgba(247, 245, 240, ${((1 - p) * 0.55).toFixed(3)})`;
        ctx.lineWidth = 1.6 * (1 - p * 0.6);
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();

        // Secondary delicate brass shock tick ring
        ctx.strokeStyle = `rgba(217, 138, 100, ${((1 - p) * 0.35).toFixed(3)})`;
        ctx.setLineDash([4, 6]);
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.72, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Delicate cream-latex shredded petals drifting slowly in ultra-thin ~7 hPa air
      let anyAlive = anim.elapsed < 0.7;
      for (const sh of anim.shards) {
        sh.x += sh.vx * dt;
        sh.y += sh.vy * dt;
        // Very light aerodynamic drag + gentle gravity pull
        sh.vx *= Math.pow(0.28, dt);
        sh.vy = sh.vy * Math.pow(0.32, dt) + 22 * dt;
        sh.rot += sh.vrot * dt;
        sh.alpha = Math.max(0, sh.alpha - dt * 0.55);

        if (sh.alpha > 0.015) {
          anyAlive = true;
          ctx.save();
          ctx.translate(sh.x, sh.y);
          ctx.rotate(sh.rot);
          ctx.fillStyle = `rgba(242, 239, 233, ${sh.alpha.toFixed(3)})`;
          ctx.fillRect(-sh.w * 0.5, -sh.h * 0.5, sh.w, sh.h);
          ctx.restore();
        }
      }

      if (!anyAlive || anim.elapsed > 2.2) {
        anim.active = false;
        ctx.clearRect(0, 0, cssW, cssH);
      }
    });

    return () => {
      off();
      ro.disconnect();
    };
  }, [profile.burstMetres, fireBurst, resetTension]);

  const burstKm = (profile.burstMetres / 1000).toFixed(1);
  const burstIsa = atmosphereAt(profile.burstMetres);
  const tagName = profile.signed ? profile.name : "Langit";

  return (
    <div
      className="mt-20 border-y border-[var(--color-twilight)]/45 py-12"
      data-ascent-frame=""
      data-burst-state={burstState}
    >
      <div className="atlas-grid items-center gap-y-10">
        {/* Left: Editorial headline, personalized burst telemetry, and Replay button */}
        <div className="col-span-12 lg:col-span-6">
          <p className="atlas-mono text-[var(--color-twilight)]">
            {stratosphere.burst.kicker} · {tagName.toUpperCase()} AT {burstKm} KM
          </p>
          <h3 className="atlas-italic mt-3 text-[clamp(2rem,3.6vw,3.15rem)] leading-[1.02] text-[var(--color-cloud)]">
            {stratosphere.burst.title}
          </h3>
          <p className="atlas-lede mt-5 text-[var(--color-cloud-soft)]">{stratosphere.burst.body}</p>

          <dl className="mt-6 grid grid-cols-3 gap-4 border-t border-[var(--color-cloud)]/14 pt-4">
            <div>
              <dt className="atlas-mono text-[9.5px] text-[var(--color-cloud-soft)]">Burst Altitude</dt>
              <dd className="mt-1 font-mono text-sm tabular-nums text-[var(--color-twilight)]">
                {burstKm} km
              </dd>
            </div>
            <div>
              <dt className="atlas-mono text-[9.5px] text-[var(--color-cloud-soft)]">Peak Stretch</dt>
              <dd className="mt-1 font-mono text-sm tabular-nums text-[var(--color-cloud)]">
                {profile.peakDiameterRatio.toFixed(2)}× · {burstIsa.pressureHpa.toFixed(1)} hPa
              </dd>
            </div>
            <div>
              <dt className="atlas-mono text-[9.5px] text-[var(--color-cloud-soft)]">Mission Time</dt>
              <dd className="mt-1 font-mono text-sm tabular-nums text-[var(--color-cloud)]">
                {formatMissionClock(profile.burstSeconds)}
              </dd>
            </div>
          </dl>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                resetTension();
                window.setTimeout(() => fireBurst(true), 70);
              }}
              className="atlas-mono min-h-11 border border-[var(--color-twilight)] bg-[var(--color-twilight)]/15 px-4 py-2 text-[var(--color-cloud)] transition-colors hover:bg-[var(--color-twilight)]/28"
            >
              {burstState === "burst" ? "Replay burst" : "Trigger burst"}
            </button>
            {burstState === "burst" ? (
              <button
                type="button"
                onClick={resetTension}
                className="atlas-mono min-h-11 border border-[var(--color-cloud)]/24 px-4 py-2 text-[var(--color-cloud-soft)] transition-colors hover:border-[var(--color-cloud)]/60 hover:text-[var(--color-cloud)]"
              >
                Inspect pre-burst tension
              </button>
            ) : null}
          </div>
        </div>

        {/* Right: Open-Space Burst Stage (zero black box — balloon bursts directly in live stratospheric blue!) */}
        <div className="col-span-12 lg:col-span-5 lg:col-start-8" data-tilt-3d="">
          <div
            ref={stageRef}
            className="relative flex h-[320px] flex-col items-center justify-center overflow-visible p-6"
          >
            {/* Delicate brass horizon crosshair ticks (no box walls) */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-10 top-1/2 h-px border-t border-dashed border-[var(--color-cloud)]/16"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-10 left-1/2 w-px border-l border-dashed border-[var(--color-cloud)]/16"
            />

            {/* Status micro-label */}
            <span
              className="atlas-mono absolute top-1 left-0 text-[10px] text-[var(--color-brass)]"
              aria-live="polite"
            >
              {burstState === "burst"
                ? `BURST LOCKED · ${burstKm} KM · CHUTE OPEN`
                : `LATEX PEAK TENSION · ${profile.peakDiameterRatio.toFixed(2)}×`}
            </span>

            {/* Pre-burst stretched balloon floating in open sky */}
            <div
              className={`transition-all duration-300 ${
                burstState === "tension" ? "scale-100 opacity-100" : "pointer-events-none scale-125 opacity-0"
              }`}
            >
              <Image
                src="/assets/companion/balloon-full.png"
                alt="Weather balloon stretched to peak stratospheric tension before burst"
                width={480}
                height={720}
                unoptimized
                className="h-56 w-auto object-contain drop-shadow-[0_18px_40px_rgba(8,12,21,0.5)]"
              />
            </div>

            {/* Post-burst deployed recovery parachute floating freely */}
            <div
              className={`absolute inset-0 flex items-center justify-center transition-all duration-500 ${
                burstState === "burst" ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0"
              }`}
            >
              <Image
                src="/assets/companion/radiosonde-chute.png"
                alt="Recovered radiosonde descending beneath its deployed terracotta parachute"
                width={520}
                height={420}
                unoptimized
                className="h-48 w-auto object-contain drop-shadow-[0_18px_40px_rgba(8,12,21,0.5)]"
              />
            </div>

            {/* 2D Canvas radial burst ribbon & shock-halo overlay */}
            <canvas
              ref={canvasRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full"
            />

            <span className="atlas-mono absolute right-0 bottom-1 text-[9.5px] text-[var(--color-cloud-soft)]">
              {burstIsa.pressureHpa.toFixed(1)} HPA · {(burstIsa.densityRatio * 100).toFixed(2)}% SEA-LEVEL AIR
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

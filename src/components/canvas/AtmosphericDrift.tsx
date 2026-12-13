"use client";

import { useEffect, useRef } from "react";
import { axis } from "@/lib/axis";
import { byTier, env, initEnv } from "@/lib/env";
import { clamp, lerp, seeded, smoothstep } from "@/lib/math";
import { scroll } from "@/lib/scroll";
import { getSkyState } from "@/lib/sky-store";
import { stageState } from "@/lib/stage-state";
import { addTick } from "@/lib/ticker";

interface DriftMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  len: number;
  alpha: number;
  phase: number;
}

/**
 * Altitude-aware ambient atmospheric particle & wispy drift overlay (`fixed z-[5]`):
 * - Zero draw calls on opaque rag-paper zones (02 · Cahaya, 03 · Padang, 09 · Kembali)
 *   or while SkyPreloader holds the stage, and fully disabled under `?motion=reduce`.
 * - Adapts physically across the 0 -> 100 km ascent:
 *   * 01 · Sekarang: sunlit surface wind motes drifting along live wind vector
 *   * 05 · Troposfer (2–12 km): soft downward-gliding cloud mist streaks (upward ascent cue)
 *   * 06 · Stratosfer (12–50 km): sparse violet-silver high-altitude ozone motes
 *   * 07 · Mesosfer (50–85 km): faint noctilucent ice dust tapering out before 88 km vacuum
 */
export function AtmosphericDrift() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    initEnv();
    if (env.reduced) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const count = byTier(42, 26, 14);
    const rng = seeded(0x2026a71a);
    const motes: DriftMote[] = Array.from({ length: count }, () => ({
      x: rng(),
      y: rng(),
      vx: 0.008 + rng() * 0.018,
      vy: 0.012 + rng() * 0.025,
      size: 0.9 + rng() * 1.9,
      len: 14 + rng() * 34,
      alpha: 0.16 + rng() * 0.34,
      phase: rng() * Math.PI * 2,
    }));

    let w = window.innerWidth;
    let h = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, byTier(1.5, 1.25, 1));

    const resize = () => {
      w = Math.max(1, window.innerWidth);
      h = Math.max(1, window.innerHeight);
      dpr = Math.min(window.devicePixelRatio || 1, byTier(1.5, 1.25, 1));
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    };
    resize();
    window.addEventListener("resize", resize);

    let cleared = true;

    const off = addTick((time, dt) => {
      const atm = axis.atmosphere;
      const alt = axis.altitudeMetres;
      // Zero draws on opaque rag paper, pinned release (which has its own dedicated rush canvas),
      // preloader hold, or vacuum above 88 km (stars hold still).
      const active =
        !stageState.held &&
        (atm === "sky" || atm === "troposphere" || atm === "stratosphere" || atm === "mesosphere") &&
        alt < 88000;

      if (!active) {
        if (!cleared) {
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          cleared = true;
        }
        return;
      }

      cleared = false;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const weather = getSkyState().weather.data;
      const windRad = ((weather.windDeg + 180) * Math.PI) / 180;
      const windMag = clamp(weather.windKmh / 28, 0.3, 1.8);
      const scrollDrift = clamp(scroll.velocity * 0.0022, -0.35, 0.45);

      const isHero = atm === "sky";
      const isTropo = atm === "troposphere";
      const isStrato = atm === "stratosphere";
      const vacuumFade = 1 - smoothstep(72000, 88000, alt);

      for (let i = 0; i < motes.length; i++) {
        const m = motes[i];
        // Higher layers use progressively fewer active motes to communicate thinning air.
        if (isStrato && i > count * 0.58) continue;
        if (atm === "mesosphere" && i > count * 0.35) continue;

        const dirX = isHero
          ? Math.sin(windRad) * windMag * m.vx * 1.4
          : isTropo
            ? m.vx * 1.1
            : m.vx * 0.38;
        const dirY = isHero
          ? -Math.cos(windRad) * windMag * 0.004 + scrollDrift * 0.25
          : isTropo
            ? m.vy * 0.55 + Math.max(0, scrollDrift) * 0.85
            : m.vy * 0.2 + Math.max(0, scrollDrift) * 0.4;

        m.x = (m.x + dirX * dt + 1) % 1;
        m.y = (m.y + dirY * dt + 1) % 1;

        const px = m.x * w;
        const py = m.y * h;
        const shimmer = 0.65 + 0.35 * Math.sin(time * 1.3 + m.phase);
        const alpha = m.alpha * shimmer * vacuumFade;

        if (isTropo && i % 3 === 0) {
          // Soft horizontal moisture streak gliding past during tropospheric ascent
          ctx.strokeStyle = `rgba(220, 229, 236, ${(alpha * 0.45).toFixed(3)})`;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(px - m.len * 0.5, py);
          ctx.lineTo(px + m.len * 0.5, py);
          ctx.stroke();
        } else if (isStrato) {
          // Delicate ozone-tinted & pale silver high-altitude motes
          const useOzone = i % 3 === 0;
          ctx.fillStyle = useOzone
            ? `rgba(126, 134, 176, ${(alpha * 0.72).toFixed(3)})`
            : `rgba(247, 245, 240, ${(alpha * 0.45).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(px, py, lerp(0.8, 1.6, m.size / 2.8), 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Hero wind dust / mesospheric noctilucent silver ice specks
          ctx.fillStyle =
            atm === "mesosphere"
              ? `rgba(220, 229, 236, ${(alpha * 0.52).toFixed(3)})`
              : `rgba(247, 245, 240, ${(alpha * 0.42).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(px, py, m.size * 0.75, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    });

    return () => {
      off();
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[5] h-lvh w-full"
    />
  );
}

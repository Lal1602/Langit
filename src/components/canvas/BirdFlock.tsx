"use client";

import { useEffect, useRef } from "react";
import { env, initEnv } from "@/lib/env";
import { clamp, seeded } from "@/lib/math";
import { pointer } from "@/lib/pointer";
import { getSkyState } from "@/lib/sky-store";
import { tickWhileVisible } from "@/lib/ticker";

interface Bird {
  x: number;
  y: number;
  vx: number;
  vy: number;
  wingPhase: number;
  wingFreq: number;
  span: number;
  alpha: number;
  flockIdx: number;
}

/**
 * Sky's living counterpart to Pasang's FishSchool: delicate distant flocks of
 * high-gliding swifts/shorebirds wheeling across the sunlit sky in 01 · Sekarang
 * and lifting gently past in 04 · Lepas, parting gracefully from the cursor.
 * Runs exclusively via tickWhileVisible (zero extra rAF loops; silent in reduced motion).
 */
export function BirdFlock({
  tone = "auto",
  count = 13,
  className = "",
}: {
  tone?: "auto" | "light" | "dark";
  count?: number;
  className?: string;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    initEnv();
    if (env.reduced) return;
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const rand = seeded(0x28c4a19);
    const flocks = [
      { cx: 0.24, cy: 0.24, dir: 1 },
      { cx: 0.72, cy: 0.34, dir: -1 },
    ];

    const birds: Bird[] = Array.from({ length: count }, (_, i) => {
      const fIdx = i < Math.ceil(count * 0.58) ? 0 : 1;
      const fl = flocks[fIdx];
      return {
        x: fl.cx + (rand() - 0.5) * 0.18,
        y: fl.cy + (rand() - 0.5) * 0.11,
        vx: fl.dir * (0.018 + rand() * 0.012),
        vy: (rand() - 0.5) * 0.004,
        wingPhase: rand() * Math.PI * 2,
        wingFreq: 4.4 + rand() * 2.2,
        span: 5.5 + rand() * 4.5,
        alpha: 0.32 + rand() * 0.32,
        flockIdx: fIdx,
      };
    });

    let cw = host.clientWidth || 1200;
    let ch = host.clientHeight || 720;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      cw = Math.max(1, host.clientWidth);
      ch = Math.max(1, host.clientHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const pw = Math.round(cw * dpr);
      const ph = Math.round(ch * dpr);
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw;
        canvas.height = ph;
      }
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(host);

    const stop = tickWhileVisible(
      host,
      (time, dt) => {
        const snap = getSkyState();
        const windBoost = clamp(snap.weather.data.windKmh / 24, 0.55, 1.8);
        const dayVis = tone === "auto" ? clamp((snap.solar.elevationDeg + 8) / 16, 0.16, 1) : 1;

        const rect = host.getBoundingClientRect();
        const ptrX = pointer.active ? (pointer.x - rect.left) / Math.max(1, rect.width) : -9;
        const ptrY = pointer.active ? (pointer.y - rect.top) / Math.max(1, rect.height) : -9;

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, cw, ch);

        const ink =
          tone === "dark"
            ? "22, 33, 44"
            : tone === "light"
              ? "247, 245, 240"
              : snap.solar.palette.daypart === "night"
                ? "220, 229, 236"
                : "22, 33, 44";

        for (const b of birds) {
          // Gentle aerodynamic avoidance around cursor
          const dx = b.x - ptrX;
          const dy = b.y - ptrY;
          const dist2 = dx * dx + dy * dy;
          if (dist2 < 0.016 && dist2 > 1e-6) {
            const dist = Math.sqrt(dist2);
            const push = (0.125 - dist) * 0.42;
            b.vx += (dx / dist) * push * dt;
            b.vy += (dy / dist) * push * dt;
          }

          // Smooth return toward cruising flock speed
          const baseDir = flocks[b.flockIdx].dir;
          const targetVx = baseDir * 0.022 * windBoost;
          b.vx += (targetVx - b.vx) * Math.min(1, dt * 1.4);
          b.vy += (Math.sin(time * 0.65 + b.wingPhase) * 0.004 - b.vy) * Math.min(1, dt * 1.8);

          b.x += b.vx * dt;
          b.y += b.vy * dt;

          if (b.x > 1.08) b.x = -0.08;
          if (b.x < -0.08) b.x = 1.08;
          if (b.y < 0.08) b.y = 0.08;
          if (b.y > 0.62) b.y = 0.62;

          const px = b.x * cw;
          const py = b.y * ch;
          const flap = Math.sin(time * b.wingFreq + b.wingPhase);
          const wingY = flap * b.span * 0.44;
          const half = b.span;

          ctx.save();
          ctx.translate(px, py);
          if (b.vx < 0) ctx.scale(-1, 1);
          ctx.strokeStyle = `rgba(${ink}, ${(b.alpha * dayVis).toFixed(3)})`;
          ctx.lineWidth = 1.25;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(-half, wingY);
          ctx.quadraticCurveTo(-half * 0.42, -b.span * 0.28 + wingY * 0.2, 0, 0);
          ctx.quadraticCurveTo(half * 0.42, -b.span * 0.28 + wingY * 0.2, half, wingY);
          ctx.stroke();
          ctx.restore();
        }
      },
      "15% 0px",
    );

    return () => {
      stop();
      ro.disconnect();
    };
  }, [tone, count]);

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 z-[2] overflow-hidden ${className}`}
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  );
}

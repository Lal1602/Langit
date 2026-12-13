"use client";

import { useEffect, useRef } from "react";
import { byTier, env, initEnv } from "@/lib/env";
import { clamp, damp, seeded, smoothstep } from "@/lib/math";
import { pointer } from "@/lib/pointer";
import { scroll } from "@/lib/scroll";
import { getSkyState } from "@/lib/sky-store";
import { tickWhileVisible } from "@/lib/ticker";

interface AirMote {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  depth: number;
  phase: number;
  alpha: number;
}

interface NearBird {
  x: number;
  y: number;
  speed: number;
  wingSpan: number;
  flapRate: number;
  flapPhase: number;
  depth: number;
}

/**
 * Subtle foreground depth accent for 01 · Sekarang (z-[15], pointer-events-none):
 * Floating sunlit/moonlit airborne dust motes & 3 distant/near gliding birds,
 * keeping monumental "Langit" razor-sharp in front of the 3D raymarched cumulus peaks.
 */
export function ForegroundAtmosphere() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    initEnv();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const rand = seeded(80419);

    const moteCount = byTier(24, 15, 8);
    const motes: AirMote[] = Array.from({ length: moteCount }, () => ({
      x: rand(),
      y: 0.12 + rand() * 0.78,
      r: 0.75 + rand() * 1.3,
      vx: 0.008 + rand() * 0.014,
      vy: -(0.003 + rand() * 0.007),
      depth: 0.8 + rand() * 0.85,
      phase: rand() * Math.PI * 2,
      alpha: 0.16 + rand() * 0.30,
    }));

    const nearBirdCount = byTier(3, 2, 0);
    const nearBirds: NearBird[] = Array.from({ length: nearBirdCount }, (_, i) => ({
      x: 0.16 + i * 0.34,
      y: 0.24 + (i % 2) * 0.12,
      speed: 0.024 + i * 0.004,
      wingSpan: 10.5 + i * 2.0,
      flapRate: 2.2 + i * 0.35,
      flapPhase: i * 1.9,
      depth: 1.3 + i * 0.18,
    }));

    let ptrX = 0;
    let ptrY = 0;
    let smoothScroll = 0;

    const drawFrame = (time: number, dt: number) => {
      const cw = canvas.clientWidth;
      const ch = canvas.clientHeight;
      if (cw <= 0 || ch <= 0) return;

      const dpr = Math.min(window.devicePixelRatio || 1, byTier(1.5, 1.25, 1));
      const pw = Math.round(cw * dpr);
      const ph = Math.round(ch * dpr);
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw;
        canvas.height = ph;
      }

      const snap = getSkyState();
      const el = snap.solar.elevationDeg;
      const anim = env.reduced ? 0 : 1;

      const idleX = (Math.sin(time * 0.17) * 0.18 + Math.sin(time * 0.079 + 1.3) * 0.08) * anim;
      const idleY = (Math.cos(time * 0.13) * 0.14 + Math.sin(time * 0.061) * 0.06) * anim;

      const targetX =
        env.fine && pointer.active
          ? clamp((pointer.x / Math.max(1, window.innerWidth) - 0.5) * 2 + idleX, -1.2, 1.2)
          : idleX;
      const targetY =
        env.fine && pointer.active
          ? clamp((pointer.y / Math.max(1, window.innerHeight) - 0.5) * 2 + idleY, -1.2, 1.2)
          : idleY;

      ptrX = env.reduced ? 0 : damp(ptrX, targetX, 2.6, dt);
      ptrY = env.reduced ? 0 : damp(ptrY, targetY, 2.6, dt);
      const targetScroll = clamp(scroll.y / Math.max(1, ch), 0, 1.15);
      smoothScroll = env.reduced ? targetScroll : damp(smoothScroll, targetScroll, 3.0, dt);

      const sNorm = clamp(smoothScroll, 0, 1);
      const sEase = sNorm * sNorm * (3 - 2 * sNorm);
      const scrollLift = sEase * ch * 0.20;
      const scrollFade = 1 - smoothstep(0.45, 0.95, sEase);
      const windFactor = clamp(snap.weather.data.windKmh / 14, 0.75, 1.8);
      const daylight = smoothstep(-6, 8, el);
      const twilight = smoothstep(-8, 2, el) * (1 - smoothstep(10, 38, el));

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cw, ch);

      const moteColor =
        twilight > 0.3
          ? "252, 224, 184"
          : daylight > 0.35
            ? "252, 250, 245"
            : "194, 214, 242";

      for (const m of motes) {
        if (anim > 0.5) {
          m.x += m.vx * windFactor * dt;
          m.y += m.vy * dt;
          if (m.x > 1.06) m.x -= 1.12;
          if (m.y < 0.08) m.y = 0.88;
        }

        const partX = (m.x - 0.5) * sEase * cw * 0.24 * m.depth;
        const mx =
          m.x * cw + partX + Math.sin(time * 0.65 + m.phase) * 14 * anim + ptrX * -38 * m.depth;
        const my =
          m.y * ch + Math.cos(time * 0.52 + m.phase) * 8 * anim + ptrY * -18 * m.depth - scrollLift * 0.55;
        const shimmer = 0.62 + 0.38 * Math.sin(time * 1.4 + m.phase);
        const alpha = m.alpha * shimmer * scrollFade;

        ctx.fillStyle = `rgba(${moteColor}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(mx, my, m.r, 0, Math.PI * 2);
        ctx.fill();
      }

      const birdStroke =
        daylight > 0.25 ? "rgba(22, 33, 44, 0.34)" : "rgba(220, 232, 248, 0.24)";
      ctx.strokeStyle = birdStroke;
      ctx.globalAlpha = scrollFade;
      ctx.lineCap = "round";
      for (const b of nearBirds) {
        if (anim > 0.5) {
          b.x += b.speed * dt;
          if (b.x > 1.12) {
            b.x = -0.12;
            b.y = 0.18 + ((b.y * 1.7) % 0.24);
          }
        }
        const bx = b.x * cw + ptrX * -28 * b.depth;
        const by = b.y * ch + Math.sin(time * 0.8 + b.flapPhase) * 5 * anim + ptrY * -12 * b.depth - scrollLift * 0.45;
        const flap = Math.sin(time * b.flapRate + b.flapPhase) * 3.4 * anim;
        const hs = b.wingSpan * 0.5;

        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(bx - hs, by - flap);
        ctx.quadraticCurveTo(bx - hs * 0.45, by - 3.4 - flap * 0.45, bx, by);
        ctx.quadraticCurveTo(bx + hs * 0.45, by - 3.4 - flap * 0.45, bx + hs, by - flap);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    };

    drawFrame(0, 0);
    if (env.reduced) return;

    return tickWhileVisible(canvas, (time, dt) => drawFrame(time, dt), "15% 0px");
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[15] h-full w-full"
    />
  );
}

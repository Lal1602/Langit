"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { env } from "@/lib/env";
import { clamp, damp } from "@/lib/math";
import { useSkyStore } from "@/lib/sky-store";
import { useTick } from "@/lib/ticker";

/**
 * Interactive field wind-sock instrument in 03 · Padang.
 * - Rigid mast remains completely still (zero hover wobble).
 * - 5-segment cloth cone responds physically to live station windKmh & windDeg.
 * - Pointer sweep or "Test 35 km/h gust" keyboard button adds a decaying gust impulse.
 * - Ticks via shared gsap.ticker ONLY while visible in viewport.
 */
export function WindVane() {
  const { weather, station } = useSkyStore();
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gustRef = useRef(0);
  const windSmoothRef = useRef(12);
  const readoutRef = useRef<HTMLSpanElement>(null);
  const [gustNotice, setGustNotice] = useState(false);

  const liveWindRef = useRef(weather.data.windKmh);
  useEffect(() => {
    liveWindRef.current = weather.data.windKmh;
  }, [weather.data.windKmh]);

  const triggerGust = () => {
    gustRef.current = Math.max(gustRef.current, 28);
    setGustNotice(true);
    window.setTimeout(() => setGustNotice(false), 2600);
  };

  const handlePointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (env.reduced) return;
    const speed = Math.hypot(e.movementX, e.movementY);
    if (speed > 2) {
      gustRef.current = clamp(gustRef.current + speed * 0.45, 0, 34);
    }
  };

  useTick(
    (time, dt) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = canvas.clientWidth;
      const ch = canvas.clientHeight;
      if (cw <= 0 || ch <= 0) return;
      const pw = Math.round(cw * dpr);
      const ph = Math.round(ch * dpr);
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw;
        canvas.height = ph;
      }

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      // Exponentially decay manual/pointer gust back to live station wind.
      gustRef.current = damp(gustRef.current, 0, 1.35, dt);
      const targetWind = liveWindRef.current + gustRef.current;
      windSmoothRef.current = damp(windSmoothRef.current, targetWind, 6, dt);
      const windKmh = windSmoothRef.current;

      if (readoutRef.current) {
        const nextText = `${windKmh.toFixed(1)} km/h`;
        if (readoutRef.current.textContent !== nextText) {
          readoutRef.current.textContent = nextText;
        }
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cw, ch);

      const mastX = 56;
      const groundY = ch - 14;
      const topY = 18;
      const mountY = 30;

      // Hairline reference elevation rules & ground baseline
      ctx.strokeStyle = "rgba(22, 33, 44, 0.14)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(16, groundY);
      ctx.lineTo(cw - 16, groundY);
      ctx.stroke();

      // Rigid vertical steel-ink mast (strictly stationary)
      ctx.strokeStyle = "#16212C";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(mastX, groundY);
      ctx.lineTo(mastX, topY);
      ctx.stroke();

      // Brass swivel cap & horizontal collar
      ctx.fillStyle = "#B89A58";
      ctx.beginPath();
      ctx.arc(mastX, topY, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#6D5622";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(mastX, mountY);
      ctx.lineTo(mastX + 16, mountY);
      ctx.stroke();

      // Aerodynamic extension: stays cleanly above ground even at calm 0 km/h, extends nearly flat >= 28 km/h.
      const liftFrac = clamp(windKmh / 28, 0, 1);
      const baseAngle = (1 - liftFrac) * 0.88 + 0.06; // radians downward from horizontal
      const sockLen = Math.min(120, cw - mastX - 48);
      const segments = 5;
      const segLen = sockLen / segments;
      const freq = 3.2 + windKmh * 0.22;
      const amp = env.reduced ? 0 : clamp(0.03 + liftFrac * 0.11, 0.02, 0.15);

      // Compute spine nodes for 5 cloth bands
      const pts: Array<{ x: number; y: number; r: number }> = [];
      let cx = mastX + 18;
      let cy = mountY;
      pts.push({ x: cx, y: cy, r: 15 });

      for (let i = 1; i <= segments; i++) {
        const frac = i / segments;
        const droop = baseAngle * (0.65 + frac * 0.55);
        const ripple = Math.sin(time * freq - i * 1.15) * amp * frac;
        const ang = droop + ripple;
        cx += Math.cos(ang) * segLen;
        cy += Math.sin(ang) * segLen;
        pts.push({ x: cx, y: cy, r: 15 - frac * 8.5 });
      }

      // Draw 5 alternating twilight-copper & warm-cloth aerodynamic cone segments
      for (let i = 0; i < segments; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;

        ctx.beginPath();
        ctx.moveTo(a.x + nx * a.r, a.y + ny * a.r);
        ctx.lineTo(b.x + nx * b.r, b.y + ny * b.r);
        ctx.lineTo(b.x - nx * b.r, b.y - ny * b.r);
        ctx.lineTo(a.x - nx * a.r, a.y - ny * a.r);
        ctx.closePath();

        ctx.fillStyle = i % 2 === 0 ? "#D98A64" : "#F7F5F0";
        ctx.fill();
        ctx.strokeStyle = "rgba(22, 33, 44, 0.34)";
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }

      // Subtle airflow streamlines behind mouth when brisk
      if (!env.reduced && windKmh > 6) {
        const streakAlpha = clamp((windKmh - 6) / 30, 0.08, 0.38);
        ctx.strokeStyle = `rgba(76, 91, 107, ${streakAlpha.toFixed(2)})`;
        ctx.lineWidth = 0.85;
        for (let s = 0; s < 3; s++) {
          const offset = ((time * (48 + windKmh * 3.5) + s * 95) % (cw - 80)) + 24;
          const sy = 30 + s * 32;
          ctx.beginPath();
          ctx.moveTo(offset, sy);
          ctx.lineTo(offset + 22 + liftFrac * 18, sy);
          ctx.stroke();
        }
      }
    },
    boxRef,
  );

  return (
    <div
      ref={boxRef}
      className="mt-8 border-t border-[var(--color-ink)]/16 pt-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3">
        <div>
          <span className="atlas-mono block text-[var(--color-brass-ink)]">
            Field Wind Sock · {station.name}
          </span>
          <span className="mt-0.5 block font-mono text-xs tabular-nums text-[var(--color-ink-soft)]">
            <span ref={readoutRef}>{weather.data.windKmh.toFixed(1)} km/h</span> ·{" "}
            {weather.data.windCardinal} ({Math.round(weather.data.windDeg)}°)
          </span>
        </div>

        <button
          type="button"
          onClick={triggerGust}
          className="atlas-mono min-h-11 border border-[var(--color-ink)]/30 px-3.5 py-1.5 text-[var(--color-ink)] transition-colors hover:border-[var(--color-ink)] hover:bg-[var(--color-ink)] hover:text-[var(--color-cloud)]"
        >
          Test 35 km/h gust
        </button>
      </div>

      <canvas
        ref={canvasRef}
        onPointerMove={handlePointerMove}
        aria-label={`Field wind sock responding to ${weather.data.windKmh.toFixed(1)} km/h wind from ${weather.data.windCardinal}`}
        className="mt-3 block h-[148px] w-full cursor-ew-resize"
      />

      <p className="mt-2 text-xs text-[var(--color-ink-soft)]" aria-live="polite">
        {gustNotice
          ? "Simulated 35 km/h surface gust sweeping across the launch strip — decaying back to live wind."
          : "Sweep pointer across the wind strip or trigger a gust to test cloth extension; the mast stays fixed."}
      </p>
    </div>
  );
}

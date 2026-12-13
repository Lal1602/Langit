"use client";

import { useEffect, useRef } from "react";
import { axis } from "@/lib/axis";
import { env, initEnv } from "@/lib/env";
import { useHydrated } from "@/lib/hydrated";
import { clamp, damp, smoothstep } from "@/lib/math";
import { pointer } from "@/lib/pointer";
import { getSkyState } from "@/lib/sky-store";
import { addTick } from "@/lib/ticker";

const INTERACTIVE_SELECTOR =
  'a, button, input, textarea, select, [role="slider"], [role="scrollbar"]';

/**
 * Optical meteorological reticle orbiting the native OS cursor (fine-pointer desktop only):
 * - Native cursor stays visible for zero-lag precision on sliders, sun handles, and forms.
 * - Troposphere (0–12 km): gently tilts and drifts downwind with live surface wind.
 * - Stratosphere (12–50 km): wind buffeting attenuates smoothly as air thins.
 * - Mesosphere & above (> 50 km): freezes dead-still and upright in near-vacuum.
 * - Never mounts on touch devices or reduced-motion sessions.
 */
export function Reticle() {
  const hydrated = useHydrated();
  const enabled =
    hydrated &&
    (env.ready
      ? env.fine && !env.reduced
      : window.matchMedia("(hover: hover) and (pointer: fine)").matches &&
        new URLSearchParams(window.location.search).get("motion") !== "reduce" &&
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  const rootRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<SVGSVGElement>(null);
  const hoveringRef = useRef(false);
  const insideWindowRef = useRef(true);

  useEffect(() => {
    if (!enabled) return;
    initEnv();

    const onOver = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      insideWindowRef.current = true;
      const target = e.target as Element | null;
      hoveringRef.current = Boolean(target?.closest(INTERACTIVE_SELECTOR));
    };

    const onLeave = () => {
      insideWindowRef.current = false;
      hoveringRef.current = false;
    };

    document.addEventListener("pointerover", onOver, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave, { passive: true });

    let curX = -9999;
    let curY = -9999;
    let curRot = 0;
    let curScale = 1;
    let curOpacity = 0;

    let lastWrittenX = -9999;
    let lastWrittenY = -9999;
    let lastWrittenRot = -999;
    let lastWrittenScale = -1;
    let lastWrittenOpacity = -1;
    let lastMode = "";

    const off = addTick((time, dt) => {
      const el = rootRef.current;
      if (!el) return;

      const alt = axis.altitudeMetres;
      const windFactor = 1 - smoothstep(12000, 50000, alt);
      const mode = alt < 12000 ? "wind" : alt < 50000 ? "thinning" : "vacuum";

      if (mode !== lastMode) {
        lastMode = mode;
        el.dataset.reticleMode = mode;
      }

      const visible = pointer.active && pointer.type !== "touch" && insideWindowRef.current;
      const targetOpacity = visible ? 1 : 0;

      if (visible && curX < -5000) {
        curX = pointer.x;
        curY = pointer.y;
      }

      let driftX = 0;
      let driftY = 0;
      let targetRot = 0;

      if (windFactor > 0.001) {
        const weather = getSkyState().weather.data;
        const speedNorm = clamp(weather.windKmh / 45, 0.2, 1);
        // Meteorological windDeg is direction FROM which wind blows -> downwind is +180 deg.
        const downwindRad = ((weather.windDeg + 180) * Math.PI) / 180;
        const gust = 0.72 + 0.28 * (0.65 * Math.sin(time * 1.9) + 0.35 * Math.sin(time * 4.3));
        const mag = (2.8 + speedNorm * 4.8) * windFactor * gust;

        driftX = Math.sin(downwindRad) * mag;
        driftY = -Math.cos(downwindRad) * mag * 0.45;

        const windLean = Math.sin(downwindRad) * (3.5 + speedNorm * 7.5) * gust;
        const velShear = clamp(pointer.vx * 0.28, -6, 6);
        targetRot = clamp((windLean + velShear) * windFactor, -14, 14);
      }

      const targetX = visible ? pointer.x + driftX : curX;
      const targetY = visible ? pointer.y + driftY : curY;
      const targetScale = hoveringRef.current ? 1.28 : pointer.down ? 0.9 : 1;

      // In vacuum (> 50 km), lock quickly to exact pointer with zero drift or rotation.
      const followLambda = windFactor > 0.001 ? 15 : 28;
      curX = damp(curX, targetX, followLambda, dt);
      curY = damp(curY, targetY, followLambda, dt);
      curRot = windFactor <= 0.001 && Math.abs(curRot) < 0.05 ? 0 : damp(curRot, targetRot, 14, dt);
      curScale = damp(curScale, targetScale, 16, dt);
      curOpacity = damp(curOpacity, targetOpacity, 14, dt);

      const roundX = Math.round(curX * 10) / 10;
      const roundY = Math.round(curY * 10) / 10;
      const roundRot = Math.round(curRot * 10) / 10;
      const roundScale = Math.round(curScale * 100) / 100;
      const roundOp = Math.round(curOpacity * 100) / 100;

      if (
        roundX !== lastWrittenX ||
        roundY !== lastWrittenY ||
        roundRot !== lastWrittenRot ||
        roundScale !== lastWrittenScale
      ) {
        lastWrittenX = roundX;
        lastWrittenY = roundY;
        lastWrittenRot = roundRot;
        lastWrittenScale = roundScale;
        el.style.transform = `translate3d(${roundX}px, ${roundY}px, 0) translate(-50%, -50%) rotate(${roundRot}deg) scale(${roundScale})`;
      }

      if (roundOp !== lastWrittenOpacity) {
        lastWrittenOpacity = roundOp;
        el.style.opacity = String(roundOp);
      }

      if (ringRef.current) {
        ringRef.current.dataset.hover = hoveringRef.current ? "1" : "0";
      }
    });

    return () => {
      off();
      document.removeEventListener("pointerover", onOver);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      data-reticle-mode="wind"
      style={{ opacity: 0, transform: "translate3d(-9999px, -9999px, 0)" }}
      className="pointer-events-none fixed top-0 left-0 z-[80] h-9 w-9 will-change-transform"
    >
      <svg
        ref={ringRef}
        viewBox="0 0 36 36"
        fill="none"
        className="h-full w-full text-[var(--chrome-accent)] transition-opacity duration-200"
      >
        {/* Outer precision reticle ring */}
        <circle
          cx="18"
          cy="18"
          r="13.5"
          stroke="currentColor"
          strokeWidth="0.9"
          strokeOpacity="0.82"
        />
        {/* Cardinal optical hairlines with open center so native cursor stays crystal clear */}
        <line x1="18" y1="1.5" x2="18" y2="7.5" stroke="currentColor" strokeWidth="1" />
        <line x1="18" y1="28.5" x2="18" y2="34.5" stroke="currentColor" strokeWidth="1" />
        <line x1="1.5" y1="18" x2="7.5" y2="18" stroke="currentColor" strokeWidth="1" />
        <line x1="28.5" y1="18" x2="34.5" y2="18" stroke="currentColor" strokeWidth="1" />
        {/* North zenith index triangle — makes tropospheric wind tilt visually unmistakable */}
        <path d="M18 4.2 L19.6 7.4 L16.4 7.4 Z" fill="currentColor" />
      </svg>
    </div>
  );
}

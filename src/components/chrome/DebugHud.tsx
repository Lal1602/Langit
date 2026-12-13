"use client";

import { useEffect, useRef } from "react";
import { atmosphericLayerAt, axis, formatAltitude } from "@/lib/axis";
import { env, initEnv } from "@/lib/env";
import { useHydrated } from "@/lib/hydrated";
import { runtimeTelemetry } from "@/lib/live-fetch";
import { scroll } from "@/lib/scroll";
import { addTick } from "@/lib/ticker";

/**
 * Zero-overhead diagnostic HUD gated strictly behind `?debug=1`.
 * - When `?debug=1` is absent, returns null and registers zero ticker callbacks.
 * - When active, writes directly to DOM refs only on value changes (zero React re-renders per frame).
 */
export function DebugHud() {
  const hydrated = useHydrated();
  const active =
    hydrated &&
    (env.ready ? env.debug : new URLSearchParams(window.location.search).get("debug") === "1");

  const fpsRef = useRef<HTMLSpanElement>(null);
  const tierRef = useRef<HTMLSpanElement>(null);
  const altRef = useRef<HTMLSpanElement>(null);
  const layerRef = useRef<HTMLSpanElement>(null);
  const zoneRef = useRef<HTMLSpanElement>(null);
  const surfaceRef = useRef<HTMLSpanElement>(null);
  const lerpRef = useRef<HTMLSpanElement>(null);
  const glRef = useRef<HTMLSpanElement>(null);
  const liveRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!active) return;
    initEnv();

    let frames = 0;
    let accum = 0;
    let lastFps = "";
    let lastAlt = "";
    let lastLayer = "";
    let lastZone = "";
    let lastSurface = "";
    let lastLerp = "";
    let lastGl = "";
    let lastLive = "";

    const flags = [
      env.tier.toUpperCase(),
      env.reduced ? "REDUCE" : "FULL",
      env.offline ? "OFFLINE" : "ONLINE",
    ].join(" · ");
    if (tierRef.current) tierRef.current.textContent = flags;

    const writeIfChanged = (
      el: HTMLSpanElement | null,
      next: string,
      prev: string,
    ): string => {
      if (el && next !== prev) {
        el.textContent = next;
        return next;
      }
      return prev;
    };

    return addTick((_time, dt) => {
      frames += 1;
      accum += dt;
      if (accum >= 0.25) {
        const fps = `${Math.round(frames / accum)} fps`;
        lastFps = writeIfChanged(fpsRef.current, fps, lastFps);
        frames = 0;
        accum = 0;
      }

      const altText = `${formatAltitude(axis.altitudeMetres)} (${Math.round(axis.altitudeMetres)} m)`;
      lastAlt = writeIfChanged(altRef.current, altText, lastAlt);

      const layerText = atmosphericLayerAt(axis.altitudeMetres);
      lastLayer = writeIfChanged(layerRef.current, layerText, lastLayer);

      const zoneNum = String(axis.index + 1).padStart(2, "0");
      const zoneText = `${zoneNum} · ${axis.zone} (${Math.round(scroll.progress * 100)}%)`;
      lastZone = writeIfChanged(zoneRef.current, zoneText, lastZone);

      const surfText = `${axis.surface} / ${axis.atmosphere}`;
      lastSurface = writeIfChanged(surfaceRef.current, surfText, lastSurface);

      const lerpText =
        runtimeTelemetry.lenisLerp === null
          ? "native (reduced)"
          : runtimeTelemetry.lenisLerp.toFixed(4);
      lastLerp = writeIfChanged(lerpRef.current, lerpText, lastLerp);

      const glText =
        runtimeTelemetry.glScale === null
          ? "pending (M3)"
          : `${runtimeTelemetry.glScale.toFixed(2)}× dpr`;
      lastGl = writeIfChanged(glRef.current, glText, lastGl);

      const liveText = `${runtimeTelemetry.liveMode} · ${runtimeTelemetry.liveSource}`;
      lastLive = writeIfChanged(liveRef.current, liveText, lastLive);
    });
  }, [active]);

  if (!active) return null;

  return (
    <aside
      aria-label="Langit diagnostic telemetry"
      className="fixed right-4 bottom-16 z-[110] w-[min(21rem,calc(100vw-2rem))] border border-[var(--color-brass)]/55 bg-[var(--color-vacuum)] px-3.5 py-3 text-[var(--color-cloud)] shadow-[0_12px_32px_rgba(8,12,21,0.45)] lg:right-28"
    >
      <div className="mb-2 flex items-center justify-between border-b border-[var(--color-cloud)]/15 pb-1.5">
        <span className="atlas-mono text-[var(--color-brass)]">LANGIT · DEBUG HUD</span>
        <span ref={fpsRef} className="atlas-mono text-[var(--color-aurora-g)]">
          -- fps
        </span>
      </div>

      <dl className="grid grid-cols-[5.5rem_1fr] gap-x-2 gap-y-1 text-[11px] leading-tight">
        <dt className="atlas-mono text-[var(--color-cloud-soft)]">ALTITUDE</dt>
        <dd className="font-mono tabular-nums text-[var(--color-cloud)]">
          <span ref={altRef}>0 m (0 m)</span>
        </dd>

        <dt className="atlas-mono text-[var(--color-cloud-soft)]">LAYER</dt>
        <dd className="font-mono text-[var(--color-cloud)]">
          <span ref={layerRef}>Boundary Layer</span>
        </dd>

        <dt className="atlas-mono text-[var(--color-cloud-soft)]">ZONE</dt>
        <dd className="font-mono tabular-nums text-[var(--color-cloud)]">
          <span ref={zoneRef}>01 · Sekarang (0%)</span>
        </dd>

        <dt className="atlas-mono text-[var(--color-cloud-soft)]">SURFACE</dt>
        <dd className="font-mono text-[var(--color-cloud)]">
          <span ref={surfaceRef}>sky / sky</span>
        </dd>

        <dt className="atlas-mono text-[var(--color-cloud-soft)]">LENIS</dt>
        <dd className="font-mono tabular-nums text-[var(--color-cloud)]">
          <span ref={lerpRef}>0.1000</span>
        </dd>

        <dt className="atlas-mono text-[var(--color-cloud-soft)]">TIER / QA</dt>
        <dd className="font-mono text-[var(--color-cloud)]">
          <span ref={tierRef}>--</span>
        </dd>

        <dt className="atlas-mono text-[var(--color-cloud-soft)]">WEBGL</dt>
        <dd className="font-mono text-[var(--color-cloud)]">
          <span ref={glRef}>pending (M3)</span>
        </dd>

        <dt className="atlas-mono text-[var(--color-cloud-soft)]">LIVE DATA</dt>
        <dd className="truncate font-mono text-[var(--color-cloud)]">
          <span ref={liveRef}>fallback · Model · ISA Standard</span>
        </dd>
      </dl>
    </aside>
  );
}

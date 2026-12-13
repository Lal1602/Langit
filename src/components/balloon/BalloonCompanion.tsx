"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import { axis, formatAltitude } from "@/lib/axis";
import { balloonAtAltitude, getBalloon, useBalloon } from "@/lib/balloon";
import { clamp, damp, smoothstep } from "@/lib/math";
import { getSkyState } from "@/lib/sky-store";
import { addTick } from "@/lib/ticker";

/**
 * Clean, borderless floating Boyle-expanding radiosonde balloon companion.
 * - Hovering lightly in the outer lower-left margin during ascent (04..08),
 *   strictly on xl+ screens where gutter breathing room keeps it completely
 *   clear of editorial copy — zero dark box clutter!
 */
export function BalloonCompanion() {
  const profile = useBalloon();
  const rootRef = useRef<HTMLElement>(null);
  const swayRef = useRef<HTMLDivElement>(null);
  const envelopeRef = useRef<HTMLDivElement>(null);
  const chuteRef = useRef<HTMLDivElement>(null);
  const metaRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let curOpacity = 0;
    let curScale = 0.5;
    let curSway = 0;

    let lastVisible = "";
    let lastState = "";
    let lastMeta = "";
    let lastOpStr = "";
    let lastScaleStr = "";
    let lastSwayStr = "";

    return addTick((time, dt) => {
      const root = rootRef.current;
      if (!root) return;

      // Visible on ascent zones 05 · Troposfer through 08 · Termosfer (hidden during 04 · Lepas macro cinema)
      const inAscent = axis.index >= 4 && axis.index <= 7;
      const visibleFlag = inAscent ? "1" : "0";
      if (visibleFlag !== lastVisible) {
        lastVisible = visibleFlag;
        root.dataset.balloonVisible = visibleFlag;
      }

      curOpacity = damp(curOpacity, inAscent ? 1 : 0, 9, dt);
      const opRound = Math.round(curOpacity * 100) / 100;
      const opStr = String(opRound);
      if (opStr !== lastOpStr) {
        lastOpStr = opStr;
        root.style.opacity = opStr;
        root.style.transform = `translate3d(0, ${Math.round((1 - opRound) * 14)}px, 0)`;
      }

      if (opRound <= 0.01 && !inAscent) return;

      const alt = axis.altitudeMetres;
      const current = getBalloon();
      const sim = balloonAtAltitude(alt, current);

      const stateStr = sim.burst ? "burst" : "intact";
      if (stateStr !== lastState) {
        lastState = stateStr;
        root.dataset.balloonState = stateStr;
      }

      const targetScale = 0.46 + clamp((sim.visualScale - 1) / 3.2, 0, 1) * 0.58;
      curScale = damp(curScale, targetScale, 8, dt);
      const scaleRound = Math.round(curScale * 1000) / 1000;
      const scaleStr = String(scaleRound);

      if (envelopeRef.current) {
        envelopeRef.current.style.opacity = sim.burst ? "0" : "1";
        if (scaleStr !== lastScaleStr) {
          lastScaleStr = scaleStr;
          envelopeRef.current.style.transform = `scale(${scaleRound})`;
        }
      }

      if (chuteRef.current) {
        chuteRef.current.style.opacity = sim.burst ? "1" : "0";
      }

      const airFactor = 1 - smoothstep(10000, 42000, alt);
      const windNorm = clamp(getSkyState().weather.data.windKmh / 40, 0.25, 1);
      const targetSway =
        airFactor > 0.01 ? Math.sin(time * 1.45) * 4.5 * windNorm * airFactor : 0;
      curSway = damp(curSway, targetSway, 6, dt);
      const swayRound = Math.round(curSway * 10) / 10;
      const swayStr = String(swayRound);
      if (swayRef.current && swayStr !== lastSwayStr) {
        lastSwayStr = swayStr;
        swayRef.current.style.transform = `rotate(${swayRound}deg)`;
      }

      const metaText = sim.burst
        ? `CHUTE · ${(current.burstMetres / 1000).toFixed(1)} KM`
        : `${sim.diameterRatio.toFixed(1)}× · ${formatAltitude(alt)}`;
      if (metaRef.current && metaText !== lastMeta) {
        lastMeta = metaText;
        metaRef.current.textContent = metaText;
      }
    });
  }, []);

  const tagName = profile.signed ? profile.name : "SONDE";

  return (
    <aside
      ref={rootRef}
      aria-label="Radiosonde balloon ascent monitor"
      data-balloon-visible="0"
      data-balloon-state="intact"
      style={{ opacity: 0, transform: "translate3d(0, 14px, 0)" }}
      className="pointer-events-none fixed bottom-16 left-2 z-[40] hidden w-16 select-none flex-col items-center gap-1 will-change-transform xl:flex"
    >
      <div
        ref={swayRef}
        style={{ transformOrigin: "50% 94%" }}
        className="relative h-[5.25rem] w-[3.75rem] overflow-visible drop-shadow-[0_10px_24px_rgba(8,12,21,0.45)] will-change-transform"
      >
        <div
          ref={envelopeRef}
          style={{
            transformOrigin: "50% 96%",
            transform: "scale(0.46)",
            transition: "opacity 320ms var(--ease-ascent)",
          }}
          className="absolute inset-x-0 bottom-0 flex justify-center will-change-transform"
        >
          <Image
            src="/assets/companion/balloon-full.png"
            alt=""
            width={480}
            height={720}
            unoptimized
            aria-hidden="true"
            className="h-[5.25rem] w-auto object-contain"
          />
        </div>

        <div
          ref={chuteRef}
          style={{
            opacity: 0,
            transition: "opacity 380ms var(--ease-ascent)",
          }}
          className="absolute inset-x-0 bottom-0 flex justify-center"
        >
          <Image
            src="/assets/companion/radiosonde-chute.png"
            alt=""
            width={520}
            height={420}
            unoptimized
            aria-hidden="true"
            className="h-[4rem] w-auto object-contain"
          />
        </div>
      </div>

      {/* Borderless crisp micro-caption sitting cleanly inside the left margin lane */}
      <div className="text-center [text-shadow:0_1px_10px_rgba(8,12,21,0.9)]">
        <span className="block font-mono text-[8.5px] uppercase tracking-[0.12em] text-[var(--color-brass)]">
          {tagName}
        </span>
        <span
          ref={metaRef}
          className="mt-0.5 block font-mono text-[8.5px] uppercase tracking-[0.06em] tabular-nums text-[var(--color-cloud)]/90"
        >
          1.0× · 0 m
        </span>
      </div>
    </aside>
  );
}

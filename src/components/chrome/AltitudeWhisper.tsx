"use client";

import { useEffect, useRef } from "react";
import { axis } from "@/lib/axis";
import { getBalloon } from "@/lib/balloon";
import { env, initEnv } from "@/lib/env";
import { addTick } from "@/lib/ticker";

interface ThresholdCue {
  id: string;
  metres: number;
  kicker: string;
  detail: string;
}

/**
 * Fleeting, non-blocking bottom-meridian editorial whisper that surfaces for
 * 2.5 s when the visitor actively scrolls across one of six real atmospheric
 * phase boundaries (Tropopause, Armstrong Limit, Balloon Burst, Stratopause,
 * Mesopause, Kármán Line).
 * - Zero React renders per scroll frame (DOM refs only via shared gsap.ticker).
 * - Completely suppressed under prefers-reduced-motion / ?motion=reduce and
 *   during instant Atlas jumps (> 14 km in one frame).
 */
export function AltitudeWhisper() {
  const boxRef = useRef<HTMLDivElement>(null);
  const kickerRef = useRef<HTMLSpanElement>(null);
  const detailRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    initEnv();
    if (env.reduced) return;

    const box = boxRef.current;
    const kickerEl = kickerRef.current;
    const detailEl = detailRef.current;
    if (!box || !kickerEl || !detailEl) return;

    let prevAlt = -1;
    let prevZone = axis.zoneId;
    let hideAt = 0;
    let visible = false;
    let lastShownId = "";
    let lastShownTime = -10;

    return addTick((time) => {
      const alt = axis.altitudeMetres;
      const zone = axis.zoneId;

      if (visible && (time >= hideAt || zone === "now" || zone === "return")) {
        visible = false;
        box.removeAttribute("data-visible");
      }

      if (prevAlt < 0) {
        prevAlt = alt;
        prevZone = zone;
        return;
      }

      const delta = alt - prevAlt;
      const isActiveAscent =
        zone !== "now" &&
        zone !== "scattering" &&
        zone !== "field" &&
        zone !== "return" &&
        prevZone !== "return" &&
        Math.abs(delta) > 8 &&
        Math.abs(delta) < 14000;

      if (isActiveAscent) {
        const profile = getBalloon();
        const burstKm = (profile.burstMetres / 1000).toFixed(1);
        const cues: ThresholdCue[] = [
          {
            id: "tropopause",
            metres: 11000,
            kicker: "11 KM · TROPOPAUSE",
            detail: "Weather ceiling · −56.5 °C",
          },
          {
            id: "armstrong",
            metres: 19000,
            kicker: "19 KM · ARMSTRONG LIMIT",
            detail: "Water boils at 37 °C",
          },
          {
            id: "burst",
            metres: profile.burstMetres,
            kicker: profile.signed
              ? `${burstKm} KM · ${profile.name.toUpperCase()}'S BALLOON BURSTS`
              : `${burstKm} KM · BALLOON BURST`,
            detail: "Latex ruptures · chute opens",
          },
          {
            id: "stratopause",
            metres: 50000,
            kicker: "50 KM · STRATOPAUSE",
            detail: "Air too thin for mechanical sound",
          },
          {
            id: "mesopause",
            metres: 85000,
            kicker: "85 KM · MESOPAUSE",
            detail: "Coldest layer · −86 °C",
          },
          {
            id: "karman",
            metres: 98500,
            kicker: "100 KM · KÁRMÁN LINE",
            detail: "Stars stop twinkling",
          },
        ];

        for (const cue of cues) {
          const crossedUp = prevAlt < cue.metres && alt >= cue.metres;
          const crossedDown = prevAlt > cue.metres && alt <= cue.metres;
          if ((crossedUp || crossedDown) && (cue.id !== lastShownId || time - lastShownTime > 5)) {
            kickerEl.textContent = cue.kicker;
            detailEl.textContent = cue.detail;
            box.setAttribute("data-visible", "1");
            visible = true;
            lastShownId = cue.id;
            lastShownTime = time;
            hideAt = time + 2.55;
            break;
          }
        }
      }

      prevAlt = alt;
      prevZone = zone;
    });
  }, []);

  return (
    <div
      ref={boxRef}
      aria-live="polite"
      aria-atomic="true"
      className="altitude-whisper pointer-events-none fixed inset-x-4 bottom-5 z-[45] flex justify-center sm:inset-x-auto sm:bottom-6 sm:left-1/2 sm:-translate-x-1/2"
    >
      <div className="flex flex-wrap items-baseline justify-center gap-x-3 gap-y-0.5 border border-[var(--color-brass)]/55 bg-[#080C15]/94 px-4 py-2 text-center shadow-sm">
        <span
          ref={kickerRef}
          className="atlas-mono text-[10px] tracking-[0.14em] text-[var(--color-brass)]"
        />
        <span
          aria-hidden="true"
          className="hidden h-2.5 w-px bg-[var(--color-cloud)]/22 sm:inline-block"
        />
        <span
          ref={detailRef}
          className="font-mono text-[11px] text-[var(--color-cloud)]"
        />
      </div>
    </div>
  );
}

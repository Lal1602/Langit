"use client";

import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { altimeter } from "@/content/copy";
import { axis, formatAltitude, zoneStops } from "@/lib/axis";
import { atmosphereAt } from "@/lib/isa";
import { clamp } from "@/lib/math";
import { lenisRef, scroll, scrollToTarget } from "@/lib/scroll";
import { getSkyState } from "@/lib/sky-store";
import { addTick } from "@/lib/ticker";

interface LayerMark {
  id: string;
  label: string;
  ratio: number;
}

const TRACKED_ZONE_IDS = new Set([
  "now",
  "release",
  "troposphere",
  "stratosphere",
  "mesosphere",
  "thermosphere",
]);

const ZONE_SHORT_LABELS: Record<string, string> = {
  now: "0",
  release: "2k",
  troposphere: "12k",
  stratosphere: "50k",
  mesosphere: "85k",
  thermosphere: "100k",
};

/**
 * Draggable right-edge Altimeter & Barometer Vernier Tape (desktop lg+).
 * Replaces the hidden native scrollbar (`html[data-js]`):
 * - Direct pointer scrubbing + accessible `role="scrollbar"` keyboard control.
 * - Live ALT (m/km) and BARO (hPa) carriage updated via DOM refs (0 React renders/frame).
 */
export function Altimeter() {
  const trackRef = useRef<HTMLDivElement>(null);
  const bugRef = useRef<HTMLDivElement>(null);
  const altRef = useRef<HTMLSpanElement>(null);
  const baroRef = useRef<HTMLSpanElement>(null);
  const draggingRef = useRef(false);
  const [marks, setMarks] = useState<LayerMark[]>([]);

  useEffect(() => {
    const computeMarks = () => {
      const limit = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const stops = zoneStops();
      const next: LayerMark[] = [];
      for (const s of stops) {
        if (!TRACKED_ZONE_IDS.has(s.id)) continue;
        next.push({
          id: s.id,
          label: ZONE_SHORT_LABELS[s.id] ?? "",
          ratio: clamp(s.start / limit, 0, 1),
        });
      }
      setMarks(next);
    };

    computeMarks();
    ScrollTrigger.addEventListener("refresh", computeMarks);
    window.addEventListener("resize", computeMarks);

    let lastY = -9999;
    let lastAlt = "";
    let lastBaro = "";
    let lastValNow = -1;

    const off = addTick(() => {
      const track = trackRef.current;
      const bug = bugRef.current;
      if (!track || !bug) return;

      const trackH = track.clientHeight;
      const bugH = bug.offsetHeight || 44;
      const travel = Math.max(0, trackH - bugH);
      const progress = clamp(scroll.progress, 0, 1);
      const yPx = Math.round(progress * travel * 2) / 2;

      if (yPx !== lastY) {
        lastY = yPx;
        bug.style.transform = `translate3d(0, ${yPx}px, 0)`;
      }

      const pct = Math.round(progress * 100);
      if (pct !== lastValNow) {
        lastValNow = pct;
        track.setAttribute("aria-valuenow", String(pct));
      }

      const alt = axis.altitudeMetres;
      const altText = formatAltitude(alt);
      if (altRef.current && altText !== lastAlt) {
        lastAlt = altText;
        altRef.current.textContent = altText;
      }

      // At surface (0 m), show active station live/ISA pressure; aloft, show ICAO ISA pressure.
      const hpa =
        alt < 50 ? getSkyState().weather.data.pressureHpa : atmosphereAt(alt).pressureHpa;
      const baroText =
        hpa < 0.05
          ? "<0.01"
          : hpa < 10
            ? hpa.toFixed(2)
            : hpa < 100
              ? hpa.toFixed(1)
              : String(Math.round(hpa));
      if (baroRef.current && baroText !== lastBaro) {
        lastBaro = baroText;
        baroRef.current.textContent = baroText;
      }
    });

    return () => {
      off();
      ScrollTrigger.removeEventListener("refresh", computeMarks);
      window.removeEventListener("resize", computeMarks);
    };
  }, []);

  const scrubToClientY = (clientY: number, immediate: boolean) => {
    const track = trackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    if (rect.height <= 0) return;
    const ratio = clamp((clientY - rect.top) / rect.height, 0, 1);
    const limit = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const targetY = ratio * limit;

    const lenis = lenisRef.current;
    if (lenis) {
      lenis.scrollTo(targetY, { immediate, duration: immediate ? 0 : 0.45 });
    } else {
      window.scrollTo({ top: targetY, behavior: "auto" });
    }
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    scrubToClientY(e.clientY, true);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    scrubToClientY(e.clientY, true);
  };

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const limit = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const step = 280;
    const pageStep = Math.round(window.innerHeight * 0.85);
    if (e.key === "ArrowDown") {
      e.preventDefault();
      scrollToTarget(clamp(scroll.y + step, 0, limit), { duration: 0.4 });
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      scrollToTarget(clamp(scroll.y - step, 0, limit), { duration: 0.4 });
    } else if (e.key === "PageDown") {
      e.preventDefault();
      scrollToTarget(clamp(scroll.y + pageStep, 0, limit), { duration: 0.65 });
    } else if (e.key === "PageUp") {
      e.preventDefault();
      scrollToTarget(clamp(scroll.y - pageStep, 0, limit), { duration: 0.65 });
    } else if (e.key === "Home") {
      e.preventDefault();
      scrollToTarget(0, { duration: 1.1 });
    } else if (e.key === "End") {
      e.preventDefault();
      scrollToTarget(limit, { duration: 1.1 });
    }
  };

  const vernierTicks = Array.from({ length: 25 }, (_, i) => ({
    idx: i,
    pct: (i / 24) * 100,
    major: i % 4 === 0,
  }));

  return (
    <aside
      aria-label={altimeter.title}
      className="pointer-events-none fixed top-0 right-0 z-[45] hidden h-lvh w-28 select-none flex-col items-end pr-2 pt-24 pb-10 lg:flex"
    >
      <div
        ref={trackRef}
        role="scrollbar"
        tabIndex={0}
        aria-controls="main"
        aria-orientation="vertical"
        aria-label="Altimeter and barometer scrollbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={0}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onKeyDown={handleKeyDown}
        style={{ touchAction: "none" }}
        className="altimeter-track group pointer-events-auto relative h-full w-24 cursor-ns-resize"
      >
        {/* Vertical vernier rail */}
        <div
          className="pointer-events-none absolute inset-y-0 right-1.5 w-px bg-[var(--chrome-rule)] transition-colors group-focus-visible:bg-[var(--color-brass)]"
          aria-hidden="true"
        />

        {/* Vernier graduation ticks */}
        {vernierTicks.map((t) => (
          <span
            key={t.idx}
            aria-hidden="true"
            style={{ top: `${t.pct}%` }}
            className={`pointer-events-none absolute right-1.5 h-px -translate-y-1/2 ${
              t.major ? "w-2.5 bg-[var(--chrome-accent)]/60" : "w-1.5 bg-[var(--chrome-rule)]"
            }`}
          />
        ))}

        {/* Atmospheric layer boundary pips */}
        {marks.map((m) => (
          <span
            key={m.id}
            aria-hidden="true"
            style={{ top: `${(m.ratio * 100).toFixed(2)}%` }}
            className="pointer-events-none absolute right-0.5 flex -translate-y-1/2 items-center gap-1"
          >
            <span className="h-1.5 w-1.5 bg-[var(--chrome-accent)]" />
          </span>
        ))}

        {/* Sliding Altimeter / Barometer Index Carriage (zero React renders/frame) */}
        <div
          ref={bugRef}
          className="altimeter-bug pointer-events-none absolute top-0 right-3.5 w-[5.35rem] border px-2 py-1.5 text-right will-change-transform group-focus-visible:ring-2 group-focus-visible:ring-[var(--color-brass)]"
        >
          <div className="flex items-baseline justify-between gap-1.5 whitespace-nowrap text-[9.5px] leading-none">
            <span className="font-mono uppercase tracking-[0.06em] opacity-70">
              {altimeter.altLabel}
            </span>
            <span ref={altRef} className="font-mono font-medium tabular-nums">
              0 m
            </span>
          </div>
          <div className="mt-1 flex items-baseline justify-between gap-1.5 whitespace-nowrap text-[9.5px] leading-none">
            <span className="font-mono uppercase tracking-[0.06em] opacity-70">hPa</span>
            <span ref={baroRef} className="font-mono tabular-nums opacity-90">
              1013
            </span>
          </div>
          {/* Brass vernier pointer notch */}
          <span
            aria-hidden="true"
            className="absolute top-1/2 -right-2.5 h-px w-2.5 -translate-y-1/2 bg-[var(--color-brass)]"
          />
        </div>
      </div>
    </aside>
  );
}

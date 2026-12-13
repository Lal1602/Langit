"use client";

import { gsap } from "gsap";
import { useEffect, useRef, useState } from "react";
import { env, initEnv } from "@/lib/env";
import { fireIntro, onHeroReady } from "@/lib/intro";
import { lenisRef } from "@/lib/scroll";
import { getSkyState } from "@/lib/sky-store";
import { stageState } from "@/lib/stage-state";

const MIN_HPA = 950;
const MAX_HPA = 1050;

function hpaToNeedleAngle(hpa: number): number {
  const frac = Math.max(0, Math.min(1, (hpa - MIN_HPA) / (MAX_HPA - MIN_HPA)));
  return -125 + frac * 250; // degrees from 12 o'clock
}

/**
 * Brief barometric calibration veil (<= 1.6 s) shown on first visit only.
 * Skipped immediately on repeat session visits (`data-seen="1"`), `?motion=reduce`,
 * and deterministic QA clock (`?t=`), then lifts upward with a subtle Earth-horizon arc.
 */
export function SkyPreloader() {
  const [gone, setGone] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const needleRef = useRef<SVGGElement>(null);
  const readoutRef = useRef<HTMLSpanElement>(null);
  const arcRef = useRef<SVGPathElement>(null);

  useEffect(() => {
    initEnv();
    const root = rootRef.current;
    const html = document.documentElement;
    const shouldSkip =
      !root ||
      env.reduced ||
      env.lockedTime !== null ||
      html.hasAttribute("data-seen") ||
      html.hasAttribute("data-qa-time");

    if (shouldSkip) {
      stageState.held = false;
      const offHero = onHeroReady(() => {
        fireIntro();
        setGone(true);
      });
      const fallback = window.setTimeout(() => {
        fireIntro();
        setGone(true);
      }, 120);
      return () => {
        offHero();
        window.clearTimeout(fallback);
      };
    }

    lenisRef.current?.stop();
    stageState.held = true;

    const ready = {
      fonts: false,
      hero: false,
      gl: stageState.ready,
    };

    let alive = true;
    document.fonts?.ready.then(() => {
      if (alive) ready.fonts = true;
    });
    const offHero = onHeroReady(() => {
      if (alive) ready.hero = true;
    });
    const onGlReady = () => {
      if (alive) ready.gl = true;
    };
    window.addEventListener("langit:gl-ready", onGlReady, { once: true });

    // Hard safety ceiling (1.5 s) so a missing WebGL driver or slow font never traps the visitor.
    const giveUp = window.setTimeout(() => {
      ready.fonts = true;
      ready.hero = true;
      ready.gl = true;
    }, 1500);

    const minEnd = performance.now() + 720;
    let progress = 0;
    let shownText = "";
    let exiting = false;
    let exitTl: gsap.core.Timeline | null = null;

    const liftVeil = () => {
      if (exiting) return;
      exiting = true;
      gsap.ticker.remove(tick);
      stageState.held = false;

      exitTl = gsap
        .timeline({
          onComplete: () => {
            lenisRef.current?.start();
            setGone(true);
          },
        })
        .to(
          root.querySelectorAll("[data-cal-fade]"),
          { opacity: 0, y: -14, duration: 0.34, ease: "power2.in" },
          0.04,
        )
        .to(
          arcRef.current,
          { attr: { d: "M 0 0 H 1200 V 18 Q 600 68 0 18 Z" }, duration: 0.36, ease: "power2.in" },
          0.08,
        )
        .to(root, { yPercent: -100, duration: 0.78, ease: "expo.inOut" }, 0.14)
        .to(
          arcRef.current,
          { attr: { d: "M 0 0 H 1200 V 0 Q 600 0 0 0 Z" }, duration: 0.44, ease: "power2.out" },
          0.66,
        )
        .add(fireIntro, 0.48);
    };

    const tick = (_time: number, deltaMs: number) => {
      if (exiting) return;
      if (stageState.ready) ready.gl = true;
      const dt = Math.min(deltaMs, 80) / 1000;

      const allReady = ready.fonts && ready.hero && ready.gl;
      const cap = allReady
        ? 1
        : 0.25 + (ready.hero ? 0.22 : 0) + (ready.fonts ? 0.24 : 0) + (ready.gl ? 0.22 : 0);

      progress += (cap - progress) * (1 - Math.exp(-dt * 5.8)) + dt * 0.22;
      progress = Math.min(progress, cap);

      const targetHpa = getSkyState().weather.data.pressureHpa || 1013.25;
      const clampedTarget = Math.max(MIN_HPA, Math.min(MAX_HPA, targetHpa));
      const curHpa = MIN_HPA + (clampedTarget - MIN_HPA) * progress;

      if (needleRef.current) {
        needleRef.current.style.transform = `rotate(${hpaToNeedleAngle(curHpa).toFixed(2)}deg)`;
      }
      const nextText = `${curHpa.toFixed(1)} hPa`;
      if (readoutRef.current && nextText !== shownText) {
        shownText = nextText;
        readoutRef.current.textContent = nextText;
      }

      if (progress >= 0.995 && allReady && performance.now() >= minEnd) {
        liftVeil();
      }
    };

    gsap.ticker.add(tick);

    return () => {
      alive = false;
      gsap.ticker.remove(tick);
      exitTl?.kill();
      offHero();
      window.removeEventListener("langit:gl-ready", onGlReady);
      window.clearTimeout(giveUp);
      stageState.held = false;
      lenisRef.current?.start();
    };
  }, []);

  if (gone) return null;

  const ticks = Array.from({ length: 11 }, (_, idx) => {
    const hpa = MIN_HPA + idx * 10;
    const deg = hpaToNeedleAngle(hpa);
    const rad = ((deg - 90) * Math.PI) / 180;
    const major = idx % 2 === 0;
    const rOuter = 68;
    const rInner = major ? 58 : 62;
    return {
      hpa,
      major,
      x1: 84 + Math.cos(rad) * rInner,
      y1: 84 + Math.sin(rad) * rInner,
      x2: 84 + Math.cos(rad) * rOuter,
      y2: 84 + Math.sin(rad) * rOuter,
    };
  });

  return (
    <div
      ref={rootRef}
      className="sky-preloader fixed inset-0 z-[90] flex flex-col items-center justify-center bg-[var(--color-rag)] text-[var(--color-ink)]"
      aria-hidden="true"
    >
      <div className="flex flex-col items-center gap-6 px-6" data-cal-fade="">
        <p className="atlas-mono text-[var(--color-brass-ink)]">Nº 02 · LANGIT</p>

        {/* Brass aneroid barometer calibration dial (L4 geometric SVG) */}
        <svg className="h-44 w-44" viewBox="0 0 168 168">
          <circle cx="84" cy="84" r="76" fill="none" stroke="#16212C" strokeWidth="1" opacity="0.2" />
          <circle cx="84" cy="84" r="71" fill="none" stroke="#B89A58" strokeWidth="1.2" opacity="0.7" />
          {ticks.map((t) => (
            <line
              key={t.hpa}
              x1={t.x1.toFixed(1)}
              y1={t.y1.toFixed(1)}
              x2={t.x2.toFixed(1)}
              y2={t.y2.toFixed(1)}
              stroke={t.major ? "#16212C" : "#4C5B6B"}
              strokeWidth={t.major ? "1.3" : "0.9"}
              opacity={t.major ? "0.75" : "0.45"}
            />
          ))}

          {/* Rotating brass barometer needle */}
          <g
            ref={needleRef}
            style={{
              transformOrigin: "84px 84px",
              transform: `rotate(${hpaToNeedleAngle(MIN_HPA)}deg)`,
            }}
          >
            <line x1="84" y1="98" x2="84" y2="26" stroke="#6D5622" strokeWidth="1.8" strokeLinecap="round" />
            <circle cx="84" cy="84" r="4.5" fill="#16212C" />
            <circle cx="84" cy="84" r="2" fill="#B89A58" />
          </g>
        </svg>

        <div className="text-center">
          <p className="atlas-mono text-[var(--color-ink-soft)]">CALIBRATING ALTIMETER</p>
          <p className="mt-1.5 font-mono text-sm tabular-nums text-[var(--color-ink)]">
            <span ref={readoutRef}>950.0 hPa</span>
          </p>
        </div>
      </div>

      {/* Curved planetary horizon veil edge (never a wave) */}
      <svg
        className="pointer-events-none absolute top-full left-0 h-[10vh] w-full"
        viewBox="0 0 1200 72"
        preserveAspectRatio="none"
      >
        <path ref={arcRef} d="M 0 0 H 1200 V 0 Q 600 0 0 0 Z" fill="var(--color-rag)" />
      </svg>
    </div>
  );
}

"use client";

import { gsap } from "gsap";
import { useEffect, useRef, useState } from "react";
import {
  getLangitPreloadSnapshot,
  onLangitPreloadProgress,
  startLangitPreload,
} from "@/lib/asset-preloader";
import { env, initEnv } from "@/lib/env";
import { fireIntro, onHeroReady } from "@/lib/intro";
import { lenisRef } from "@/lib/scroll";
import { getSkyState } from "@/lib/sky-store";
import { stageState } from "@/lib/stage-state";

const MIN_HPA = 950;
const MAX_HPA = 1050;
const RING_RADIUS = 76;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

function hpaToNeedleAngle(hpa: number): number {
  const frac = Math.max(0, Math.min(1, (hpa - MIN_HPA) / (MAX_HPA - MIN_HPA)));
  return -125 + frac * 250; // degrees from 12 o'clock
}

/**
 * Full-asset barometric calibration splashscreen for Nº 02 · Langit:
 * - Always runs on initial visit AND every browser refresh (only skipped on `?motion=reduce` or `?t=` QA).
 * - Preloads & decodes all 17 site assets (7 WebGL hero cloudscape WebP layers + 10 zone instruments,
 *   landmarks & specimens) AND waits until WebGL SkyStage renders its full-texture frame (`uTexReady = 1`).
 * - Uses a velocity-clamped dedicated rAF progress governor (`dt <= 24ms`, `step <= 1.15/frame`) so the
 *   percentage (`00 → 100%`), brass barometer ring, and pressure needle glide 1-by-1 without jumping or freezing.
 * - Holds a brief 180ms luminous completion beat at `100%`, then lifts away in a 3-layer curved planetary
 *   horizon curtain (cotton rag + antique brass rim -> silver mist -> midnight indigo).
 */
export function SkyPreloader() {
  const [gone, setGone] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const veil1Ref = useRef<HTMLDivElement>(null);
  const veil1HemRef = useRef<SVGSVGElement>(null);
  const veil2Ref = useRef<HTMLDivElement>(null);
  const veil2HemRef = useRef<SVGSVGElement>(null);
  const curtainRef = useRef<HTMLDivElement>(null);
  const hemRef = useRef<SVGSVGElement>(null);
  const dialWrapRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<SVGCircleElement>(null);
  const needleRef = useRef<SVGGElement>(null);
  const pctRef = useRef<HTMLSpanElement>(null);
  const readoutRef = useRef<HTMLSpanElement>(null);
  const stageRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    initEnv();
    startLangitPreload();

    const root = rootRef.current;
    const html = document.documentElement;
    const shouldSkip =
      !root ||
      env.reduced ||
      env.lockedTime !== null ||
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
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const ready = {
      fonts: false,
      hero: false,
      gl: stageState.ready,
      assetsDone: getLangitPreloadSnapshot().done,
    };

    let assetSnap = getLangitPreloadSnapshot();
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

    const offAssets = onLangitPreloadProgress((snap) => {
      if (!alive) return;
      assetSnap = snap;
      if (snap.done) ready.assetsDone = true;
    });

    // Generous safety ceiling (7.5 s) so a missing WebGL driver or stalled network never traps the visitor.
    const giveUp = window.setTimeout(() => {
      ready.fonts = true;
      ready.hero = true;
      ready.gl = true;
      ready.assetsDone = true;
    }, 7500);

    let rafId = 0;
    let lastTs = performance.now();
    let displayVal = 0;
    let shownPct = -1;
    let shownHpa = "";
    let shownStage = "";
    let reached100At: number | null = null;
    let exiting = false;
    let exitTl: gsap.core.Timeline | null = null;

    const liftVeils = () => {
      if (exiting) return;
      exiting = true;
      window.cancelAnimationFrame(rafId);

      // Resume live WebGL cloud motion just before the curtain rises so clouds are already gliding smoothly!
      stageState.held = false;

      const fadeNodes = root.querySelectorAll("[data-cal-fade]");
      const veil1 = veil1Ref.current;
      const veil1Hem = veil1HemRef.current;
      const veil2 = veil2Ref.current;
      const veil2Hem = veil2HemRef.current;
      const curtain = curtainRef.current;
      const hem = hemRef.current;

      exitTl = gsap.timeline({
        onComplete: () => {
          document.body.style.overflow = prevOverflow;
          lenisRef.current?.start();
          setGone(true);
        },
      });

      exitTl.to(
        fadeNodes,
        { opacity: 0, y: -18, duration: 0.36, ease: "power2.in" },
        0,
      );
      if (hem) exitTl.to(hem, { scaleY: 1, duration: 0.34, ease: "power2.out" }, 0.04);
      if (veil2Hem) exitTl.to(veil2Hem, { scaleY: 1, duration: 0.34, ease: "power2.out" }, 0.14);
      if (veil1Hem) exitTl.to(veil1Hem, { scaleY: 1, duration: 0.34, ease: "power2.out" }, 0.24);

      // 3-layer planetary horizon sweep upward: cotton rag + brass rim -> silver mist -> midnight indigo
      if (curtain) {
        exitTl.to(curtain, { yPercent: -130, duration: 0.86, ease: "power3.inOut" }, 0.12);
      }
      if (veil2) {
        exitTl.to(veil2, { yPercent: -130, duration: 0.86, ease: "power3.inOut" }, 0.24);
      }
      if (veil1) {
        exitTl.to(veil1, { yPercent: -130, duration: 0.84, ease: "power3.inOut" }, 0.36);
      }
      exitTl.add(fireIntro, 0.56);
    };

    const tick = (now: number) => {
      if (!alive || exiting) return;
      if (stageState.ready) ready.gl = true;

      // Clamp dt to 24ms max so a hydration micro-hitch NEVER causes the counter to leap numbers!
      const dt = Math.min(Math.max(now - lastTs, 4), 24) / 1000;
      lastTs = now;

      const assetRatio =
        assetSnap.total > 0 ? Math.min(1, assetSnap.loaded / assetSnap.total) : 1;
      const allReady = ready.fonts && ready.hero && ready.gl && ready.assetsDone;

      const realTarget = allReady
        ? 100
        : Math.min(
            98,
            (ready.fonts ? 12 : 0) +
              (ready.hero ? 8 : 0) +
              assetRatio * 65 +
              (ready.gl ? 15 : 0),
          );

      // Velocity-clamped 1-by-1 smooth glide (max ~68%/s, hard step cap <= 1.15 per frame)
      if (displayVal < realTarget) {
        const gap = realTarget - displayVal;
        const desiredStep = Math.min(gap, (gap * 4.8 + 26) * dt);
        const clampedStep = Math.min(desiredStep, 68 * dt, 1.15);
        displayVal = Math.min(realTarget, displayVal + Math.max(clampedStep, 0));
      }
      if (allReady && realTarget - displayVal < 0.08) {
        displayVal = 100;
      }

      const norm = Math.max(0, Math.min(1, displayVal / 100));
      const pctInt = Math.min(100, Math.floor(displayVal + 0.001));

      if (pctInt !== shownPct) {
        shownPct = pctInt;
        if (pctRef.current) {
          pctRef.current.textContent = `${String(pctInt).padStart(2, "0")}%`;
        }
      }

      if (ringRef.current) {
        ringRef.current.style.strokeDashoffset = (RING_CIRCUMFERENCE * (1 - norm)).toFixed(2);
      }

      const targetHpa = getSkyState().weather.data.pressureHpa || 1013.25;
      const clampedTarget = Math.max(MIN_HPA, Math.min(MAX_HPA, targetHpa));
      const curHpa = MIN_HPA + (clampedTarget - MIN_HPA) * norm;

      if (needleRef.current) {
        needleRef.current.style.transform = `rotate(${hpaToNeedleAngle(curHpa).toFixed(2)}deg)`;
      }
      const nextHpa = `${curHpa.toFixed(1)} hPa`;
      if (readoutRef.current && nextHpa !== shownHpa) {
        shownHpa = nextHpa;
        readoutRef.current.textContent = nextHpa;
      }

      let nextStage: string;
      if (pctInt >= 100 && allReady) {
        nextStage = "ATMOSPHERE CALIBRATED · READY";
      } else if (assetSnap.heroLoaded < assetSnap.heroTotal) {
        nextStage = `LOADING 7-LAYER CLOUDSCAPE · ${assetSnap.heroLoaded}/${assetSnap.heroTotal}`;
      } else if (assetSnap.loaded < assetSnap.total) {
        nextStage = `DECODING PLATES & INSTRUMENTS · ${assetSnap.loaded}/${assetSnap.total}`;
      } else if (!ready.gl) {
        nextStage = "WARMING WEBGL ATMOSPHERE";
      } else {
        nextStage = "CALIBRATING BAROMETRIC DATUM";
      }
      if (stageRef.current && nextStage !== shownStage) {
        shownStage = nextStage;
        stageRef.current.textContent = nextStage;
      }

      if (pctInt >= 100 && allReady) {
        if (reached100At === null) {
          reached100At = now;
          if (dialWrapRef.current) {
            gsap.to(dialWrapRef.current, {
              scale: 1.025,
              duration: 0.16,
              ease: "power2.out",
            });
          }
        }
        // Brief 180ms luminous beat at 100% before lifting the 3-layer horizon curtain
        if (now - reached100At >= 180) {
          liftVeils();
          return;
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      alive = false;
      window.cancelAnimationFrame(rafId);
      exitTl?.kill();
      offHero();
      offAssets();
      window.removeEventListener("langit:gl-ready", onGlReady);
      window.clearTimeout(giveUp);
      stageState.held = false;
      document.body.style.overflow = prevOverflow;
      lenisRef.current?.start();
    };
  }, []);

  if (gone) return null;

  const ticks = Array.from({ length: 11 }, (_, idx) => {
    const hpa = MIN_HPA + idx * 10;
    const deg = hpaToNeedleAngle(hpa);
    const rad = ((deg - 90) * Math.PI) / 180;
    const major = idx % 2 === 0;
    const rOuter = 66;
    const rInner = major ? 56 : 60;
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
      className="sky-preloader fixed inset-0 z-[90] overflow-hidden"
      aria-hidden="true"
    >
      {/* Layer 1 (Back): Deep Midnight-Indigo Stratospheric Veil */}
      <div
        ref={veil1Ref}
        className="pointer-events-none absolute inset-0 overflow-visible bg-[#101B30] will-change-transform"
      >
        <svg
          ref={veil1HemRef}
          viewBox="0 0 1440 200"
          preserveAspectRatio="none"
          style={{ transform: "scaleY(0)" }}
          className="absolute inset-x-0 top-full h-[clamp(110px,18vh,190px)] w-full origin-top"
        >
          <path d="M 0 0 L 1440 0 Q 720 200 0 0 Z" fill="#101B30" />
        </svg>
      </div>

      {/* Layer 2 (Mid): Luminous Silver-Mist Cloud Shelf */}
      <div
        ref={veil2Ref}
        className="pointer-events-none absolute inset-0 overflow-visible will-change-transform"
        style={{ background: "linear-gradient(180deg, #CFD9E4 0%, #B4C4D5 100%)" }}
      >
        <svg
          ref={veil2HemRef}
          viewBox="0 0 1440 200"
          preserveAspectRatio="none"
          style={{ transform: "scaleY(0)" }}
          className="absolute inset-x-0 top-full h-[clamp(110px,18vh,190px)] w-full origin-top"
        >
          <path d="M 0 0 L 1440 0 Q 720 200 0 0 Z" fill="#B4C4D5" />
        </svg>
      </div>

      {/* Layer 3 (Front): Archival Cotton Rag + Brass Aneroid Barometer & Continuous Progress Ring */}
      <div
        ref={curtainRef}
        className="relative flex h-full w-full flex-col items-center justify-center overflow-visible bg-[var(--color-rag)] text-[var(--color-ink)] will-change-transform"
      >
        <div ref={dialWrapRef} className="flex flex-col items-center gap-6 px-6 will-change-transform" data-cal-fade="">
          <p className="atlas-mono text-[var(--color-brass-ink)]">Nº 02 · LANGIT</p>

          {/* Brass aneroid barometer with GPU-composited outer meridian & continuous 60fps progress ring */}
          <svg className="h-48 w-48 overflow-visible" viewBox="0 0 168 168">
            {/* Subtle compositor-thread rotating meridian ring (never looks frozen) */}
            <circle
              cx="84"
              cy="84"
              r="82"
              fill="none"
              stroke="#6D5622"
              strokeWidth="0.75"
              strokeDasharray="2 7"
              opacity="0.34"
              className="sky-preloader-orbit"
            />
            {/* Background progress track */}
            <circle cx="84" cy="84" r={RING_RADIUS} fill="none" stroke="#16212C" strokeWidth="1" opacity="0.14" />
            {/* Smooth continuous brass progress arc (0% -> 100%) */}
            <circle
              ref={ringRef}
              cx="84"
              cy="84"
              r={RING_RADIUS}
              fill="none"
              stroke="#B6914A"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeDasharray={RING_CIRCUMFERENCE.toFixed(2)}
              strokeDashoffset={RING_CIRCUMFERENCE.toFixed(2)}
              transform="rotate(-90 84 84)"
            />
            <circle cx="84" cy="84" r="70" fill="none" stroke="#B89A58" strokeWidth="1" opacity="0.55" />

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
              <line x1="84" y1="98" x2="84" y2="27" stroke="#6D5622" strokeWidth="1.8" strokeLinecap="round" />
              <circle cx="84" cy="84" r="4.5" fill="#16212C" />
              <circle cx="84" cy="84" r="2" fill="#B89A58" />
            </g>
          </svg>

          <div className="flex flex-col items-center text-center">
            <p
              ref={stageRef}
              className="atlas-mono text-[10px] tracking-[0.16em] text-[var(--color-ink-soft)]"
            >
              LOADING 7-LAYER CLOUDSCAPE · 0/7
            </p>
            <div className="mt-2 flex items-baseline gap-3 font-mono tabular-nums">
              <span ref={pctRef} className="text-lg font-medium tracking-[0.06em] text-[var(--color-ink)]">
                00%
              </span>
              <span className="text-xs text-[var(--color-ink-soft)]/50">·</span>
              <span ref={readoutRef} className="text-sm text-[var(--color-brass-ink)]">
                950.0 hPa
              </span>
            </div>
          </div>
        </div>

        {/* Curved planetary bottom hem trimmed with antique brass leading horizon hairline */}
        <svg
          ref={hemRef}
          viewBox="0 0 1440 200"
          preserveAspectRatio="none"
          style={{ transform: "scaleY(0)" }}
          className="pointer-events-none absolute inset-x-0 top-full h-[clamp(110px,18vh,190px)] w-full origin-top overflow-visible"
        >
          <path d="M 0 0 L 1440 0 Q 720 200 0 0 Z" fill="var(--color-rag)" />
          <path
            d="M 0 0 Q 720 200 1440 0"
            fill="none"
            stroke="#B6914A"
            strokeWidth="2.2"
            strokeOpacity="0.88"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </div>
    </div>
  );
}

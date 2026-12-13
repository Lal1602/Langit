"use client";

import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Fragment, useEffect, useRef, type CSSProperties } from "react";
import { BirdFlock } from "@/components/canvas/BirdFlock";
import { ZoneHeader } from "@/components/ui/ZoneHeader";
import { release, zones } from "@/content/copy";
import { byTier, env, initEnv } from "@/lib/env";
import { atmosphereAt } from "@/lib/isa";
import { clamp, seeded } from "@/lib/math";
import { scroll } from "@/lib/scroll";
import { stageState } from "@/lib/stage-state";
import { tickWhileVisible } from "@/lib/ticker";

interface WindFilament {
  x: number;
  y: number;
  len: number;
  width: number;
  speed: number;
  alpha: number;
  isMote: boolean;
  swayPhase: number;
}

/**
 * 04 · Lepas (0 -> 2 km) — Pure Hardware-Composited Native CSS Sticky Liftoff.
 * - Zero GSAP `pin: true` (eliminates anticipatePin snap / teleport feeling completely!).
 * - Zero dead zone: the instant the sticky viewport engages at `top: 0` (progress 0.00),
 *   the warm cotton-rag meadow dissolves into open 3D WebGL sky, the chapter header
 *   transitions seamlessly from dark rag ink to cloud ink, and every character of
 *   "Let go of the line." lifts and scatters immediately on the thermal updraft.
 * - Zero 2D oval cloud circles: WebGL SkyStage renders real 3D Z-zoom volumetric clouds
 *   behind while this lightweight canvas draws only crisp rushing wind filaments & motes.
 */
export function ReleaseStage() {
  const z = zones[3];
  const headingStyle = { "--atlas-wght": z.displayWeight } as CSSProperties;

  const sectionRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const telemetryRef = useRef<HTMLParagraphElement>(null);
  const altNumRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    initEnv();
    const section = sectionRef.current;
    const canvas = canvasRef.current;
    if (!section) return;

    gsap.registerPlugin(ScrollTrigger);

    let progress = env.reduced ? 1 : 0;
    let lastTelemetry = "";
    let lastAltNum = "";

    const updateTelemetry = (p: number) => {
      progress = clamp(p, 0, 1);
      stageState.releaseProgress = progress;

      const altM = Math.round(progress * 2000);
      const isa = atmosphereAt(altM);
      const nextAltNum = `${altM.toLocaleString("en-US")} m`;
      if (altNumRef.current && nextAltNum !== lastAltNum) {
        lastAltNum = nextAltNum;
        altNumRef.current.textContent = nextAltNum;
      }

      const nextText =
        altM >= 1960
          ? release.telemetry
          : `BOUNDARY LAYER · ${isa.pressureHpa.toFixed(0)} HPA · ${isa.tempC.toFixed(1)} °C`;
      if (telemetryRef.current && nextText !== lastTelemetry) {
        lastTelemetry = nextText;
        telemetryRef.current.textContent = nextText;
      }
    };

    updateTelemetry(env.reduced ? 1 : 0);

    const ctx = gsap.context(() => {
      if (env.reduced) {
        ScrollTrigger.create({
          trigger: section,
          start: "top bottom",
          end: "bottom top",
          onUpdate: (self) => updateTelemetry(self.progress),
        });
        return;
      }

      const veil = section.querySelector("[data-release-veil]");
      const headerLight = section.querySelector("[data-release-header-light]");
      const headerSky = section.querySelector("[data-release-header-sky]");
      const windChars = section.querySelectorAll("[data-wind-phrase] .wind-ch");
      const countdown = section.querySelectorAll("[data-count-step]");
      const countdownRule = section.querySelector("[data-count-rule]");
      const soarRule = section.querySelector("[data-soar-rule]");
      const soarTitle = section.querySelector("[data-soar-title]");
      const soarMeta = section.querySelectorAll("[data-soar-meta]");

      // Native CSS `position: sticky` holds the inner viewport cleanly from `top top` -> `bottom bottom`
      // with zero JS repositioning, zero pin-spacer reflow, and zero teleport snap!
      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: section,
          start: "top top",
          end: "bottom bottom",
          scrub: 0.45,
          invalidateOnRefresh: true,
          onUpdate: (self) => updateTelemetry(self.progress),
          onLeaveBack: () => updateTelemetry(0),
        },
      });

      // 1. Pixel-0 dissolution: warm launch-field cotton rag melts immediately into 3D open WebGL sky
      tl.fromTo(veil, { opacity: 1 }, { opacity: 0, duration: 0.36, ease: "power1.inOut" }, 0.0);

      // 2. Seamless WCAG AAA header cross-fade: keep dark rag ink legible through early melt, then flip cleanly to cloud ink
      tl.fromTo(headerLight, { opacity: 1 }, { opacity: 0, duration: 0.16, ease: "power1.out" }, 0.18);
      tl.fromTo(headerSky, { opacity: 0 }, { opacity: 1, duration: 0.18, ease: "power1.in" }, 0.2);

      // 3. Countdown marks & hairline lift smoothly out of frame immediately from 0.00
      tl.to(
        countdown,
        { opacity: 0, y: -16, stagger: 0.03, duration: 0.22, ease: "power2.in" },
        0.02,
      );
      tl.to(countdownRule, { opacity: 0, duration: 0.2, ease: "power1.in" }, 0.08);

      // 4. Every character of "Let go of the line." immediately catches the updraft (zero static hold!)
      tl.fromTo(
        windChars,
        { yPercent: 0, x: 0, opacity: 1, scale: 1, rotate: 0 },
        {
          yPercent: (i: number) => -155 - (i % 5) * 38,
          x: (i: number) => ((i % 3) - 1) * 20,
          opacity: 0,
          scale: 0.48,
          rotate: (i: number) => (i % 2 ? 15 : -13),
          stagger: { each: 0.011, from: "random" },
          duration: 0.36,
          ease: "power2.in",
        },
        0.01,
      );

      // 5. Monumental brass meridian rule draws wide & italic "Lepas" blooms cleanly from atmospheric haze
      tl.fromTo(
        soarRule,
        { scaleX: 0, opacity: 0 },
        { scaleX: 1, opacity: 0.7, duration: 0.26, ease: "power2.out" },
        0.34,
      );
      tl.fromTo(
        soarTitle,
        { yPercent: 22, scale: 0.94, opacity: 0, filter: "blur(10px)" },
        {
          yPercent: 0,
          scale: 1,
          opacity: 1,
          filter: "blur(0px)",
          duration: 0.36,
          ease: "power2.out",
        },
        0.36,
      );
      tl.fromTo(
        soarMeta,
        { y: 16, opacity: 0 },
        { y: 0, opacity: 1, stagger: 0.06, duration: 0.28, ease: "power2.out" },
        0.5,
      );
      // Gentle breathing hold at peak ascent before sticky naturally lifts into 05 · Troposfer
      tl.to({}, { duration: 0.16 });
    }, section);

    // Lightweight atmospheric wind filaments & sunlit boundary-layer air motes rushing downward
    // (pure 3D volumetric clouds live in WebGL SkyStage behind — zero 2D flat cloud ovals!).
    let stopCanvas: (() => void) | null = null;
    if (canvas) {
      const rand = seeded(40219);
      const count = byTier(62, 38, 20);
      const filaments: WindFilament[] = Array.from({ length: count }, (_, idx) => {
        const isMote = idx >= Math.floor(count * 0.52);
        return {
          x: rand(),
          y: rand(),
          len: isMote ? 1.2 + rand() * 1.8 : 26 + rand() * 68,
          width: isMote ? 1.0 : 0.8 + rand() * 1.15,
          speed: isMote ? 0.22 + rand() * 0.36 : 0.48 + rand() * 0.65,
          alpha: isMote ? 0.18 + rand() * 0.3 : 0.12 + rand() * 0.22,
          isMote,
          swayPhase: rand() * Math.PI * 2,
        };
      });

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
        const g = canvas.getContext("2d");
        if (!g) return;

        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        g.clearRect(0, 0, cw, ch);

        const vis = clamp((progress - 0.08) * 2.5, 0, 1);
        if (vis <= 0.005) return;

        const velocityBoost = clamp(Math.abs(scroll.velocity) * 0.02, 0, 2.0);
        const liftFactor = 0.26 + Math.sin(progress * Math.PI) * 1.65 + velocityBoost;

        for (const f of filaments) {
          if (!env.reduced) {
            f.y += f.speed * liftFactor * dt;
            if (f.y > 1.16) {
              f.y = -0.16;
              f.x = (f.x + 0.37) % 1;
            }
          }

          const sway = Math.sin(time * 0.7 + f.swayPhase) * (f.isMote ? 10 : 4);
          const px = f.x * cw + sway;
          const py = f.y * ch;
          const a = f.alpha * vis;
          if (a <= 0.004) continue;

          if (f.isMote) {
            g.fillStyle = `rgba(247, 245, 240, ${a.toFixed(3)})`;
            g.beginPath();
            g.arc(px, py, f.len, 0, Math.PI * 2);
            g.fill();
          } else {
            const stretch = f.len * (0.68 + liftFactor * 0.88);
            const grad = g.createLinearGradient(px, py - stretch, px, py);
            grad.addColorStop(0, "rgba(247, 245, 240, 0)");
            grad.addColorStop(0.7, `rgba(232, 239, 246, ${(a * 0.65).toFixed(3)})`);
            grad.addColorStop(1, `rgba(247, 245, 240, ${a.toFixed(3)})`);
            g.strokeStyle = grad;
            g.lineWidth = f.width;
            g.beginPath();
            g.moveTo(px, py - stretch);
            g.lineTo(px, py);
            g.stroke();
          }
        }
      };

      if (env.reduced) {
        drawFrame(0, 0);
      } else {
        stopCanvas = tickWhileVisible(section, (time, dt) => drawFrame(time, dt), "20% 0px");
      }
    }

    return () => {
      stopCanvas?.();
      ctx.revert();
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      id={z.id}
      className="zone sky-band-release relative h-[235vh] text-[var(--color-cloud)] [html[data-motion=reduce]_&]:h-auto [html[data-motion=reduce]_&]:min-h-[85svh]"
      suppressHydrationWarning
      data-axis-from={z.axisFrom}
      data-axis-to={z.axisTo}
      data-axis-scale={z.axisScale}
      data-zone={z.idName}
      data-zone-en={z.en}
      data-surface={z.surface}
      data-atmosphere={z.atmosphere}
    >
      {/* Pure CSS sticky viewport: zero JS pin teleport, buttery 60fps hardware compositing */}
      <div className="sticky top-0 flex h-svh min-h-[600px] flex-col overflow-hidden [html[data-motion=reduce]_&]:static [html[data-motion=reduce]_&]:h-auto [html[data-motion=reduce]_&]:min-h-[85svh]">
        {/* Scroll-dissolved warm cotton-rag launch veil (seamlessly continues 03 · Padang) */}
        <div
          data-release-veil=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[1] bg-[var(--color-rag)] [html[data-motion=reduce]_&]:opacity-0"
        />

        {/* Crisp downward-rushing wind filaments & sunlit air motes (3D clouds render in WebGL SkyStage) */}
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[2] h-full w-full"
        />

        <BirdFlock tone="light" count={8} className="z-[3] opacity-70" />

        {/* Dual-tone cross-fading chapter ledger: WCAG AAA contrast on BOTH cream rag & open sky */}
        <div className="atlas-wrap relative z-10 pt-20 sm:pt-24">
          <div className="relative">
            <div
              data-release-header-light=""
              className="text-[var(--color-ink)] [html[data-motion=reduce]_&]:opacity-0"
            >
              <ZoneHeader zone={z} tone="light" />
            </div>
            <div
              data-release-header-sky=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 text-[var(--color-cloud)] opacity-0 [html[data-motion=reduce]_&]:opacity-100"
            >
              <ZoneHeader zone={z} tone="sky" />
            </div>
          </div>

          <div
            data-count-rule=""
            className="mt-5 flex items-center justify-between border-b border-[var(--color-ink)]/16 pb-3 text-[var(--color-ink)] [html[data-motion=reduce]_&]:opacity-0"
          >
            {release.countdown.map((mark) => (
              <span key={mark} data-count-step="" className="atlas-mono text-[10px] opacity-75">
                {mark}
              </span>
            ))}
          </div>
        </div>

        {/* Center Stage: Act I ("Let go of the line." scatters on updraft) -> Act II ("Lepas" blooms) */}
        <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 text-center">
          {/* Act I — Wind-scattered release phrase */}
          <p
            data-wind-phrase=""
            className="atlas-display text-[clamp(2.8rem,7.2vw,7.4rem)] leading-[0.98] text-[var(--color-ink)] [html[data-motion=reduce]_&]:hidden"
          >
            <span className="sr-only">{release.moment}</span>
            {release.moment.split(" ").map((word, wIdx, words) => (
              <Fragment key={wIdx}>
                <span className="whitespace-nowrap" aria-hidden="true">
                  {Array.from(word).map((ch, cIdx) => (
                    <span key={cIdx} className="wind-ch inline-block will-change-transform">
                      {ch}
                    </span>
                  ))}
                </span>
                {wIdx < words.length - 1 ? " " : null}
              </Fragment>
            ))}
          </p>

          {/* Act II — Monumental soaring "Lepas" emerging cleanly out of 3D volumetric haze */}
          <div className="pointer-events-none absolute inset-x-6 top-1/2 flex -translate-y-1/2 flex-col items-center">
            <span
              data-soar-rule=""
              aria-hidden="true"
              className="mb-3 flex items-center gap-3 opacity-0 [html[data-motion=reduce]_&]:opacity-70"
            >
              <span className="h-px w-12 bg-[var(--color-brass-sky)] sm:w-20" />
              <span className="size-1.5 rotate-45 border border-[var(--color-brass-sky)]" />
              <span className="h-px w-12 bg-[var(--color-brass-sky)] sm:w-20" />
            </span>

            <h2
              data-soar-title=""
              style={headingStyle}
              className="atlas-italic text-[clamp(4.8rem,13.5vw,13.5rem)] leading-[0.88] text-[var(--color-cloud)] opacity-0 [text-shadow:0_12px_44px_rgba(8,12,21,0.35)] [html[data-motion=reduce]_&]:opacity-100"
            >
              {release.call}
            </h2>

            <p
              data-soar-meta=""
              className="atlas-mono mt-4 tracking-[0.18em] text-[var(--color-brass-sky)] opacity-0 [html[data-motion=reduce]_&]:opacity-95"
            >
              {release.callEn} · <span ref={altNumRef} className="tabular-nums">0 m</span>
            </p>

            <p
              data-soar-meta=""
              className="atlas-lede mt-4 max-w-xl text-sm text-[var(--color-cloud)]/92 opacity-0 sm:text-base [html[data-motion=reduce]_&]:opacity-90"
            >
              {release.body}
            </p>

            <p
              ref={telemetryRef}
              data-soar-meta=""
              className="atlas-mono mt-5 border-t border-[var(--color-cloud)]/22 pt-3 text-[10px] tracking-[0.14em] text-[var(--color-cloud-sky)] opacity-0 [html[data-motion=reduce]_&]:opacity-85"
            >
              {release.telemetry}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

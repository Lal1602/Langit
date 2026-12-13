"use client";

import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { SplitText as SplitTextT } from "gsap/SplitText";
import { useEffect } from "react";
import { env, initEnv } from "@/lib/env";
import { onZoneHydrated } from "@/lib/hydrated";
import { onIntro } from "@/lib/intro";

/**
 * Single choreography & Motion-Frame engine for Nº 02 · Langit (1 shared gsap.ticker):
 * - Syncs hero (`[data-hero-enter]`) bloom cleanly with `onIntro()`.
 * - Wires declarative scroll-driven ascent primitives strictly per committed
 *   `<Suspense>` zone via `onZoneHydrated(zoneId)` — guaranteeing zero React 19
 *   selective-hydration mismatches on SSR HTML!
 *   * `[data-ascent-lines]`   masked display-headline upward rise + subtle organic tilt (2.2° -> 0°)
 *   * `[data-ascent-reveal]`  SplitText line-by-line buoyancy reveal
 *   * `[data-scrub-words]`    scroll-scrubbed word-by-word illumination (0.16 -> 1)
 *   * `[data-speed]`          deep vertical parallax for giant outline numerals & floating layers
 *   * `[data-ascent-frame]`   cinematic motion frame (clip-path unveil + y rise + scale settle)
 *   * `[data-ascent-stagger]` staggered metric/list item reveals (`[data-stagger-item]`)
 *   * `[data-lift]`           desktop-only scroll-scrubbed upward parallax
 *   * `[data-arc-draw]`       scroll-scrubbed Earth-curvature SVG stroke draw-in
 *   * `[data-tilt-3d]`        subtle ±2.4° 3D mouse-perspective tilt on fine-pointer specimens
 * - Respects `?motion=reduce` / `prefers-reduced-motion`: leaves all content immediately visible.
 */
export function MotionManager() {
  useEffect(() => {
    initEnv();
    gsap.registerPlugin(ScrollTrigger);
    const root = document.documentElement;

    if (env.reduced) {
      root.dataset.motionReady = "reduced";
      return;
    }

    const splits: SplitTextT[] = [];
    const tiltCleanups: Array<() => void> = [];
    const wiredZones = new Set<string>();
    const pendingZones = new Set<string>();
    const ctx = gsap.context(() => {});
    const mm = gsap.matchMedia();

    let SplitTextCtor: typeof SplitTextT | null = null;
    let cancelled = false;

    const alreadyVisible = (el: HTMLElement) =>
      el.getBoundingClientRect().top < window.innerHeight * 0.9;

    const wireLines = (el: HTMLElement) => {
      if (alreadyVisible(el)) return;
      const targets = el.querySelectorAll<HTMLElement>(".ascent-line");
      if (!targets.length) return;
      gsap.fromTo(
        targets,
        { yPercent: 112, rotate: 2.2, opacity: 0.001, transformOrigin: "0% 100%" },
        {
          yPercent: 0,
          rotate: 0,
          opacity: 1,
          duration: 1.38,
          ease: "expo.out",
          stagger: 0.09,
          clearProps: "transform,opacity",
          scrollTrigger: { trigger: el, start: "top 90%", once: true },
        },
      );
    };

    const wireScrubWords = (el: HTMLElement) => {
      const words = el.querySelectorAll<HTMLElement>(".w");
      if (!words.length) return;
      gsap.fromTo(
        words,
        { opacity: 0.16 },
        {
          opacity: 1,
          stagger: 0.08,
          ease: "none",
          scrollTrigger: { trigger: el, start: "top 84%", end: "bottom 48%", scrub: 0.55 },
        },
      );
    };

    const wireSpeed = (el: HTMLElement) => {
      const speed = parseFloat(el.dataset.speed ?? "0");
      if (!Number.isFinite(speed) || speed === 0) return;
      gsap.fromTo(
        el,
        { yPercent: -speed * 42 },
        {
          yPercent: speed * 42,
          ease: "none",
          scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: true },
        },
      );
    };

    const wireFrame = (el: HTMLElement) => {
      if (alreadyVisible(el)) return;
      gsap.fromTo(
        el,
        {
          y: 34,
          scale: 0.975,
          opacity: 0.001,
          clipPath: "inset(6% 0% 0% 0%)",
        },
        {
          y: 0,
          scale: 1,
          opacity: 1,
          clipPath: "inset(0% 0% 0% 0%)",
          duration: 1.15,
          ease: "expo.out",
          clearProps: "transform,opacity,clipPath",
          scrollTrigger: { trigger: el, start: "top 92%", once: true },
        },
      );
    };

    const wireStagger = (el: HTMLElement) => {
      if (alreadyVisible(el)) return;
      const items = el.querySelectorAll<HTMLElement>("[data-stagger-item]");
      if (!items.length) return;
      gsap.fromTo(
        items,
        { y: 22, opacity: 0.001 },
        {
          y: 0,
          opacity: 1,
          duration: 0.95,
          ease: "expo.out",
          stagger: 0.075,
          clearProps: "transform,opacity",
          scrollTrigger: { trigger: el, start: "top 92%", once: true },
        },
      );
    };

    const wireArcDraw = (el: HTMLElement) => {
      if (alreadyVisible(el)) return;
      const paths = el.querySelectorAll<SVGPathElement>("path[data-arc-stroke]");
      if (!paths.length) return;
      paths.forEach((path) => {
        const len = path.getTotalLength();
        if (!Number.isFinite(len) || len <= 0) return;
        gsap.set(path, { strokeDasharray: len, strokeDashoffset: len });
        gsap.to(path, {
          strokeDashoffset: 0,
          ease: "none",
          scrollTrigger: {
            trigger: el,
            start: "top 95%",
            end: "top 48%",
            scrub: 0.45,
          },
        });
      });
    };

    const wireLift = (el: HTMLElement) => {
      const strength = parseFloat(el.dataset.lift ?? "16");
      if (!Number.isFinite(strength) || strength === 0) return;
      mm.add("(min-width: 1024px)", () => {
        gsap.fromTo(
          el,
          { y: strength },
          {
            y: -strength,
            ease: "none",
            scrollTrigger: {
              trigger: el,
              start: "top bottom",
              end: "bottom top",
              scrub: 0.55,
            },
          },
        );
      });
    };

    const wireTilt3d = (el: HTMLElement) => {
      if (!env.fine) return;
      const rx = gsap.quickTo(el, "rotationX", { duration: 0.55, ease: "power3.out" });
      const ry = gsap.quickTo(el, "rotationY", { duration: 0.55, ease: "power3.out" });
      gsap.set(el, { transformPerspective: 1100, transformStyle: "preserve-3d" });

      const onMove = (e: PointerEvent) => {
        const r = el.getBoundingClientRect();
        const nx = ((e.clientX - r.left) / Math.max(1, r.width) - 0.5) * 2;
        const ny = ((e.clientY - r.top) / Math.max(1, r.height) - 0.5) * 2;
        rx(-ny * 2.6);
        ry(nx * 2.6);
      };
      const onLeave = () => {
        rx(0);
        ry(0);
      };
      el.addEventListener("pointermove", onMove);
      el.addEventListener("pointerleave", onLeave);
      tiltCleanups.push(() => {
        el.removeEventListener("pointermove", onMove);
        el.removeEventListener("pointerleave", onLeave);
        gsap.set(el, { clearProps: "rotationX,rotationY,transformPerspective,transformStyle" });
      });
    };

    const wireReveal = (el: HTMLElement) => {
      if (!SplitTextCtor || alreadyVisible(el)) return;
      splits.push(
        SplitTextCtor.create(el, {
          type: "lines",
          mask: "lines",
          aria: "none",
          autoSplit: true,
          onSplit(self) {
            return gsap.fromTo(
              self.lines,
              { yPercent: 98, opacity: 0.001 },
              {
                yPercent: 0,
                opacity: 1,
                duration: 1.12,
                ease: "expo.out",
                stagger: 0.06,
                clearProps: "transform,opacity",
                scrollTrigger: { trigger: el, start: "top 92%", once: true },
              },
            );
          },
        }),
      );
    };

    const wireZone = (zoneId: string) => {
      if (cancelled || wiredZones.has(zoneId)) return;
      if (!SplitTextCtor) {
        pendingZones.add(zoneId);
        return;
      }

      const section = document.getElementById(zoneId);
      if (!section) return;
      wiredZones.add(zoneId);

      window.requestAnimationFrame(() => {
        if (cancelled) return;
        ctx.add(() => {
          section.querySelectorAll<HTMLElement>("[data-ascent-lines]").forEach(wireLines);
          section.querySelectorAll<HTMLElement>("[data-ascent-reveal]").forEach(wireReveal);
          section.querySelectorAll<HTMLElement>("[data-scrub-words]").forEach(wireScrubWords);
          section.querySelectorAll<HTMLElement>("[data-speed]").forEach(wireSpeed);
          section.querySelectorAll<HTMLElement>("[data-ascent-frame]").forEach(wireFrame);
          section.querySelectorAll<HTMLElement>("[data-ascent-stagger]").forEach(wireStagger);
          section.querySelectorAll<HTMLElement>("[data-arc-draw]").forEach(wireArcDraw);
          section.querySelectorAll<HTMLElement>("[data-lift]").forEach(wireLift);
          section.querySelectorAll<HTMLElement>("[data-tilt-3d]").forEach(wireTilt3d);
        });
        root.dataset.motionReady = "1";
        ScrollTrigger.refresh();
      });
    };

    // 1. Hero entrance choreography synced cleanly with SkyPreloader completion.
    const offIntro = onIntro(() => {
      if (cancelled) return;
      const heroItems = document.querySelectorAll<HTMLElement>("[data-hero-enter]");
      if (!heroItems.length) return;
      ctx.add(() => {
        gsap.fromTo(
          heroItems,
          { y: 22, opacity: 0.001 },
          {
            y: 0,
            opacity: 1,
            duration: 1.1,
            ease: "expo.out",
            stagger: 0.085,
            clearProps: "transform,opacity",
          },
        );
      });
    });

    // 2. Subscribe to deterministic per-zone Suspense commit beacons.
    const offZones = onZoneHydrated((zoneId) => {
      wireZone(zoneId);
    });

    // 3. Load SplitText asynchronously, then flush any zones that committed before it arrived.
    void import("gsap/SplitText").then(({ SplitText }) => {
      if (cancelled) return;
      gsap.registerPlugin(SplitText);
      SplitTextCtor = SplitText;
      root.dataset.motionReady = "1";
      pendingZones.forEach((zoneId) => wireZone(zoneId));
      pendingZones.clear();
    });

    return () => {
      cancelled = true;
      offIntro();
      offZones();
      tiltCleanups.forEach((fn) => fn());
      mm.revert();
      ctx.revert();
      splits.forEach((s) => s.revert());
      delete root.dataset.motionReady;
    };
  }, []);

  return null;
}

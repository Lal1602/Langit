"use client";

import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { useEffect } from "react";
import { updateAudioEnvironment } from "@/lib/audio";
import { atmosphereAt, axis, measureAxis, surfaceAt, updateAxis } from "@/lib/axis";
import { env, initEnv } from "@/lib/env";
import { onZoneHydrated } from "@/lib/hydrated";
import { reportLenisLerp } from "@/lib/live-fetch";
import { lerp, smoothstep } from "@/lib/math";
import { installPointer } from "@/lib/pointer";
import { lenisRef, scroll } from "@/lib/scroll";
import { getSkyState, initSkyStore } from "@/lib/sky-store";
import { stageState } from "@/lib/stage-state";
import { addTick } from "@/lib/ticker";

/**
 * Boots the shared invisible runtime:
 * - device tier & QA parameters (initEnv)
 * - unified passive pointer tracker (installPointer)
 * - GSAP ScrollTrigger + Lenis driven by a single gsap.ticker loop
 * - physical altitude axis (0 m -> 100 km) & 3-state WCAG AA chrome surface
 * - thinning-air scroll ergonomics: Lenis lerp loosens gently from 0.10 to 0.125
 *   as the ascent passes from the upper troposphere (12 km) into the mesosphere (50 km)
 * - [data-inview] visibility observer on `.zone` sections
 */
export function Experience() {
  useEffect(() => {
    initEnv();
    installPointer();
    initSkyStore();
    gsap.registerPlugin(ScrollTrigger);
    gsap.ticker.lagSmoothing(0);
    const root = document.documentElement;

    let lenis: Lenis | null = null;
    if (!env.reduced) {
      lenis = new Lenis({
        lerp: 0.1,
        anchors: { offset: 0 },
        autoRaf: false,
        syncTouch: false,
      });
      lenisRef.current = lenis;
      lenis.on("scroll", ScrollTrigger.update);
      reportLenisLerp(0.1);
    } else {
      reportLenisLerp(null);
    }

    let currentSurface = "";
    let currentAtmosphere = "";

    const off = addTick((time) => {
      if (lenis) lenis.raf(time * 1000);
      const y = lenis ? lenis.animatedScroll : window.scrollY;
      const v = lenis ? lenis.velocity : y - scroll.y;
      scroll.velocity = v;
      if (v) scroll.direction = v > 0 ? 1 : -1;
      scroll.y = y;
      scroll.limit = lenis ? lenis.limit : Math.max(1, root.scrollHeight - window.innerHeight);
      scroll.progress = scroll.limit > 0 ? y / scroll.limit : 0;

      updateAxis(y);

      if (lenis) {
        const nextLerp = lerp(0.1, 0.125, smoothstep(12000, 50000, axis.altitudeMetres));
        lenis.options.lerp = nextLerp;
        reportLenisLerp(nextLerp);
      }

      const nextAtmosphere = atmosphereAt(y);
      let nextSurface = surfaceAt(y);
      if (nextAtmosphere === "release" && stageState.releaseProgress < 0.26 && !env.reduced) {
        nextSurface = "light";
      }
      if (nextSurface !== currentSurface) {
        currentSurface = nextSurface;
        root.dataset.surface = nextSurface;
      }

      if (nextAtmosphere !== currentAtmosphere) {
        currentAtmosphere = nextAtmosphere;
        root.dataset.atmosphere = nextAtmosphere;
      }

      updateAudioEnvironment(
        axis.altitudeMetres,
        getSkyState().weather.data.windKmh,
        scroll.velocity,
        stageState.auroraKp,
        axis.zoneId,
      );
    });

    // Zones hydrate inside independent Suspense boundaries; sections carry
    // suppressHydrationWarning for this visibility attribute.
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          entry.target.toggleAttribute("data-inview", entry.isIntersecting);
        }
      },
      { rootMargin: "10% 0px" },
    );
    document.querySelectorAll(".zone").forEach((z) => io.observe(z));

    const onRefresh = () => measureAxis();
    ScrollTrigger.addEventListener("refresh", onRefresh);

    let measureRaf = 0;
    const scheduleMeasure = () => {
      if (measureRaf) return;
      measureRaf = window.requestAnimationFrame(() => {
        measureRaf = 0;
        if (!alive) return;
        measureAxis();
      });
    };

    const offZones = onZoneHydrated((zoneId) => {
      const el = document.getElementById(zoneId);
      if (el) io.observe(el);
      scheduleMeasure();
    });

    const ro = new ResizeObserver(scheduleMeasure);
    ro.observe(document.body);

    let alive = true;
    measureAxis();

    const loaded = new Promise<void>((resolve) =>
      document.readyState === "complete"
        ? resolve()
        : window.addEventListener("load", () => resolve(), { once: true }),
    );
    Promise.all([document.fonts?.ready, loaded]).then(() => {
      if (!alive) return;
      measureAxis();
      ScrollTrigger.refresh();
    });

    return () => {
      off();
      alive = false;
      if (measureRaf) window.cancelAnimationFrame(measureRaf);
      offZones();
      ro.disconnect();
      io.disconnect();
      ScrollTrigger.removeEventListener("refresh", onRefresh);
      lenis?.destroy();
      lenisRef.current = null;
      reportLenisLerp(null);
    };
  }, []);

  return null;
}

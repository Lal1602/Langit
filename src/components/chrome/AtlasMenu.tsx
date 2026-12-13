"use client";

import { gsap } from "gsap";
import { useCallback, useEffect, useRef, useState } from "react";
import { HorizonArc } from "@/components/ui/HorizonArc";
import { audioCopy, site, zones } from "@/content/copy";
import { axis } from "@/lib/axis";
import { ASCENT_RATE_MS, formatMissionClock } from "@/lib/balloon";
import { env } from "@/lib/env";
import { atmosphereAt } from "@/lib/isa";
import { clamp } from "@/lib/math";
import { lenisRef, scrollToTarget } from "@/lib/scroll";

interface AtlasMenuProps {
  open: boolean;
  onClose: () => void;
  returnFocusTo: React.RefObject<HTMLButtonElement | null>;
}

interface ZonePreviewMeta {
  gradient: string;
  inkClass: string;
  mutedClass: string;
  accentClass: string;
  swatchHeightPct: number;
  midAltM: number;
  note: string;
}

const ZONE_PREVIEWS: Record<string, ZonePreviewMeta> = {
  now: {
    gradient: "linear-gradient(180deg, #1B395F 0%, #345E8D 58%, #DCE5EC 100%)",
    inkClass: "text-[var(--color-cloud)]",
    mutedClass: "text-[var(--color-cloud-sky)]",
    accentClass: "text-[var(--color-brass-sky)]",
    swatchHeightPct: 4,
    midAltM: 8,
    note: "Live local sky above your station — drag the sun across the dome or sweep open air to stir the 7-layer sea of clouds.",
  },
  scattering: {
    gradient: "linear-gradient(180deg, #F2EFE9 0%, #E7E1D5 55%, #DCE5EC 100%)",
    inkClass: "text-[var(--color-ink)]",
    mutedClass: "text-[var(--color-ink-soft)]",
    accentClass: "text-[var(--color-brass-ink)]",
    swatchHeightPct: 9,
    midAltM: 20,
    note: "Why white sunlight splits into midday azure and amber sunset along the Kasten–Young atmospheric air-mass path.",
  },
  field: {
    gradient: "linear-gradient(180deg, #F2EFE9 0%, #EAE4D8 65%, #DFD8CA 100%)",
    inkClass: "text-[var(--color-ink)]",
    mutedClass: "text-[var(--color-ink-soft)]",
    accentClass: "text-[var(--color-brass-ink)]",
    swatchHeightPct: 14,
    midAltM: 8,
    note: "Surface meteorological datum: live barometer, field windsock, world weather stations, and your balloon launch preparation.",
  },
  release: {
    gradient: "linear-gradient(180deg, #274C78 0%, #4E7FB3 62%, #D7E1EA 100%)",
    inkClass: "text-[var(--color-cloud)]",
    mutedClass: "text-[var(--color-cloud-sky)]",
    accentClass: "text-[var(--color-brass-sky)]",
    swatchHeightPct: 24,
    midAltM: 1200,
    note: "Let go of the line — lift smoothly out of the warm meadow through the 2 km planetary boundary layer into free atmosphere.",
  },
  troposphere: {
    gradient: "linear-gradient(180deg, #1A2B48 0%, #1D3B60 52%, #4370A2 100%)",
    inkClass: "text-[var(--color-cloud)]",
    mutedClass: "text-[var(--color-cloud-sky)]",
    accentClass: "text-[var(--color-brass-sky)]",
    swatchHeightPct: 42,
    midAltM: 7200,
    note: "Weather, towering cumulus convection, all ten WMO cloud genera, and the −56.5 °C tropopause glass lid at 11 km.",
  },
  stratosphere: {
    gradient: "linear-gradient(180deg, #0F182B 0%, #1A2B48 56%, #2C4166 100%)",
    inkClass: "text-[var(--color-cloud)]",
    mutedClass: "text-[var(--color-cloud-soft)]",
    accentClass: "text-[var(--color-brass)]",
    swatchHeightPct: 62,
    midAltM: 31500,
    note: "The ozone thermal inversion, thin cobalt darkness, and the altitude where your latex weather balloon expands and bursts.",
  },
  mesosphere: {
    gradient: "linear-gradient(180deg, #080C15 0%, #0F182B 58%, #1A2742 100%)",
    inkClass: "text-[var(--color-cloud)]",
    mutedClass: "text-[var(--color-cloud-soft)]",
    accentClass: "text-[var(--color-brass)]",
    swatchHeightPct: 79,
    midAltM: 68000,
    note: "Earth's coldest layer (−86 °C), noctilucent polar ice clouds, and incoming stony or iron meteoroids ablating into plasma.",
  },
  thermosphere: {
    gradient: "linear-gradient(180deg, #080C15 0%, #0A1322 65%, #162B3A 100%)",
    inkClass: "text-[var(--color-cloud)]",
    mutedClass: "text-[var(--color-cloud-soft)]",
    accentClass: "text-[var(--color-brass)]",
    swatchHeightPct: 95,
    midAltM: 94000,
    note: "The 100 km Kármán Line, still un-twinkling stars, detached 90 km green airglow, and cursor-deflected auroral curtains.",
  },
  return: {
    gradient: "linear-gradient(180deg, #4B4358 0%, #C59B87 46%, #F2EFE9 100%)",
    inkClass: "text-[var(--color-ink)]",
    mutedClass: "text-[var(--color-ink-soft)]",
    accentClass: "text-[var(--color-brass-ink)]",
    swatchHeightPct: 8,
    midAltM: 0,
    note: "Parachute re-entry back onto cotton rag paper — download your personalized sounding postcard and flight telemetry.",
  },
};

function zoneMissionMark(axisFrom: number, id: string): string {
  if (id === "return") return "Recovery ↓";
  if (axisFrom >= 85000) return "Kármán · 100 km";
  return formatMissionClock(axisFrom / ASCENT_RATE_MS);
}

function getWorldNodes() {
  return {
    mainEl: document.getElementById("main"),
    stageEl: document.querySelector<HTMLElement>("[data-sky-stage]"),
  };
}

function clearWorldStageTransform() {
  const { mainEl, stageEl } = getWorldNodes();
  const targets = [mainEl, stageEl].filter((el): el is HTMLElement => Boolean(el));
  if (targets.length === 0) return;
  gsap.killTweensOf(targets);
  gsap.set(targets, { clearProps: "transform,transformOrigin" });
}

/**
 * Full-screen cinematic 3-layer Planetary Horizon Atlas for Nº 02 · Langit:
 * - Sweeps open slowly (~1.65s) via three cascading curved planetary veils:
 *   1) Deep midnight-indigo twilight veil (#101B30)
 *   2) Luminous atmospheric silver-mist shelf (#BCCAD8)
 *   3) Warm archival cotton rag (#F2EFE9) trimmed with a fine antique-brass horizon hairline
 * - Live background world (#main + WebGL SkyStage) gently breathes back in depth while open
 *   (and cleanly clears transforms on close so sticky/fixed geometry stays 100% pure).
 * - Zero premature lines on blank parchment: HorizonArc, meridian ticks, engraved row hairlines,
 *   clipped zone titles, and the vertical 0 m -> 100 km atmospheric column unfold in sequence.
 * - Closes gracefully in reverse 3-layer order (~1.05s); instant clean fade under ?motion=reduce.
 */
export function AtlasMenu({ open, onClose, returnFocusTo }: AtlasMenuProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const closingRef = useRef(false);
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const activeIndex = open ? axis.index : 0;
  const previewIndex = hoveredIdx ?? activeIndex;
  const previewZone = zones[previewIndex] ?? zones[0];
  const previewMeta = ZONE_PREVIEWS[previewZone.id] ?? ZONE_PREVIEWS.now;
  const previewIsa = atmosphereAt(previewMeta.midAltM);

  const restoreScrollAndFocus = useCallback(
    (restoreFocus: boolean) => {
      document.body.style.overflow = "";
      lenisRef.current?.start();
      clearWorldStageTransform();
      if (restoreFocus) {
        returnFocusTo.current?.focus();
      }
    },
    [returnFocusTo],
  );

  const requestClose = useCallback(
    (afterClose?: () => void) => {
      if (closingRef.current) return;
      closingRef.current = true;
      tlRef.current?.kill();

      const dialog = dialogRef.current;
      const finish = () => {
        if (dialog) dialog.hidden = true;
        closingRef.current = false;
        setHoveredIdx(null);
        restoreScrollAndFocus(!afterClose);
        onClose();
        if (afterClose) {
          window.setTimeout(afterClose, 30);
        }
      };

      if (!dialog || env.reduced) {
        if (dialog) {
          gsap.to(dialog, { opacity: 0, duration: 0.14, ease: "power1.out", onComplete: finish });
        } else {
          finish();
        }
        return;
      }

      const scrim = dialog.querySelector("[data-atlas-scrim]");
      const veil1 = dialog.querySelector("[data-atlas-veil-1]");
      const veil1Hem = dialog.querySelector("[data-atlas-veil-1-hem]");
      const veil2 = dialog.querySelector("[data-atlas-veil-2]");
      const veil2Hem = dialog.querySelector("[data-atlas-veil-2-hem]");
      const curtain = dialog.querySelector("[data-atlas-curtain]");
      const hem = dialog.querySelector("[data-atlas-hem]");
      const arcWrap = dialog.querySelector("[data-atlas-arc]");
      const rowInners = dialog.querySelectorAll("[data-atlas-row-inner]");
      const rules = dialog.querySelectorAll("[data-atlas-rule]");
      const preview = dialog.querySelector("[data-atlas-preview]");
      const bar = dialog.querySelector("[data-atlas-bar]");
      const foot = dialog.querySelector("[data-atlas-foot]");
      const { mainEl, stageEl } = getWorldNodes();

      const exitTl = gsap.timeline({ onComplete: finish });

      // 1. Interior almanac content exhales softly upward
      exitTl.to(
        [bar, arcWrap, preview, foot],
        { y: -14, opacity: 0, duration: 0.28, ease: "power2.in" },
        0,
      );
      exitTl.to(
        rowInners,
        { y: -12, opacity: 0, stagger: 0.014, duration: 0.24, ease: "power2.in" },
        0,
      );
      exitTl.to(
        rules,
        { scaleX: 0, duration: 0.24, ease: "power2.in" },
        0.02,
      );

      // 2. Curved hems billow back down gently so the departing horizons sweep visibly across the sky
      exitTl.to(hem, { scaleY: 1, duration: 0.34, ease: "power2.out" }, 0.06);
      exitTl.to(veil2Hem, { scaleY: 1, duration: 0.32, ease: "power2.out" }, 0.14);
      exitTl.to(veil1Hem, { scaleY: 1, duration: 0.32, ease: "power2.out" }, 0.22);

      // 3. Reverse 3-layer cascade: cotton rag lifts first -> silver mist -> midnight indigo
      exitTl.to(curtain, { yPercent: -130, duration: 0.76, ease: "power3.inOut" }, 0.14);
      exitTl.to(veil2, { yPercent: -130, duration: 0.76, ease: "power3.inOut" }, 0.26);
      exitTl.to(veil1, { yPercent: -130, duration: 0.74, ease: "power3.inOut" }, 0.38);
      exitTl.to(scrim, { opacity: 0, duration: 0.68, ease: "power2.out" }, 0.38);

      // 4. Background world glides back into natural 1:1 depth
      if (stageEl) {
        exitTl.to(stageEl, { scale: 1, duration: 0.88, ease: "power3.inOut" }, 0.18);
      }
      if (mainEl) {
        exitTl.to(mainEl, { scale: 1, y: 0, duration: 0.88, ease: "power3.inOut" }, 0.18);
      }

      tlRef.current = exitTl;
    },
    [onClose, restoreScrollAndFocus],
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return;

    closingRef.current = false;
    dialog.hidden = false;
    lenisRef.current?.stop();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    tlRef.current?.kill();

    const scrim = dialog.querySelector("[data-atlas-scrim]");
    const veil1 = dialog.querySelector("[data-atlas-veil-1]");
    const veil1Hem = dialog.querySelector("[data-atlas-veil-1-hem]");
    const veil2 = dialog.querySelector("[data-atlas-veil-2]");
    const veil2Hem = dialog.querySelector("[data-atlas-veil-2-hem]");
    const curtain = dialog.querySelector("[data-atlas-curtain]");
    const hem = dialog.querySelector("[data-atlas-hem]");
    const bar = dialog.querySelector("[data-atlas-bar]");
    const barRule = dialog.querySelector("[data-atlas-bar-rule]");
    const arcWrap = dialog.querySelector("[data-atlas-arc]");
    const arcPaths = dialog.querySelectorAll<SVGPathElement>("[data-arc-stroke]");
    const arcTicks = dialog.querySelectorAll<SVGLineElement>("[data-atlas-arc] line");
    const olTopRule = dialog.querySelector("[data-atlas-ol-top-rule]");
    const rowInners = dialog.querySelectorAll("[data-atlas-row-inner]");
    const rowRules = dialog.querySelectorAll("[data-atlas-row-rule]");
    const preview = dialog.querySelector("[data-atlas-preview]");
    const spectrum = dialog.querySelector("[data-atlas-spectrum]");
    const needle = dialog.querySelector("[data-atlas-needle]");
    const previewCard = dialog.querySelector("[data-atlas-preview-card]");
    const foot = dialog.querySelector("[data-atlas-foot]");
    const footRule = dialog.querySelector("[data-atlas-foot-rule]");
    const allRules = dialog.querySelectorAll("[data-atlas-rule]");
    const { mainEl, stageEl } = getWorldNodes();

    if (env.reduced) {
      gsap.set(
        [
          dialog,
          scrim,
          curtain,
          bar,
          arcWrap,
          rowInners,
          preview,
          spectrum,
          needle,
          previewCard,
          foot,
          allRules,
          arcTicks,
        ],
        { clearProps: "all" },
      );
      gsap.set([veil1, veil2], { yPercent: -130 });
      gsap.set([hem, veil1Hem, veil2Hem], { scaleY: 0 });
      gsap.fromTo(dialog, { opacity: 0 }, { opacity: 1, duration: 0.16, ease: "power1.out" });
      closeBtnRef.current?.focus();
    } else {
      // Prime clean starting states — zero leaked borders or visible arches before curtain descends
      gsap.set(dialog, { opacity: 1 });
      gsap.set([veil1, veil2, curtain], { yPercent: -130 });
      gsap.set([veil1Hem, veil2Hem, hem], { scaleY: 1 });
      gsap.set(allRules, { scaleX: 0 });
      gsap.set([bar, preview, foot], { opacity: 0 });
      gsap.set(arcWrap, { opacity: 1, y: 0 });
      gsap.set(rowInners, { yPercent: 108, opacity: 0 });
      if (spectrum) gsap.set(spectrum, { scaleY: 0, transformOrigin: "bottom center" });
      if (needle) gsap.set(needle, { y: 46, opacity: 0 });
      if (previewCard) gsap.set(previewCard, { y: 18, opacity: 0 });

      arcPaths.forEach((p) => {
        const len = p.getTotalLength();
        gsap.set(p, { strokeDasharray: len, strokeDashoffset: len });
      });
      if (arcTicks.length > 0) {
        gsap.set(arcTicks, { opacity: 0, scaleY: 0, transformOrigin: "center bottom" });
      }

      if (stageEl) {
        gsap.set(stageEl, { transformOrigin: "50% 50%" });
      }
      if (mainEl) {
        const pivotY = Math.round(window.scrollY + window.innerHeight * 0.5);
        gsap.set(mainEl, { transformOrigin: `50% ${pivotY}px` });
      }

      const tl = gsap.timeline();

      // 1. Atmospheric dimming scrim + subtle cinema depth pull-back of the live sky behind
      tl.fromTo(scrim, { opacity: 0 }, { opacity: 1, duration: 0.95, ease: "power2.out" }, 0);
      if (stageEl) {
        tl.to(stageEl, { scale: 0.962, duration: 1.25, ease: "power3.inOut" }, 0);
      }
      if (mainEl) {
        tl.to(mainEl, { scale: 0.968, y: 18, duration: 1.25, ease: "power3.inOut" }, 0);
      }

      // 2. Three cascading curved planetary horizon veils sweeping majestically down across the sky
      //    power3.inOut keeps the nested arches & brass hairline gliding luxuriously across mid-screen!
      //    Veil 1: Deep midnight twilight (#101B30)
      tl.to(veil1, { yPercent: 0, duration: 1.18, ease: "power3.inOut" }, 0.0);
      tl.to(veil1Hem, { scaleY: 0, duration: 0.56, ease: "power3.out" }, 0.72);

      //    Veil 2: Luminous silver-mist cloud shelf (#BCCAD8)
      tl.to(veil2, { yPercent: 0, duration: 1.20, ease: "power3.inOut" }, 0.14);
      tl.to(veil2Hem, { scaleY: 0, duration: 0.56, ease: "power3.out" }, 0.86);

      //    Veil 3: Archival cotton rag (#F2EFE9) trimmed with antique brass curved horizon hairline
      tl.to(curtain, { yPercent: 0, duration: 1.24, ease: "power3.inOut" }, 0.28);
      tl.to(hem, { scaleY: 0, duration: 0.60, ease: "power3.out" }, 0.96);

      // 3. Engraved Almanac interior choreography (begins cleanly after pure cotton rag fills frame)
      tl.fromTo(
        bar,
        { y: -16, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.62, ease: "expo.out" },
        0.88,
      );
      if (barRule) {
        tl.to(barRule, { scaleX: 1, duration: 0.86, ease: "power3.inOut" }, 0.92);
      }

      //    Signature HorizonArc meridian drawing itself slowly + sequential radial degree ticks
      if (arcPaths.length > 0) {
        tl.to(
          arcPaths,
          { strokeDashoffset: 0, duration: 1.15, ease: "power3.inOut" },
          0.96,
        );
      }
      if (arcTicks.length > 0) {
        tl.to(
          arcTicks,
          { opacity: 0.82, scaleY: 1, stagger: 0.055, duration: 0.42, ease: "power2.out" },
          1.12,
        );
      }

      //    9 Atmospheric zone rows: engraved hairlines draw left -> right as clipped titles rise cleanly
      if (olTopRule) {
        tl.to(olTopRule, { scaleX: 1, duration: 0.76, ease: "power3.out" }, 1.00);
      }
      tl.to(
        rowRules,
        { scaleX: 1, stagger: 0.048, duration: 0.68, ease: "power3.out" },
        1.04,
      );
      tl.to(
        rowInners,
        { yPercent: 0, opacity: 1, stagger: 0.052, duration: 0.68, ease: "expo.out" },
        1.03,
      );

      //    Right-hand 0 m -> 100 km atmospheric column rising from ground to space + gliding brass needle
      tl.fromTo(
        preview,
        { y: 20, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.66, ease: "expo.out" },
        1.08,
      );
      if (spectrum) {
        tl.to(spectrum, { scaleY: 1, duration: 0.96, ease: "expo.out" }, 1.14);
      }
      if (needle) {
        tl.to(needle, { y: 0, opacity: 1, duration: 0.96, ease: "expo.out" }, 1.18);
      }
      if (previewCard) {
        tl.to(previewCard, { y: 0, opacity: 1, duration: 0.72, ease: "expo.out" }, 1.20);
      }

      //    Bottom truthful acoustic note & publisher imprint
      if (footRule) {
        tl.to(footRule, { scaleX: 1, duration: 0.75, ease: "power3.out" }, 1.30);
      }
      tl.fromTo(
        foot,
        { y: 12, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.56, ease: "power2.out" },
        1.34,
      );

      tlRef.current = tl;
      window.setTimeout(() => closeBtnRef.current?.focus(), 220);
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        requestClose();
        return;
      }
      if (e.key !== "Tab" || !dialogRef.current) return;
      const focusables = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      tlRef.current?.kill();
      document.body.style.overflow = prevOverflow;
      lenisRef.current?.start();
      clearWorldStageTransform();
    };
  }, [open, requestClose]);

  const jumpTo = (id: string) => {
    requestClose(() => {
      scrollToTarget(`#${id}`, { duration: 1.35 });
    });
  };

  const markerBottomPct = clamp(previewMeta.swatchHeightPct, 4, 96);

  return (
    <div
      ref={dialogRef}
      id="atlas-menu"
      role="dialog"
      aria-modal="true"
      aria-label="Atlas elevation index"
      hidden
      className="fixed inset-0 z-[70] overflow-hidden"
      data-lenis-prevent=""
    >
      {/* Atmospheric dimming scrim behind the 3 cascading horizon veils */}
      <div
        data-atlas-scrim=""
        aria-hidden="true"
        onClick={() => requestClose()}
        className="absolute inset-0 bg-[#060A14]/76"
      />

      {/* Veil 1 — Deep Midnight-Indigo Stratospheric Horizon */}
      <div
        data-atlas-veil-1=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-visible bg-[#101B30] will-change-transform [filter:drop-shadow(0_28px_54px_rgba(4,8,18,0.55))]"
      >
        <svg
          data-atlas-veil-1-hem=""
          viewBox="0 0 1440 220"
          preserveAspectRatio="none"
          className="absolute inset-x-0 top-full h-[clamp(130px,22vh,220px)] w-full origin-top"
        >
          <path d="M 0 0 L 1440 0 Q 720 220 0 0 Z" fill="#101B30" />
        </svg>
      </div>

      {/* Veil 2 — Luminous Silver-Mist Cloud Shelf */}
      <div
        data-atlas-veil-2=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-visible will-change-transform [filter:drop-shadow(0_20px_38px_rgba(10,18,34,0.34))]"
        style={{ background: "linear-gradient(180deg, #CFD9E4 0%, #B4C4D5 100%)" }}
      >
        <svg
          data-atlas-veil-2-hem=""
          viewBox="0 0 1440 220"
          preserveAspectRatio="none"
          className="absolute inset-x-0 top-full h-[clamp(130px,22vh,220px)] w-full origin-top"
        >
          <path d="M 0 0 L 1440 0 Q 720 220 0 0 Z" fill="#B4C4D5" />
        </svg>
      </div>

      {/* Veil 3 — Full-viewport archival cotton-rag parchment trimmed with engraved brass horizon rim */}
      <div
        data-atlas-curtain=""
        className="relative h-full w-full overflow-visible bg-[var(--color-rag)] text-[var(--color-ink)] will-change-transform [filter:drop-shadow(0_18px_36px_rgba(12,20,36,0.24))]"
      >
        {/* Deep curved planetary bottom hem + luminous antique brass leading rim */}
        <svg
          data-atlas-hem=""
          aria-hidden="true"
          viewBox="0 0 1440 220"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-x-0 top-full h-[clamp(130px,22vh,220px)] w-full origin-top overflow-visible"
        >
          <path d="M 0 0 L 1440 0 Q 720 220 0 0 Z" fill="var(--color-rag)" />
          <path
            d="M 0 0 Q 720 220 1440 0"
            fill="none"
            stroke="#B6914A"
            strokeWidth="2.2"
            strokeOpacity="0.88"
            vectorEffect="non-scaling-stroke"
          />
        </svg>

        <div className="h-full w-full overflow-y-auto">
          <div className="atlas-wrap flex min-h-full flex-col justify-between py-6 md:py-8">
            <div>
              {/* Top bar (clean hairline rule draws left -> right after curtain settles) */}
              <div data-atlas-bar="" className="flex items-center justify-between gap-4 pb-4">
                <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                  <span className="atlas-mono text-[var(--color-brass-ink)]">
                    {site.issue} · ATLAS ELEVATION MAP
                  </span>
                  <span className="atlas-mono hidden text-[var(--color-ink-soft)] sm:inline">
                    0 M → 100 KM · NINE ATMOSPHERIC ZONES
                  </span>
                </div>
                <button
                  ref={closeBtnRef}
                  type="button"
                  onClick={() => requestClose()}
                  className="atlas-mono min-h-11 border border-[var(--color-ink)]/40 bg-transparent px-4 py-2 text-[var(--color-ink)] transition-colors hover:border-[var(--color-ink)] hover:bg-[var(--color-ink)]/[0.08]"
                >
                  Close (Esc)
                </button>
              </div>
              <span
                data-atlas-rule=""
                data-atlas-bar-rule=""
                aria-hidden="true"
                className="block h-px w-full origin-left bg-[var(--color-ink)]/16"
              />

              {/* Signature curved elevation horizon drawing itself slowly open */}
              <div data-atlas-arc="">
                <HorizonArc
                  curvature={0.42}
                  stroke="#6D5622"
                  opacity={0.42}
                  ticks
                  animateDraw={false}
                  className="mt-4"
                />
              </div>

              {/* Main 2-column atlas grid: 9-zone ledger (left) + live elevation preview (right lg+) */}
              <div className="atlas-grid mt-4 items-start gap-y-8">
                <div className="col-span-12 lg:col-span-8">
                  <span
                    data-atlas-rule=""
                    data-atlas-ol-top-rule=""
                    aria-hidden="true"
                    className="block h-px w-full origin-left bg-[var(--color-ink)]/16"
                  />
                  <ol>
                    {zones.map((z, idx) => {
                      const isCurrent = idx === activeIndex;
                      const isPreviewed = idx === previewIndex;
                      return (
                        <li key={z.id} data-atlas-row="">
                          <div className="overflow-hidden">
                            <a
                              data-atlas-row-inner=""
                              href={`#${z.id}`}
                              onMouseEnter={() => setHoveredIdx(idx)}
                              onFocus={() => setHoveredIdx(idx)}
                              onClick={(e) => {
                                e.preventDefault();
                                jumpTo(z.id);
                              }}
                              aria-current={isCurrent ? "location" : undefined}
                              className={`group grid min-h-12 grid-cols-[2.5rem_1fr_auto] items-baseline gap-x-4 gap-y-1 px-2 py-2.5 transition-colors sm:grid-cols-[3rem_12.5rem_1fr_7.5rem_7rem] ${
                                isPreviewed
                                  ? "bg-[var(--color-ink)]/[0.055]"
                                  : "hover:bg-[var(--color-ink)]/[0.035]"
                              }`}
                            >
                              <span className="atlas-mono flex items-center gap-2 text-[var(--color-brass-ink)]">
                                <span
                                  aria-hidden="true"
                                  className={`inline-block h-1.5 w-1.5 transition-transform duration-300 ${
                                    isCurrent
                                      ? "scale-100 bg-[var(--color-brass-ink)]"
                                      : isPreviewed
                                        ? "scale-100 border border-[var(--color-brass-ink)]"
                                        : "scale-0"
                                  }`}
                                />
                                {z.number}
                              </span>

                              <span className="atlas-display text-2xl text-[var(--color-ink)] transition-transform duration-300 group-hover:translate-x-1.5 sm:text-[1.75rem]">
                                {z.idName}
                              </span>

                              <span className="atlas-mono hidden text-[var(--color-ink-soft)] sm:inline">
                                {z.en}
                                {z.figure ? ` · ${z.figure}` : ""}
                              </span>

                              <span className="atlas-mono hidden text-right text-[var(--color-ink-soft)] sm:inline">
                                {zoneMissionMark(z.axisFrom, z.id)}
                              </span>

                              <span className="atlas-mono text-right text-[var(--color-ink)]">
                                {z.rangeLabel}
                              </span>
                            </a>
                          </div>
                          <span
                            data-atlas-rule=""
                            data-atlas-row-rule=""
                            aria-hidden="true"
                            className={`block h-px w-full origin-left ${
                              idx === zones.length - 1
                                ? "bg-[var(--color-ink)]/16"
                                : "bg-[var(--color-ink)]/12"
                            }`}
                          />
                        </li>
                      );
                    })}
                  </ol>
                </div>

                {/* Right Column (lg+): Live Vertical Atmospheric Cross-Section & Zone Preview */}
                <aside
                  data-atlas-preview=""
                  aria-live="polite"
                  className="hidden lg:col-span-4 lg:flex lg:flex-col lg:gap-4"
                >
                  <div className="flex gap-3.5 border border-[var(--color-ink)]/14 bg-[var(--color-cloud)]/55 p-4">
                    {/* Vertical 0 m -> 100 km logarithmic atmosphere bar rising smoothly from ground to space */}
                    <div
                      aria-hidden="true"
                      className="relative w-3.5 shrink-0 border border-[var(--color-ink)]/18 bg-[var(--color-rag)]"
                    >
                      <div
                        data-atlas-spectrum=""
                        className="absolute inset-0 will-change-transform"
                        style={{
                          background:
                            "linear-gradient(180deg, #080C15 0%, #0F182B 22%, #1A2B48 44%, #4E7FB3 72%, #DCE5EC 88%, #F2EFE9 100%)",
                        }}
                      />
                      <span
                        data-atlas-needle=""
                        style={{ bottom: `${markerBottomPct}%` }}
                        className="absolute -left-1.5 h-2 w-6 -translate-y-1/2 border border-[var(--color-brass-ink)] bg-[var(--color-rag)] transition-[bottom] duration-500 ease-[var(--ease-ascent)]"
                      />
                    </div>

                    {/* Active sky swatch & real-time ICAO ISA preview card */}
                    <div data-atlas-preview-card="" className="flex min-w-0 flex-1 flex-col">
                      <div
                        style={{ background: previewMeta.gradient }}
                        className={`relative overflow-hidden border border-[var(--color-ink)]/12 p-4 transition-all duration-500 ${previewMeta.inkClass}`}
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className={`atlas-mono text-[9.5px] ${previewMeta.accentClass}`}>
                            ZONE {previewZone.number}
                          </span>
                          <span className={`atlas-mono text-[9.5px] ${previewMeta.mutedClass}`}>
                            {previewZone.rangeLabel}
                          </span>
                        </div>

                        <p className="atlas-display mt-3 text-3xl leading-none">
                          {previewZone.idName}
                        </p>
                        <p className={`atlas-mono mt-1 text-[10px] ${previewMeta.mutedClass}`}>
                          {previewZone.en}
                          {previewZone.figure ? ` · ${previewZone.figure}` : ""}
                        </p>

                        {/* Delicate planetary horizon curve accent inside swatch */}
                        <svg
                          aria-hidden="true"
                          viewBox="0 0 240 24"
                          className="mt-4 h-4 w-full opacity-55"
                          preserveAspectRatio="none"
                        >
                          <path
                            d="M 0 22 Q 120 2 240 22"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1"
                          />
                        </svg>
                      </div>

                      <p className="mt-3.5 text-xs leading-relaxed text-[var(--color-ink-soft)]">
                        {previewMeta.note}
                      </p>

                      <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-[var(--color-ink)]/12 pt-3">
                        <div>
                          <dt className="atlas-mono text-[9px] text-[var(--color-ink-soft)]">
                            ISA Temp
                          </dt>
                          <dd className="mt-0.5 font-mono text-xs tabular-nums text-[var(--color-ink)]">
                            {previewIsa.tempC.toFixed(1)} °C
                          </dd>
                        </div>
                        <div>
                          <dt className="atlas-mono text-[9px] text-[var(--color-ink-soft)]">
                            Pressure
                          </dt>
                          <dd className="mt-0.5 font-mono text-xs tabular-nums text-[var(--color-ink)]">
                            {previewIsa.pressureHpa < 0.1
                              ? `${previewIsa.pressureHpa.toFixed(3)} hPa`
                              : `${Math.round(previewIsa.pressureHpa)} hPa`}
                          </dd>
                        </div>
                        <div>
                          <dt className="atlas-mono text-[9px] text-[var(--color-ink-soft)]">
                            Sound Speed
                          </dt>
                          <dd className="mt-0.5 font-mono text-xs tabular-nums text-[var(--color-ink)]">
                            {previewMeta.midAltM >= 80000
                              ? "Vacuum"
                              : `${previewIsa.soundSpeedMs.toFixed(0)} m/s`}
                          </dd>
                        </div>
                        <div>
                          <dt className="atlas-mono text-[9px] text-[var(--color-ink-soft)]">
                            Mission Mark
                          </dt>
                          <dd className="mt-0.5 font-mono text-xs tabular-nums text-[var(--color-brass-ink)]">
                            {zoneMissionMark(previewZone.axisFrom, previewZone.id)}
                          </dd>
                        </div>
                      </dl>
                    </div>
                  </div>
                </aside>
              </div>
            </div>

            {/* Bottom truthful audio note & publisher imprint */}
            <div className="mt-8">
              <span
                data-atlas-rule=""
                data-atlas-foot-rule=""
                aria-hidden="true"
                className="block h-px w-full origin-left bg-[var(--color-ink)]/14"
              />
              <div
                data-atlas-foot=""
                className="flex flex-col justify-between gap-3 pt-4 text-xs text-[var(--color-ink-soft)] sm:flex-row sm:items-end"
              >
                <div className="space-y-1">
                  <p>{audioCopy.windNote}</p>
                  <p>{audioCopy.vlfNote}</p>
                </div>
                <span className="atlas-mono shrink-0 text-[var(--color-brass-ink)]">
                  {site.issue} · {site.name}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

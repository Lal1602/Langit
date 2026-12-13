"use client";

import type Lenis from "lenis";

/** Mutable scroll state written by Experience and read per frame without React renders. */
export const scroll = {
  y: 0,
  /** px per frame, signed. */
  velocity: 0,
  limit: 1,
  progress: 0,
  direction: 1 as 1 | -1,
};

export const lenisRef: { current: Lenis | null } = { current: null };

export function scrollToTarget(
  target: string | number | HTMLElement,
  opts: { duration?: number; offset?: number; onComplete?: () => void } = {},
) {
  const lenis = lenisRef.current;
  if (lenis) {
    lenis.scrollTo(target, {
      duration: opts.duration ?? 1.5,
      offset: opts.offset ?? 0,
      easing: (t) => 1 - Math.pow(1 - t, 4),
      onComplete: opts.onComplete,
    });
    return;
  }
  const el = typeof target === "string" ? document.querySelector<HTMLElement>(target) : target;
  const top =
    typeof el === "number" ? el : el ? el.getBoundingClientRect().top + window.scrollY : 0;
  window.scrollTo({ top: top + (opts.offset ?? 0), behavior: "auto" });
  opts.onComplete?.();
}

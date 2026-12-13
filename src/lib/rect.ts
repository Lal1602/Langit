"use client";

import { ScrollTrigger } from "gsap/ScrollTrigger";
import { scroll } from "./scroll";

/**
 * An element's box in document space, re-measured only on resize and
 * ScrollTrigger refresh. Per-frame code derives viewport position from
 * `scroll.y` instead of calling getBoundingClientRect (zero forced layouts).
 */
export function trackRect(el: Element) {
  const box = { docTop: 0, left: 0, width: 0, height: 0 };
  const measure = () => {
    const b = el.getBoundingClientRect();
    box.docTop = b.top + window.scrollY;
    box.left = b.left;
    box.width = b.width;
    box.height = b.height;
  };
  measure();
  const ro = new ResizeObserver(measure);
  ro.observe(el);
  ScrollTrigger.addEventListener("refresh", measure);
  return {
    box,
    /** Viewport-relative top, this frame. */
    top: () => box.docTop - scroll.y,
    dispose: () => {
      ro.disconnect();
      ScrollTrigger.removeEventListener("refresh", measure);
    },
  };
}

/**
 * Geometry for a viewport-high sticky layer that sits as the first in-flow child
 * of `container`, keeping interactive canvases 100vh tall instead of section-tall.
 */
export function stickyFrame(container: HTMLElement) {
  const box = trackRect(container);
  let padTop = 0;
  let padBottom = 0;
  const pads = () => {
    const cs = getComputedStyle(container);
    padTop = parseFloat(cs.paddingTop) || 0;
    padBottom = parseFloat(cs.paddingBottom) || 0;
  };
  pads();
  window.addEventListener("resize", pads);
  return {
    box: box.box,
    /** Viewport y of the container itself, this frame. */
    containerTop: () => box.top(),
    /** Viewport y of a sticky layer of height h, this frame. */
    top: (h: number) => {
      const t = box.top();
      return Math.min(Math.max(t + padTop, 0), t + box.box.height - padBottom - h);
    },
    dispose: () => {
      box.dispose();
      window.removeEventListener("resize", pads);
    },
  };
}

"use client";

import { gsap } from "gsap";
import type { Draggable as DraggableT } from "gsap/Draggable";
import { useEffect } from "react";
import { env, initEnv } from "@/lib/env";

/**
 * Makes every `[data-sticker]` collectible draggable and throwable with real
 * momentum & elastic release — lazily loading GSAP Draggable & InertiaPlugin
 * on idle or first capture-phase press so boot stays zero-overhead.
 */
export function SkyStickerManager() {
  useEffect(() => {
    initEnv();
    let cancelled = false;
    let Drag: typeof DraggableT | null = null;
    const made = new WeakSet<HTMLElement>();
    const instances: DraggableT[] = [];

    const load = () =>
      Promise.all([import("gsap/Draggable"), import("gsap/InertiaPlugin")]).then(
        ([{ Draggable }, { InertiaPlugin }]) => {
          if (cancelled) return;
          gsap.registerPlugin(Draggable, InertiaPlugin);
          Drag = Draggable;
        },
      );

    const create = (D: typeof DraggableT, el: HTMLElement) => {
      made.add(el);
      const bounds =
        el.closest<HTMLElement>("[data-sticker-bounds]") ??
        el.closest<HTMLElement>("section, footer") ??
        undefined;
      const tilt = gsap.quickTo(el, "rotation", { duration: 0.55, ease: "power3" });
      const [d] = D.create(el, {
        type: "x,y",
        bounds,
        inertia: !env.reduced,
        edgeResistance: 0.85,
        minimumMovement: 5,
        zIndexBoost: true,
        onPress() {
          gsap.to(el, { scale: 1.08, duration: 0.3, ease: "power3.out" });
        },
        onRelease() {
          gsap.to(el, { scale: 1, duration: 0.85, ease: "elastic.out(1, 0.45)" });
        },
        onDrag(this: DraggableT) {
          tilt(gsap.utils.clamp(-20, 20, this.deltaX * 1.35));
        },
        onThrowUpdate(this: DraggableT) {
          tilt(gsap.utils.clamp(-20, 20, this.deltaX * 1.35));
        },
        onDragEnd() {
          tilt(0);
        },
        onThrowComplete() {
          tilt(0);
        },
        onClick() {
          if (!env.reduced) {
            gsap.fromTo(
              el,
              { scale: 0.94 },
              { scale: 1, duration: 0.65, ease: "elastic.out(1, 0.4)" },
            );
          }
          el.dispatchEvent(new CustomEvent("sticker:tap", { bubbles: true }));
        },
      });
      instances.push(d);
    };

    const onDown = (e: PointerEvent) => {
      const el = (e.target as Element | null)?.closest<HTMLElement>("[data-sticker]");
      if (!el || made.has(el)) return;
      if (Drag) create(Drag, el);
      else void load();
    };
    document.addEventListener("pointerdown", onDown, true);

    const idle = window.requestIdleCallback
      ? window.requestIdleCallback(() => void load(), { timeout: 2500 })
      : window.setTimeout(() => void load(), 1200);

    return () => {
      cancelled = true;
      document.removeEventListener("pointerdown", onDown, true);
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle);
      else window.clearTimeout(idle);
      instances.forEach((d) => d.kill());
    };
  }, []);

  return null;
}

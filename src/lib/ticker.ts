"use client";

import { gsap } from "gsap";
import { useEffect, useRef, type RefObject } from "react";

/** time and dt in seconds. dt is capped so a background tab cannot explode a simulation. */
export type Tick = (time: number, dt: number) => void;

/**
 * Everything that animates per frame goes through gsap's ticker so Lenis,
 * WebGL, canvases, chrome, and debug HUD share one requestAnimationFrame.
 */
export function addTick(fn: Tick) {
  const wrapped = (time: number, deltaMs: number) => fn(time, Math.min(deltaMs, 64) / 1000);
  gsap.ticker.add(wrapped);
  return () => gsap.ticker.remove(wrapped);
}

/**
 * Imperative form for simulations that own their state inside an effect:
 * ticks `fn` only while `el` is near the viewport. Returns the cleanup.
 */
export function tickWhileVisible(el: Element, fn: Tick, rootMargin = "20% 0px") {
  let off: (() => void) | null = null;
  const io = new IntersectionObserver(
    ([entry]) => {
      if (entry.isIntersecting && !off) off = addTick(fn);
      else if (!entry.isIntersecting && off) {
        off();
        off = null;
      }
    },
    { rootMargin },
  );
  io.observe(el);
  return () => {
    io.disconnect();
    off?.();
  };
}

/**
 * Run `fn` every frame, but only while `target` is near the viewport.
 * Without a target it runs for the component's lifetime.
 */
export function useTick(fn: Tick, target?: RefObject<Element | null>, rootMargin = "20% 0px") {
  const fnRef = useRef(fn);
  useEffect(() => {
    fnRef.current = fn;
  });

  useEffect(() => {
    let off: (() => void) | null = null;
    const start = () => {
      if (!off) off = addTick((t, dt) => fnRef.current(t, dt));
    };
    const stop = () => {
      off?.();
      off = null;
    };
    if (!target) {
      start();
      return stop;
    }
    const el = target.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => (entry.isIntersecting ? start() : stop()),
      { rootMargin },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      stop();
    };
  }, [target, rootMargin]);
}

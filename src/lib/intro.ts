"use client";

export const INTRO_STORAGE_KEY = "langit:seen";

/** One-shot signal: the preloader has lifted (or was skipped), play entrances. */
let fired = false;
const waiting = new Set<() => void>();

/** Readiness signal from hero so the preloader never lifts before layout is settled. */
let heroReady = false;
const heroWaiting = new Set<() => void>();

export function hasSeenIntro(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(INTRO_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function markIntroSeen() {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(INTRO_STORAGE_KEY, "1");
  } catch {
    // Private browsing or blocked storage — non-fatal.
  }
}

export function onIntro(cb: () => void) {
  if (fired) {
    cb();
    return () => {};
  }
  waiting.add(cb);
  return () => {
    waiting.delete(cb);
  };
}

export function fireIntro() {
  if (fired) return;
  fired = true;
  markIntroSeen();
  document.documentElement.setAttribute("data-intro", "");
  waiting.forEach((cb) => cb());
  waiting.clear();
}

export function markHeroReady() {
  if (heroReady) return;
  heroReady = true;
  heroWaiting.forEach((cb) => cb());
  heroWaiting.clear();
}

export function onHeroReady(cb: () => void) {
  if (heroReady) {
    cb();
    return () => {};
  }
  heroWaiting.add(cb);
  return () => {
    heroWaiting.delete(cb);
  };
}

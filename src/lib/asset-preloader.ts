"use client";

/**
 * Cooperative full-site image preloader & decoded bitmap cache for Nº 02 · Langit.
 * - Preloads all 7 WebGL hero cloudscape WebP plates FIRST (priority tier), then
 *   batches the remaining 10 zone instruments, landmarks & specimen plates with
 *   1-frame rAF yields so the 60 FPS splashscreen animation never stutters.
 * - Calls `img.decode()` during the splashscreen and retains strong references in
 *   `decodedCache` so scrolling through all 9 zones has zero decode hiccups.
 */

export const LANGIT_HERO_ASSETS = [
  "/assets/hero/clouds-far-horizon.webp",
  "/assets/hero/clouds-upper.webp",
  "/assets/hero/cloudscape-mid.webp",
  "/assets/hero/cloudscape-depth.webp",
  "/assets/hero/clouds-mid-front.webp",
  "/assets/hero/clouds-near.webp",
  "/assets/hero/clouds-extreme-near.webp",
] as const;

export const LANGIT_ZONE_ASSETS = [
  "/assets/clouds/cirrus.png",
  "/assets/companion/balloon-full.png",
  "/assets/companion/radiosonde-chute.png",
  "/assets/instruments/barometer-dial.png",
  "/assets/instruments/windsock.png",
  "/assets/landmarks/airliner-profile.png",
  "/assets/landmarks/everest-peak.png",
  "/assets/landmarks/strato-capsule.png",
  "/assets/specimens/meteor-chondrite.png",
  "/assets/specimens/meteor-iron.png",
] as const;

export const LANGIT_ALL_ASSETS = [
  ...LANGIT_HERO_ASSETS,
  ...LANGIT_ZONE_ASSETS,
] as const;

export interface AssetPreloadSnapshot {
  loaded: number;
  total: number;
  heroLoaded: number;
  heroTotal: number;
  done: boolean;
}

const decodedCache = new Map<string, HTMLImageElement>();
const inflight = new Map<string, Promise<HTMLImageElement | null>>();
const listeners = new Set<(snap: AssetPreloadSnapshot) => void>();

const state: AssetPreloadSnapshot = {
  loaded: 0,
  total: LANGIT_ALL_ASSETS.length,
  heroLoaded: 0,
  heroTotal: LANGIT_HERO_ASSETS.length,
  done: false,
};

let started = false;
const heroSet = new Set<string>(LANGIT_HERO_ASSETS);
const countedSet = new Set<string>();

function emit() {
  const copy: AssetPreloadSnapshot = { ...state };
  listeners.forEach((cb) => cb(copy));
}

function markCounted(src: string) {
  if (countedSet.has(src)) return;
  countedSet.add(src);
  state.loaded = countedSet.size;
  if (heroSet.has(src)) {
    state.heroLoaded += 1;
  }
  if (state.loaded >= state.total) {
    state.done = true;
  }
  emit();
}

function yieldFrame(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  return new Promise((resolve) => window.requestAnimationFrame(() => resolve()));
}

/**
 * Loads and decodes a single image asset once, returning the cached HTMLImageElement.
 * Safe against broken/slow assets via a 5.5 s timeout ceiling.
 */
export function loadAndDecodeAsset(src: string): Promise<HTMLImageElement | null> {
  const existing = decodedCache.get(src);
  if (existing) {
    markCounted(src);
    return Promise.resolve(existing);
  }

  const pending = inflight.get(src);
  if (pending) return pending;

  const task = new Promise<HTMLImageElement | null>((resolve) => {
    if (typeof window === "undefined") {
      resolve(null);
      return;
    }

    const img = new window.Image();
    img.decoding = "async";

    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      if (ok && img.naturalWidth > 0) {
        decodedCache.set(src, img);
      }
      markCounted(src);
      resolve(ok && img.naturalWidth > 0 ? img : null);
    };

    const timer = window.setTimeout(() => finish(false), 5500);

    img.onload = () => {
      if (typeof img.decode === "function") {
        img
          .decode()
          .then(() => finish(true))
          .catch(() => finish(true));
      } else {
        finish(true);
      }
    };
    img.onerror = () => finish(false);
    img.src = src;
  });

  inflight.set(src, task);
  return task;
}

/** Synchronous lookup for a pre-decoded asset (used by WebGL SkyStage to avoid duplicate loads). */
export function getPreloadedAsset(src: string): HTMLImageElement | null {
  return decodedCache.get(src) ?? null;
}

/**
 * Starts the cooperative two-tier preload sequence:
 * 1) All 7 WebGL Hero cloudscape plates (parallel, fast GPU upload).
 * 2) All 10 zone instruments, landmarks & specimens in batches of 3 with rAF yields.
 */
export function startLangitPreload(): void {
  if (started || typeof window === "undefined") return;
  started = true;

  void (async () => {
    await Promise.all(LANGIT_HERO_ASSETS.map((src) => loadAndDecodeAsset(src)));
    await yieldFrame();

    const batchSize = 3;
    for (let i = 0; i < LANGIT_ZONE_ASSETS.length; i += batchSize) {
      const slice = LANGIT_ZONE_ASSETS.slice(i, i + batchSize);
      await Promise.all(slice.map((src) => loadAndDecodeAsset(src)));
      await yieldFrame();
    }

    if (!state.done) {
      state.loaded = state.total;
      state.heroLoaded = state.heroTotal;
      state.done = true;
      emit();
    }
  })();
}

export function getLangitPreloadSnapshot(): AssetPreloadSnapshot {
  return { ...state };
}

export function onLangitPreloadProgress(cb: (snap: AssetPreloadSnapshot) => void): () => void {
  listeners.add(cb);
  cb({ ...state });
  return () => {
    listeners.delete(cb);
  };
}

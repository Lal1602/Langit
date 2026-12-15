"use client";

export interface SkyGust {
  /** Screen-normalized X [0..1] */
  x: number;
  /** Screen-normalized Y [0..1] (0 bottom .. 1 top in WebGL UV) */
  y: number;
  /** Shared ticker time in seconds when gust started */
  t: number;
  /** Intensity [0..1] */
  strength: number;
}

const GUST_SLOTS = 8;

/**
 * Shared mutable bridge between SkyStage (WebGL), SkyPreloader, ReleaseStage,
 * AuroraSpectrum, and pointer interactions — read directly inside gsap.ticker
 * with zero React re-renders.
 */
export const stageState = {
  /** True after the first WebGL sky frame has rendered cleanly (with all 7 hero textures uploaded). */
  ready: false,
  /** True once all 7 WebGL hero cloudscape WebP plates have been uploaded to GPU textures. */
  texturesReady: false,
  /** Held true while SkyPreloader covers the viewport so GPU rests after its warmed full-texture frame. */
  held: false,
  /** Normalized progress [0..1] through 04 · Lepas pinned ascent transition. */
  releaseProgress: 0,
  /** Geomagnetic storm Kp index [1..9] (synced live by 08 · Termosfer AuroraSpectrum). */
  auroraKp: 4,
  /** Current ticker time in seconds (mirrored by SkyStage for gust timestamping). */
  clock: 0,
  /** Live viewport WebGL UV [u, v] (0 bottom .. 1 top) locked to the draggable SVG solar handle. */
  sunScreenUv: [0.68, 0.56] as [number, number],
  sunScreenReady: false,
  /** Ring buffer of interactive cursor/click atmospheric wind eddies (uGusts[8]). */
  gusts: Array.from({ length: GUST_SLOTS }, (): SkyGust => ({
    x: 0.5,
    y: 0.5,
    t: -20,
    strength: 0,
  })),
  gustCursor: 0,
  /** Latest click-triggered shooting star in night/twilight sky (x, y UV, trigger time, heading rad). */
  clickMeteor: {
    x: 0.5,
    y: 0.8,
    t: -20,
    angle: -0.45,
  },
};

/** Spawn an expanding atmospheric wind eddy / cloud swirl at viewport CSS coordinates. */
export function pushSkyGust(clientX: number, clientY: number, strength = 0.85) {
  if (typeof window === "undefined") return;
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  const slot = stageState.gusts[stageState.gustCursor];
  slot.x = Math.max(0, Math.min(1, clientX / w));
  slot.y = Math.max(0, Math.min(1, 1 - clientY / h));
  slot.t = stageState.clock;
  slot.strength = Math.max(0.15, Math.min(1.2, strength));
  stageState.gustCursor = (stageState.gustCursor + 1) % GUST_SLOTS;
}

/** Launch a luminous click-triggered shooting star across the upper night/twilight sky. */
export function triggerClickMeteor(clientX: number, clientY: number) {
  if (typeof window === "undefined") return;
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  const ux = Math.max(0.06, Math.min(0.94, clientX / w));
  const uy = Math.max(0.42, Math.min(0.95, 1 - clientY / h));
  // Aim gracefully downward-across toward the opposite side of the sky
  const dir = ux > 0.52 ? -1 : 1;
  const angle = dir > 0 ? -0.42 - (ux * 0.22) : Math.PI + 0.42 + ((1 - ux) * 0.22);
  stageState.clickMeteor.x = ux;
  stageState.clickMeteor.y = uy;
  stageState.clickMeteor.t = stageState.clock;
  stageState.clickMeteor.angle = angle;
}

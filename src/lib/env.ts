"use client";

export type Tier = "high" | "mid" | "low";

/**
 * Device capabilities and QA flags, read once on the client.
 * QA overrides:
 * - `?q=low|mid|high`  force rendering tier
 * - `?motion=reduce`   emulate prefers-reduced-motion
 * - `?offline=1`       force deterministic ISA fallback (skip network)
 * - `?t=<ISO>`         lock clock for visual QA (also skips live fetch)
 * - `?debug=1`         enable diagnostic HUD overlay
 */
export const env = {
  ready: false,
  tier: "high" as Tier,
  reduced: false,
  /** Mouse/trackpad with hover. Drives the optical reticle cursor and hover-only effects. */
  fine: false,
  /** Deterministic fallback mode (?offline=1 or locked QA time ?t=). */
  offline: false,
  /** Diagnostic HUD flag (?debug=1). */
  debug: false,
  /** Optional locked epoch ms parsed from ?t=<ISO>, or null for real clock. */
  lockedTime: null as number | null,
};

export function initEnv() {
  if (env.ready || typeof window === "undefined") return env;
  const params = new URLSearchParams(window.location.search);
  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean };
  };

  env.reduced =
    params.get("motion") === "reduce" ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  env.fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  const rawTime = params.get("t");
  if (rawTime) {
    const parsed = Date.parse(rawTime);
    if (Number.isFinite(parsed)) env.lockedTime = parsed;
  }

  env.offline = params.get("offline") === "1" || env.lockedTime !== null;
  env.debug = params.get("debug") === "1";

  const cores = nav.hardwareConcurrency || 4;
  const memory = nav.deviceMemory ?? 4;
  let tier: Tier = "high";
  if (nav.connection?.saveData || memory <= 2 || (cores <= 4 && memory <= 4)) tier = "low";
  else if (!env.fine || cores <= 6) tier = "mid";

  const forced = params.get("q");
  if (forced === "low" || forced === "mid" || forced === "high") tier = forced;
  env.tier = tier;
  env.ready = true;

  const root = document.documentElement;
  root.dataset.tier = tier;
  if (env.reduced) root.dataset.motion = "reduce";
  if (env.fine) root.dataset.pointer = "fine";
  if (env.offline) root.dataset.offline = "1";
  if (env.debug) root.dataset.debug = "1";

  return env;
}

/** Pick a value per device tier. */
export const byTier = <T,>(high: T, mid: T, low: T): T =>
  env.tier === "high" ? high : env.tier === "mid" ? mid : low;

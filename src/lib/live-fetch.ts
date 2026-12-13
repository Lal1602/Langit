"use client";

import { env } from "./env";

export type LiveSourceMode = "live" | "cached" | "fallback";

export interface LiveEnvelope<T> {
  data: T;
  mode: LiveSourceMode;
  fetchedAt: number;
  sourceLabel: string;
}

export interface LiveFetchOptions<T> {
  /** Namespaced sessionStorage cache key, e.g. "langit:weather:jakarta". */
  cacheKey: string;
  /** Remote JSON endpoint (HTTPS, no secrets). */
  url: string;
  /** Cache TTL in milliseconds (default 15 minutes). */
  ttlMs?: number;
  /** Strict network timeout in milliseconds (default 3,500 ms). */
  timeoutMs?: number;
  /** Boundary validator converting unknown JSON into typed data, or null on invalid shape. */
  parse: (raw: unknown) => T | null;
  /** Deterministic model fallback when offline, timed out, or failed. */
  fallback: () => T;
  /** Truthful label shown when live or cached data is active. */
  liveLabel: string | ((data: T) => string);
  /** Truthful label shown when deterministic model fallback is active. */
  fallbackLabel: string;
  /** Force deterministic fallback regardless of URL flags. */
  forceFallback?: boolean;
  /** Optional caller abort signal (e.g. component unmount). */
  signal?: AbortSignal;
}

interface StoredEntry {
  fetchedAt: number;
  payload: unknown;
}

/** Non-React runtime telemetry read by DebugHud via DOM refs (zero React renders). */
export const runtimeTelemetry = {
  lenisLerp: null as number | null,
  glScale: null as number | null,
  liveMode: "fallback" as LiveSourceMode,
  liveSource: "Model · ISA Standard",
};

export function reportLenisLerp(lerpValue: number | null) {
  runtimeTelemetry.lenisLerp = lerpValue;
}

export function reportGlScale(scale: number | null) {
  runtimeTelemetry.glScale = scale;
}

export function reportLiveStatus(mode: LiveSourceMode, sourceLabel: string) {
  runtimeTelemetry.liveMode = mode;
  runtimeTelemetry.liveSource = sourceLabel;
}

function isDeterministicOffline(): boolean {
  if (env.ready) return env.offline;
  if (typeof window === "undefined") return true;
  const params = new URLSearchParams(window.location.search);
  if (params.get("offline") === "1") return true;
  const rawT = params.get("t");
  return rawT !== null && Number.isFinite(Date.parse(rawT));
}

function readCache<T>(
  cacheKey: string,
  ttlMs: number,
  parse: (raw: unknown) => T | null,
): { data: T; fetchedAt: number } | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(cacheKey);
    if (!raw) return null;
    const entry = JSON.parse(raw) as Partial<StoredEntry>;
    if (typeof entry.fetchedAt !== "number" || Date.now() - entry.fetchedAt > ttlMs) {
      window.sessionStorage.removeItem(cacheKey);
      return null;
    }
    const parsed = parse(entry.payload);
    if (parsed === null) return null;
    return { data: parsed, fetchedAt: entry.fetchedAt };
  } catch {
    return null;
  }
}

function writeCache(cacheKey: string, payload: unknown, fetchedAt: number) {
  if (typeof window === "undefined") return;
  try {
    const entry: StoredEntry = { fetchedAt, payload };
    window.sessionStorage.setItem(cacheKey, JSON.stringify(entry));
  } catch {
    // Storage full or restricted — live data still succeeds cleanly.
  }
}

/**
 * Non-blocking hybrid live-data loader with deterministic fallback:
 * 1. Immediately returns fallback in QA deterministic modes (?offline=1, ?t=).
 * 2. Serves fresh sessionStorage cache within TTL when available.
 * 3. Fetches remote JSON with a strict AbortController timeout (default 3,500 ms)
 *    and boundary validation; falls back cleanly on any failure without throwing.
 */
export async function fetchLiveWithFallback<T>(
  options: LiveFetchOptions<T>,
): Promise<LiveEnvelope<T>> {
  const {
    cacheKey,
    url,
    ttlMs = 15 * 60 * 1000,
    timeoutMs = 3500,
    parse,
    fallback,
    liveLabel,
    fallbackLabel,
    forceFallback = false,
    signal,
  } = options;

  const makeFallback = (): LiveEnvelope<T> => {
    const envelope: LiveEnvelope<T> = {
      data: fallback(),
      mode: "fallback",
      fetchedAt: Date.now(),
      sourceLabel: fallbackLabel,
    };
    reportLiveStatus(envelope.mode, envelope.sourceLabel);
    return envelope;
  };

  if (forceFallback || isDeterministicOffline() || typeof fetch === "undefined") {
    return makeFallback();
  }

  const cached = readCache(cacheKey, ttlMs, parse);
  if (cached) {
    const label = typeof liveLabel === "function" ? liveLabel(cached.data) : liveLabel;
    const envelope: LiveEnvelope<T> = {
      data: cached.data,
      mode: "cached",
      fetchedAt: cached.fetchedAt,
      sourceLabel: label,
    };
    reportLiveStatus(envelope.mode, envelope.sourceLabel);
    return envelope;
  }

  const controller = new AbortController();
  const onCallerAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) return makeFallback();
    signal.addEventListener("abort", onCallerAbort, { once: true });
  }

  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return makeFallback();

    const json: unknown = await res.json();
    const parsed = parse(json);
    if (parsed === null) return makeFallback();

    const now = Date.now();
    writeCache(cacheKey, json, now);
    const label = typeof liveLabel === "function" ? liveLabel(parsed) : liveLabel;
    const envelope: LiveEnvelope<T> = {
      data: parsed,
      mode: "live",
      fetchedAt: now,
      sourceLabel: label,
    };
    reportLiveStatus(envelope.mode, envelope.sourceLabel);
    return envelope;
  } catch {
    return makeFallback();
  } finally {
    window.clearTimeout(timer);
    if (signal) signal.removeEventListener("abort", onCallerAbort);
  }
}

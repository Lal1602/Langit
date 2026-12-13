export const clamp = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v));

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Logarithmic interpolation between `a` and `b` for `t` in [0, 1].
 * - Strictly positive ranges use exact geometric interpolation: a * (b / a)^t.
 * - Non-negative ranges touching 0 use shifted log1p interpolation so t=0 -> a
 *   and t=1 -> b without NaN or Infinity.
 * - Signed ranges fall back to linear interpolation.
 */
export function lerpLog(a: number, b: number, t: number): number {
  const u = clamp(t);
  if (a === b) return a;
  if (a > 0 && b > 0) return a * Math.pow(b / a, u);
  if (a >= 0 && b >= 0) {
    return Math.expm1(lerp(Math.log1p(a), Math.log1p(b), u));
  }
  return lerp(a, b, u);
}

/** Map v from [a, b] to [c, d], clamped. */
export function mapRange(v: number, a: number, b: number, c: number, d: number): number {
  if (b === a) return c;
  return lerp(c, d, clamp((v - a) / (b - a)));
}

export function smoothstep(a: number, b: number, v: number): number {
  if (b === a) return v < a ? 0 : 1;
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
}

/** Frame-rate independent exponential smoothing. dt in seconds. */
export const damp = (a: number, b: number, lambda: number, dt: number) =>
  lerp(a, b, 1 - Math.exp(-lambda * dt));

/** Deterministic Mulberry32 PRNG so layouts match across server and client. */
export function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type RGB = [number, number, number];

export const hexToRgb = (hex: string): RGB => {
  const clean = hex.startsWith("#") ? hex.slice(1) : hex;
  const n = parseInt(clean, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

export const mixRgb = (a: RGB, b: RGB, t: number): RGB => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
  lerp(a[2], b[2], t),
];

export const rgbToCss = (c: RGB) =>
  `rgb(${Math.round(c[0] * 255)} ${Math.round(c[1] * 255)} ${Math.round(c[2] * 255)})`;

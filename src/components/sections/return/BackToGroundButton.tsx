"use client";

import { ret } from "@/content/copy";
import { env } from "@/lib/env";
import { scrollToTarget } from "@/lib/scroll";

/**
 * Smooth Lenis ascent-reversal control returning the visitor cleanly from
 * 09 · Kembali back to 01 · Sekarang (0 m). Falls back to instant scroll
 * under prefers-reduced-motion / ?motion=reduce.
 */
export function BackToGroundButton() {
  return (
    <a
      href="#now"
      onClick={(e) => {
        e.preventDefault();
        scrollToTarget("#now", { duration: env.reduced ? 0 : 1.8 });
      }}
      className="atlas-mono inline-flex min-h-11 items-center border border-[var(--color-ink)] bg-[var(--color-ink)] px-5 py-2.5 text-[var(--color-cloud)] transition-colors hover:bg-transparent hover:text-[var(--color-ink)]"
    >
      {ret.backToGround} (0 m) ↑
    </a>
  );
}

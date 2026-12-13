"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import { landmarks } from "@/content/copy";
import { axis } from "@/lib/axis";
import { useBalloon } from "@/lib/balloon";
import { addTick } from "@/lib/ticker";

/**
 * Altitude-pinned Stratospheric Benchmarks Strip (`19 km -> 39 km`) inside 06 · Stratosfer.
 * - Pairs Felix Baumgartner's 38,969 m record with the curated halo-free L3
 *   `/assets/landmarks/strato-capsule.png` plate.
 * - Syncs the balloon-burst benchmark dynamically to the visitor's own signed tag altitude.
 * - Highlights whichever landmark is closest to live scroll `axis.altitudeMetres`
 *   via direct DOM attributes (`data-landmark-active`, 0 React renders/frame).
 */
export function AltitudeLandmarks() {
  const profile = useBalloon();
  const itemRefs = useRef<Array<HTMLLIElement | null>>([]);

  const baseList = landmarks.filter((l) => l.m >= 19000 && l.m <= 40000);
  const items = baseList
    .map((lm) =>
      lm.m === 32000
        ? {
            ...lm,
            m: profile.burstMetres,
            label: `${(profile.burstMetres / 1000).toFixed(1)} km`,
            title: profile.signed ? `${profile.name}'s balloon burst` : lm.title,
            note: `Deterministic burst altitude (${profile.peakDiameterRatio.toFixed(2)}× peak diameter) for this sounding tag.`,
          }
        : lm,
    )
    .sort((a, b) => b.m - a.m);

  const burstMetres = profile.burstMetres;

  useEffect(() => {
    let lastActiveIdx = -1;
    const altitudes = [38969, burstMetres, 25929, 19000].sort((a, b) => b - a);

    return addTick(() => {
      const alt = axis.altitudeMetres;
      // Only highlight proximity while inside the stratosphere altitude band (12–50 km).
      let activeIdx = -1;
      if (alt >= 12000 && alt <= 50000) {
        let bestDist = Infinity;
        for (let i = 0; i < altitudes.length; i++) {
          const d = Math.abs(alt - altitudes[i]);
          if (d < bestDist) {
            bestDist = d;
            activeIdx = i;
          }
        }
      }

      if (activeIdx !== lastActiveIdx) {
        lastActiveIdx = activeIdx;
        itemRefs.current.forEach((el, idx) => {
          if (!el) return;
          el.toggleAttribute("data-landmark-active", idx === activeIdx);
        });
      }
    });
  }, [burstMetres]);

  return (
    <div className="mt-16 border-t border-[var(--color-cloud)]/16 pt-12" data-ascent-frame="">
      <div className="atlas-grid items-center gap-y-10">
        {/* Left: Floating Curated L3 Strato-Capsule Specimen in Open Cobalt Space (3D mouse tilt!) */}
        <div className="col-span-12 lg:col-span-4" data-tilt-3d="">
          <div className="flex flex-col items-center py-4 text-center">
            <span className="atlas-mono text-[var(--color-brass)]">
              STRATOSPHERIC BENCHMARK · 38,969 M
            </span>
            <Image
              src="/assets/landmarks/strato-capsule.png"
              alt="Pressurized stratospheric research jump capsule at 38,969 metres"
              width={400}
              height={480}
              unoptimized
              className="mt-5 h-56 w-auto object-contain drop-shadow-[0_18px_36px_rgba(8,12,21,0.55)]"
            />
            <p className="mt-4 font-mono text-xs text-[var(--color-cloud)]">
              Pressurized Gondola · ~3.2 hPa
            </p>
            <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-[var(--color-cloud-soft)]">
              At 39 km, air density is less than 0.4% of sea level — a pressurized suit and capsule
              are required just as in orbit.
            </p>
          </div>
        </div>

        {/* Right: 4 True-Altitude Stratospheric Landmarks with live scroll-proximity highlight */}
        <div className="col-span-12 lg:col-span-7 lg:col-start-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--color-cloud)]/14 pb-3">
            <span className="atlas-mono text-[var(--color-brass)]">
              Altitude Landmarks · 19 km → 39 km
            </span>
            <span className="atlas-mono text-[var(--color-cloud-soft)]">
              PINNED TO TRUE GEOMETRIC ALTITUDE
            </span>
          </div>

          <ol className="mt-4 divide-y divide-[var(--color-cloud)]/12" data-ascent-stagger="">
            {items.map((lm, idx) => (
              <li
                key={lm.title}
                ref={(el) => {
                  itemRefs.current[idx] = el;
                }}
                data-stagger-item=""
                className="landmark-row grid grid-cols-[6rem_1fr] items-baseline gap-x-4 border-l-2 border-transparent py-4 pl-3 transition-colors duration-300"
              >
                <span className="atlas-mono tabular-nums text-[var(--color-brass)]">{lm.label}</span>
                <div>
                  <span className="text-sm font-medium text-[var(--color-cloud)]">{lm.title}</span>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--color-cloud-soft)] sm:text-sm">
                    {lm.note}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}

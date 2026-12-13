import type { CSSProperties } from "react";
import { AltitudeLandmarks } from "@/components/sections/stratosphere/AltitudeLandmarks";
import { BurstMoment } from "@/components/sections/stratosphere/BurstMoment";
import { OzoneThermometer } from "@/components/sections/stratosphere/OzoneThermometer";
import { HorizonArc } from "@/components/ui/HorizonArc";
import { ZoneHeader } from "@/components/ui/ZoneHeader";
import { stratosphere, zones } from "@/content/copy";

/**
 * 06 · Stratosfer (12–50 km) — Fig. 2: Open-Canvas Inverted ISA Temperature Profile,
 * Ozone UV Shield (20–35 km), Floating Stratospheric Landmarks, and Signature Balloon Burst.
 */
export function Stratosphere() {
  const z = zones[5];
  const headingStyle = { "--atlas-wght": z.displayWeight } as CSSProperties;

  return (
    <section
      id={z.id}
      className="zone sky-band-stratosphere clip-box relative py-28 text-[var(--color-cloud)] md:py-40"
      suppressHydrationWarning
      data-axis-from={z.axisFrom}
      data-axis-to={z.axisTo}
      data-axis-scale={z.axisScale}
      data-zone={z.idName}
      data-zone-en={z.en}
      data-surface={z.surface}
      data-atmosphere={z.atmosphere}
    >
      {/* Monumental parallax outline numeral (50 km) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-[8%] flex justify-center overflow-hidden"
      >
        <p
          className="altitude-numeral whitespace-nowrap text-[clamp(9rem,30vw,30rem)] opacity-70"
          data-speed="0.34"
        >
          50 km
        </p>
      </div>

      <div className="atlas-wrap relative z-10">
        <ZoneHeader zone={z} tone="dark" />

        {/* Chapter lead */}
        <div className="atlas-grid mt-14 items-end gap-y-10">
          <div className="col-span-12 lg:col-span-7">
            <h2
              className="atlas-display text-[clamp(2.8rem,6vw,5.6rem)] leading-[0.93]"
              style={headingStyle}
              data-ascent-lines=""
            >
              {stratosphere.title.map((line) => (
                <span key={line} className="block overflow-clip pb-[0.08em] -mb-[0.08em]">
                  <span className="ascent-line block">{line}</span>
                </span>
              ))}
            </h2>
          </div>
          <div className="col-span-12 lg:col-span-5">
            <p className="atlas-lede text-[var(--color-cloud-soft)]" data-ascent-reveal="">
              {stratosphere.body}
            </p>
          </div>
        </div>

        <dl
          className="mt-12 grid gap-6 border-y border-[var(--color-cloud)]/15 py-6 sm:grid-cols-3"
          data-ascent-stagger=""
        >
          {stratosphere.facts.map((f) => (
            <div
              key={f.k}
              className="border-l border-[var(--color-ozone)]/80 pl-4"
              data-stagger-item=""
            >
              <dt className="atlas-mono text-[var(--color-cloud-soft)]">{f.k}</dt>
              <dd className="atlas-display mt-1 text-xl tabular-nums text-[var(--color-cloud)] sm:text-2xl">
                {f.v}
              </dd>
            </div>
          ))}
        </dl>

        {/* Fig. 2 — Borderless Inverted ISA Thermometer & Ozone UV Shield */}
        <div className="mt-24">
          <div className="atlas-grid items-end gap-y-6">
            <div className="col-span-12 lg:col-span-6">
              <p className="atlas-mono text-[var(--color-brass)]">{stratosphere.plate.kicker}</p>
              <h3
                className="atlas-display mt-3 text-[clamp(2.1rem,4vw,3.6rem)] leading-[0.96]"
                style={headingStyle}
                data-ascent-lines=""
              >
                {stratosphere.plate.title.map((line) => (
                  <span key={line} className="block overflow-clip pb-[0.08em] -mb-[0.08em]">
                    <span className="ascent-line block">{line}</span>
                  </span>
                ))}
              </h3>
            </div>
            <div className="col-span-12 lg:col-span-6">
              <p className="text-sm leading-relaxed text-[var(--color-cloud-soft)] sm:text-base">
                {stratosphere.plate.body}
              </p>
              <p className="atlas-mono mt-3 text-[var(--color-brass)]">{stratosphere.plate.hint}</p>
            </div>
          </div>

          <OzoneThermometer />
        </div>

        {/* Floating Pressurized Gondola & Altitude Landmarks */}
        <AltitudeLandmarks />

        {/* Open-Space Signature Radiosonde Burst Moment */}
        <BurstMoment />

        <HorizonArc
          curvature={0.6}
          stroke="var(--color-ozone)"
          opacity={0.5}
          ticks
          className="mt-20"
        />
      </div>
    </section>
  );
}

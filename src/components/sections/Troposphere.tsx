import type { CSSProperties } from "react";
import { CloudAtlas } from "@/components/sections/troposphere/CloudAtlas";
import { CloudPostageStamp } from "@/components/stickers/SkyStamps";
import { SkySticker } from "@/components/stickers/SkySticker";
import { HorizonArc } from "@/components/ui/HorizonArc";
import { ZoneHeader } from "@/components/ui/ZoneHeader";
import { troposphere, zones } from "@/content/copy";

/**
 * 05 · Troposfer (2–12 km) — Fig. 1: Open-Sky Atlas of 10 WMO Cloud Genera & Tropopause Lid.
 * Features monumental parallax outline altitude numeral (12 km) and throwable CloudPostageStamp.
 */
export function Troposphere() {
  const z = zones[4];
  const headingStyle = { "--atlas-wght": z.displayWeight } as CSSProperties;

  return (
    <section
      id={z.id}
      className="zone sky-band-troposphere clip-box relative py-28 text-[var(--color-cloud)] md:py-40"
      suppressHydrationWarning
      data-axis-from={z.axisFrom}
      data-axis-to={z.axisTo}
      data-axis-scale={z.axisScale}
      data-zone={z.idName}
      data-zone-en={z.en}
      data-surface={z.surface}
      data-atmosphere={z.atmosphere}
    >
      {/* Monumental parallax outline altitude numeral (Langit's vertical architecture) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-[9%] flex justify-center overflow-hidden"
      >
        <p
          className="altitude-numeral whitespace-nowrap text-[clamp(9rem,30vw,30rem)] opacity-75"
          data-speed="0.32"
        >
          12 km
        </p>
      </div>

      {/* Touchable, throwable WMO Tropopause postage stamp */}
      <SkySticker
        className="top-[11%] right-[6%] hidden lg:block"
        size="clamp(5rem, 7.6vw, 6.8rem)"
        rotate={8}
        bob={6.4}
        label="Draggable 11 km Tropopause WMO Cloud Atlas postage stamp"
      >
        <CloudPostageStamp />
      </SkySticker>

      <div className="atlas-wrap relative z-10">
        <ZoneHeader zone={z} tone="sky" />

        {/* Chapter lead */}
        <div className="atlas-grid mt-14 items-end gap-y-10">
          <div className="col-span-12 lg:col-span-7">
            <h2
              className="atlas-display text-[clamp(2.8rem,6vw,5.6rem)] leading-[0.93]"
              style={headingStyle}
              data-ascent-lines=""
            >
              {troposphere.title.map((line) => (
                <span key={line} className="block overflow-clip pb-[0.08em] -mb-[0.08em]">
                  <span className="ascent-line block">{line}</span>
                </span>
              ))}
            </h2>
          </div>

          <div className="col-span-12 lg:col-span-5">
            <p className="atlas-lede text-[var(--color-cloud-sky)]" data-ascent-reveal="">
              {troposphere.body}
            </p>
          </div>
        </div>

        {/* 3 key physical facts (open air, hairline accents only) */}
        <dl
          className="mt-12 grid gap-6 border-y border-[var(--color-cloud)]/16 py-6 sm:grid-cols-3"
          data-ascent-stagger=""
        >
          {troposphere.facts.map((f) => (
            <div
              key={f.k}
              className="border-l border-[var(--color-brass-sky)]/60 pl-4"
              data-stagger-item=""
            >
              <dt className="atlas-mono text-[var(--color-cloud-sky)]">{f.k}</dt>
              <dd className="atlas-display mt-1 text-xl tabular-nums text-[var(--color-cloud)] sm:text-2xl">
                {f.v}
              </dd>
            </div>
          ))}
        </dl>

        {/* Fig. 1 — Open-Sky Cloud Atlas & Tropopause Ceiling */}
        <div className="mt-24">
          <div className="atlas-grid items-end gap-y-6">
            <div className="col-span-12 lg:col-span-6">
              <p className="atlas-mono text-[var(--color-brass-sky)]">{troposphere.atlas.kicker}</p>
              <h3
                className="atlas-display mt-3 text-[clamp(2.1rem,4vw,3.6rem)] leading-[0.96]"
                style={headingStyle}
                data-ascent-lines=""
              >
                {troposphere.atlas.title.map((line) => (
                  <span key={line} className="block overflow-clip pb-[0.08em] -mb-[0.08em]">
                    <span className="ascent-line block">{line}</span>
                  </span>
                ))}
              </h3>
            </div>
            <div className="col-span-12 lg:col-span-6">
              <p className="text-sm leading-relaxed text-[var(--color-cloud-sky)] sm:text-base">
                {troposphere.atlas.body}
              </p>
              <p className="atlas-mono mt-3 text-[var(--color-brass-sky)]">
                {troposphere.atlas.hint}
              </p>
            </div>
          </div>

          <CloudAtlas />
        </div>

        <HorizonArc
          curvature={0.4}
          stroke="var(--color-brass)"
          opacity={0.42}
          ticks
          className="mt-24"
        />
      </div>
    </section>
  );
}

import type { CSSProperties } from "react";
import { AuroraSpectrum } from "@/components/sections/thermosphere/AuroraSpectrum";
import { KarmanPlate } from "@/components/sections/thermosphere/KarmanPlate";
import { KarmanSeal } from "@/components/stickers/SkyStamps";
import { SkySticker } from "@/components/stickers/SkySticker";
import { HorizonArc } from "@/components/ui/HorizonArc";
import { ZoneHeader } from "@/components/ui/ZoneHeader";
import { thermosphere, zones } from "@/content/copy";

/**
 * 08 · Termosfer (85–100 km) — Fig. 4: Open-Void Measured 0 → 100 km Kármán Line Plate,
 * Cursor-Deflected WebGL Aurora Spectrum (Kp 1–9), Floating 90 km Airglow & Still Stars.
 */
export function Thermosphere() {
  const z = zones[7];
  const headingStyle = { "--atlas-wght": z.displayWeight } as CSSProperties;

  return (
    <section
      id={z.id}
      className="zone sky-band-thermosphere clip-box relative py-28 text-[var(--color-cloud)] md:py-40"
      suppressHydrationWarning
      data-axis-from={z.axisFrom}
      data-axis-to={z.axisTo}
      data-axis-scale={z.axisScale}
      data-zone={z.idName}
      data-zone-en={z.en}
      data-surface={z.surface}
      data-atmosphere={z.atmosphere}
    >
      {/* Monumental parallax outline numeral (100 km) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-[7%] flex justify-center overflow-hidden"
      >
        <p
          className="altitude-numeral whitespace-nowrap text-[clamp(8.5rem,28vw,28rem)] opacity-60"
          data-speed="0.32"
        >
          100 km
        </p>
      </div>

      {/* Touchable, throwable Kármán Line orbital seal */}
      <SkySticker
        className="top-[10%] right-[6%] hidden lg:block"
        size="clamp(5rem, 7.6vw, 6.8rem)"
        rotate={-9}
        bob={7}
        label="Draggable 100 km Kármán Line collector seal"
      >
        <KarmanSeal />
      </SkySticker>

      <div className="atlas-wrap relative z-10">
        <ZoneHeader zone={z} tone="dark" />

        {/* Chapter lead — thinnest Newsreader weight (260) in orbital vacuum */}
        <div className="atlas-grid mt-16 items-end gap-y-10">
          <div className="col-span-12 lg:col-span-8">
            <p className="atlas-mono mb-4 text-[var(--color-brass)]">
              {thermosphere.kicker} · MOVE CURSOR TO BEND THE LIVE AURORA CURTAIN
            </p>
            <h2
              className="atlas-display text-[clamp(3rem,6.6vw,6.2rem)] leading-[0.92]"
              style={headingStyle}
              data-ascent-lines=""
            >
              {thermosphere.title.map((line) => (
                <span key={line} className="block overflow-clip pb-[0.08em] -mb-[0.08em]">
                  <span className="ascent-line block">{line}</span>
                </span>
              ))}
            </h2>
          </div>

          <div className="col-span-12 lg:col-span-4">
            <p className="atlas-lede text-[var(--color-cloud-soft)]" data-ascent-reveal="">
              {thermosphere.body}
            </p>
          </div>
        </div>

        <dl
          className="mt-12 grid gap-6 border-y border-[var(--color-cloud)]/14 py-6 sm:grid-cols-3"
          data-ascent-stagger=""
        >
          {thermosphere.facts.map((f) => (
            <div
              key={f.k}
              className="border-l border-[var(--color-brass)]/65 pl-4"
              data-stagger-item=""
            >
              <dt className="atlas-mono text-[var(--color-cloud-soft)]">{f.k}</dt>
              <dd className="atlas-display mt-1 text-xl tabular-nums text-[var(--color-cloud)] sm:text-2xl">
                {f.v}
              </dd>
            </div>
          ))}
        </dl>

        {/* Fig. 4 — Open-Void Measured 0–100 km Scale Plate + Live Aurora Spectrum */}
        <div className="atlas-grid mt-20 items-start gap-y-16">
          <div className="col-span-12 lg:col-span-6" data-ascent-frame="">
            <KarmanPlate />
          </div>

          <div className="col-span-12 space-y-8 lg:col-span-5 lg:col-start-8" data-ascent-frame="">
            <div>
              <p className="atlas-mono text-[var(--color-brass)]">{thermosphere.aurora.kicker}</p>
              <h3
                className="atlas-display mt-3 text-[clamp(2rem,3.6vw,3.2rem)] leading-[1.0]"
                style={headingStyle}
              >
                {thermosphere.aurora.title}
              </h3>
              <p className="mt-4 text-sm leading-relaxed text-[var(--color-cloud-soft)] sm:text-base">
                {thermosphere.aurora.body}
              </p>
              <p className="atlas-mono mt-4 text-[var(--color-cloud-soft)]">
                {thermosphere.aurora.kpRange}
              </p>
            </div>

            <AuroraSpectrum />
          </div>
        </div>

        {/* Full ceremonial planetary curvature horizon arc */}
        <HorizonArc
          curvature={1}
          stroke="var(--color-brass)"
          opacity={0.58}
          ticks
          arcId="karman-earth-arc"
          inscription={thermosphere.curvatureCaption}
          className="mt-28"
        />
      </div>
    </section>
  );
}

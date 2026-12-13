import type { CSSProperties } from "react";
import { MeteorLab } from "@/components/sections/mesosphere/MeteorLab";
import { HorizonArc } from "@/components/ui/HorizonArc";
import { ZoneHeader } from "@/components/ui/ZoneHeader";
import { mesosphere, zones } from "@/content/copy";

/**
 * 07 · Mesosfer (50–85 km) — Fig. 3: Open-Sky Meteor Shield ("Ignorosphere"),
 * Ram-Pressure Compression Spectra, Noctilucent Clouds (82 km), and Red Sprites.
 */
export function Mesosphere() {
  const z = zones[6];
  const headingStyle = { "--atlas-wght": z.displayWeight } as CSSProperties;

  return (
    <section
      id={z.id}
      className="zone sky-band-mesosphere clip-box relative py-28 text-[var(--color-cloud)] md:py-40"
      suppressHydrationWarning
      data-axis-from={z.axisFrom}
      data-axis-to={z.axisTo}
      data-axis-scale={z.axisScale}
      data-zone={z.idName}
      data-zone-en={z.en}
      data-surface={z.surface}
      data-atmosphere={z.atmosphere}
    >
      {/* Monumental parallax outline numeral (85 km) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-[8%] flex justify-center overflow-hidden"
      >
        <p
          className="altitude-numeral whitespace-nowrap text-[clamp(9rem,30vw,30rem)] opacity-65"
          data-speed="0.34"
        >
          85 km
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
              {mesosphere.title.map((line) => (
                <span key={line} className="block overflow-clip pb-[0.08em] -mb-[0.08em]">
                  <span className="ascent-line block">{line}</span>
                </span>
              ))}
            </h2>
          </div>
          <div className="col-span-12 lg:col-span-5">
            <p className="atlas-lede text-[var(--color-cloud-soft)]" data-ascent-reveal="">
              {mesosphere.body}
            </p>
          </div>
        </div>

        <dl
          className="mt-12 grid gap-6 border-y border-[var(--color-cloud)]/14 py-6 sm:grid-cols-3"
          data-ascent-stagger=""
        >
          {mesosphere.facts.map((f) => (
            <div
              key={f.k}
              className="border-l border-[var(--color-twilight)]/70 pl-4"
              data-stagger-item=""
            >
              <dt className="atlas-mono text-[var(--color-cloud-soft)]">{f.k}</dt>
              <dd className="atlas-display mt-1 text-xl tabular-nums text-[var(--color-cloud)] sm:text-2xl">
                {f.v}
              </dd>
            </div>
          ))}
        </dl>

        {/* Fig. 3 — Open-Sky Interactive Meteor Chamber & Real Chondrite/Iron Specimens */}
        <div className="mt-24">
          <div className="atlas-grid items-end gap-y-6">
            <div className="col-span-12 lg:col-span-6">
              <p className="atlas-mono text-[var(--color-twilight)]">{mesosphere.plate.kicker}</p>
              <h3
                className="atlas-display mt-3 text-[clamp(2.1rem,4vw,3.6rem)] leading-[0.96]"
                style={headingStyle}
                data-ascent-lines=""
              >
                {mesosphere.plate.title.map((line) => (
                  <span key={line} className="block overflow-clip pb-[0.08em] -mb-[0.08em]">
                    <span className="ascent-line block">{line}</span>
                  </span>
                ))}
              </h3>
            </div>
            <div className="col-span-12 lg:col-span-6">
              <p className="text-sm leading-relaxed text-[var(--color-cloud-soft)] sm:text-base">
                {mesosphere.plate.body}
              </p>
              <p className="atlas-mono mt-3 text-[var(--color-brass)]">{mesosphere.plate.hint}</p>
            </div>
          </div>

          <MeteorLab />
        </div>

        <HorizonArc
          curvature={0.8}
          stroke="var(--color-twilight)"
          opacity={0.44}
          ticks
          className="mt-24"
        />
      </div>
    </section>
  );
}

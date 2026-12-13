import type { CSSProperties } from "react";
import { RadiosondeSouvenir } from "@/components/balloon/RadiosondeSouvenir";
import { BackToGroundButton } from "@/components/sections/return/BackToGroundButton";
import { NextHorizonTurn } from "@/components/sections/return/NextHorizonTurn";
import { CloudDivider } from "@/components/ui/CloudDivider";
import { Magnetic } from "@/components/ui/Magnetic";
import { SeriesStrip } from "@/components/ui/SeriesStrip";
import { ZoneHeader } from "@/components/ui/ZoneHeader";
import { ret, site, zones } from "@/content/copy";

/**
 * 09 · Kembali (100 km → 0 m) — Seamless Atmospheric Re-Entry into Warm Cotton Rag,
 * Radiosonde Souvenir Postcard, Magnetic Back-to-Ground Action, and Series Strip.
 */
export function Return() {
  const z = zones[8];
  const headingStyle = { "--atlas-wght": z.displayWeight } as CSSProperties;

  return (
    <footer
      id={z.id}
      style={{
        background:
          "linear-gradient(180deg, transparent 0px, rgba(16, 20, 34, 0.24) 88px, rgba(50, 44, 62, 0.62) 168px, rgba(146, 114, 102, 0.86) 236px, #DFC5AE 292px, var(--color-rag) 348px, var(--color-rag) 100%)",
      }}
      className="zone relative z-10 flex min-h-[100svh] flex-col justify-end overflow-x-clip pt-56 pb-16 text-[var(--color-ink)] md:pt-64 md:pb-24"
      suppressHydrationWarning
      data-axis-from={z.axisFrom}
      data-axis-to={z.axisTo}
      data-axis-scale={z.axisScale}
      data-zone={z.idName}
      data-zone-en={z.en}
      data-surface={z.surface}
      data-atmosphere={z.atmosphere}
    >
      {/* Seamless warm atmospheric mist veil melting twilight sky into cotton rag */}
      <CloudDivider
        fill="var(--color-rag)"
        mist="rgba(223, 197, 174, 0.44)"
        className="top-52 z-10"
      />

      <div className="atlas-wrap relative z-20">
        <ZoneHeader zone={z} tone="light" />

        {/* Open cotton-rag editorial lead + Radiosonde recovery postcard */}
        <div className="atlas-grid mt-12 items-start gap-y-12">
          <div className="col-span-12 lg:col-span-6">
            <p className="atlas-mono mb-4 text-[var(--color-brass-ink)]">{ret.kicker}</p>
            <h2
              className="atlas-display text-[clamp(2.6rem,5.2vw,4.8rem)] leading-[0.94]"
              style={headingStyle}
              data-ascent-lines=""
            >
              {ret.title.map((line) => (
                <span key={line} className="block overflow-clip pb-[0.08em] -mb-[0.08em]">
                  <span className="ascent-line block">{line}</span>
                </span>
              ))}
            </h2>
            <p className="atlas-lede mt-6 text-[var(--color-ink-soft)]" data-ascent-reveal="">
              {ret.body}
            </p>

            <NextHorizonTurn />

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Magnetic strength={0.2}>
                <BackToGroundButton />
              </Magnetic>
              <Magnetic strength={0.18}>
                <a
                  href={`mailto:${site.email}`}
                  className="atlas-mono inline-flex min-h-11 items-center border border-[var(--color-ink)]/30 px-4 py-2.5 text-[var(--color-ink)] transition-colors hover:border-[var(--color-ink)]"
                >
                  {site.email}
                </a>
              </Magnetic>
            </div>
          </div>

          {/* Personalized Archival Radiosonde Recovery Postcard with subtle 3D tilt */}
          <div
            className="col-span-12 lg:col-span-5 lg:col-start-8"
            data-ascent-frame=""
            data-lift="12"
            data-tilt-3d=""
          >
            <RadiosondeSouvenir />
          </div>
        </div>

        {/* Series Cross-Section Strip */}
        <div className="mt-16" data-ascent-frame="">
          <SeriesStrip />
        </div>

        {/* Scientific Sources & Colophon */}
        <div className="mt-10 flex flex-col justify-between gap-4 border-t border-[var(--color-ink)]/14 pt-6 md:flex-row md:items-end">
          <p className="max-w-[68ch] text-xs leading-relaxed text-[var(--color-ink-soft)]">
            {ret.sources}
          </p>
          <div className="flex shrink-0 flex-wrap items-baseline gap-x-4 gap-y-1">
            <span className="atlas-mono text-[var(--color-ink-soft)]">
              {ret.made}{" "}
              <a
                href={site.github}
                target="_blank"
                rel="noreferrer"
                className="inline-block py-2 text-[var(--color-ink)] underline decoration-[var(--color-brass)]/60 underline-offset-4 hover:text-[var(--color-brass-ink)]"
              >
                {site.author}
              </a>
            </span>
            <span className="atlas-mono text-[var(--color-brass-ink)]">
              {site.issue} · {site.name}
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}

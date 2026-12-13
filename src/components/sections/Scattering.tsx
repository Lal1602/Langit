import type { CSSProperties } from "react";
import { ScatteringLab } from "@/components/sections/scattering/ScatteringLab";
import { CloudDivider } from "@/components/ui/CloudDivider";
import { ZoneHeader } from "@/components/ui/ZoneHeader";
import { scattering, zones } from "@/content/copy";

const SCRUB_STATEMENT =
  "Sunlight arrives white. Short blue waves scatter five times more fiercely than red — turning overhead sky azure, and low twilight beams into copper and rose.";

/**
 * 02 · Cahaya (0 m) — Open-canvas Rayleigh λ⁻⁴ scattering & Kasten–Young air mass.
 * Borderless cotton-rag editorial spread with scroll-scrubbed word illumination
 * and one effortless interactive sun-elevation prism.
 */
export function Scattering() {
  const z = zones[1];
  const headingStyle = { "--atlas-wght": z.displayWeight } as CSSProperties;

  return (
    <section
      id={z.id}
      style={{
        background:
          "linear-gradient(180deg, transparent 0px, rgba(242, 239, 233, 0.58) 44px, var(--color-rag) 96px, var(--color-rag) 100%)",
      }}
      className="zone relative pt-32 pb-24 text-[var(--color-ink)] md:pt-44 md:pb-36"
      suppressHydrationWarning
      data-axis-from={z.axisFrom}
      data-axis-to={z.axisTo}
      data-axis-scale={z.axisScale}
      data-zone={z.idName}
      data-zone-en={z.en}
      data-surface={z.surface}
      data-atmosphere={z.atmosphere}
    >
      {/* Scroll-revealed feathered mist veil melting Hero 3D clouds cleanly into cotton rag */}
      <CloudDivider
        fill="var(--color-rag)"
        mist="rgba(242, 239, 233, 0.42)"
        className="top-0 z-10 !h-[96px]"
      />
      <div className="atlas-wrap relative z-20">
        <ZoneHeader zone={z} tone="light" />

        <div className="atlas-grid mt-14 items-start gap-y-14">
          {/* Left column: poetic headline + effortless 2-second scrub-word story */}
          <div className="col-span-12 lg:col-span-5">
            <p className="atlas-mono mb-4 text-[var(--color-brass-ink)]">{scattering.kicker}</p>
            <h2
              className="atlas-display text-[clamp(2.6rem,5.2vw,5rem)] leading-[0.94]"
              style={headingStyle}
              data-ascent-lines=""
            >
              {scattering.title.map((line) => (
                <span key={line} className="block overflow-clip pb-[0.08em] -mb-[0.08em]">
                  <span className="ascent-line block">{line}</span>
                </span>
              ))}
            </h2>

            {/* Scroll-scrubbed poetic revelation (instant comprehension in 2 seconds) */}
            <p
              className="atlas-display mt-8 text-[clamp(1.25rem,2vw,1.65rem)] leading-[1.42] text-[var(--color-ink)]"
              data-scrub-words=""
            >
              {SCRUB_STATEMENT.split(" ").map((word, idx, arr) => (
                <span key={`${word}-${idx}`} className="w inline-block">
                  {word}
                  {idx < arr.length - 1 ? "\u00A0" : ""}
                </span>
              ))}
            </p>

            <div className="mt-8 border-l-2 border-[var(--color-brass)] pl-4" data-ascent-frame="">
              <p className="atlas-mono text-[var(--color-brass-ink)]">{scattering.equationLabel}</p>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-ink-soft)]">
                Overhead at noon, sunlight cuts through 1× air mass. At sunset, the slant path grows
                38× longer — stripping out blue miles upwind before the light reaches your eyes.
              </p>
            </div>
          </div>

          {/* Right column: borderless interactive Rayleigh slant-path canvas */}
          <div className="col-span-12 lg:col-span-6 lg:col-start-7" data-ascent-frame="" data-lift="14">
            <ScatteringLab />
          </div>
        </div>
      </div>
    </section>
  );
}

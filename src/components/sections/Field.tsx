import type { CSSProperties } from "react";
import { BalloonSign } from "@/components/balloon/BalloonSign";
import { WeatherStation } from "@/components/sections/field/WeatherStation";
import { WindVane } from "@/components/sections/field/WindVane";
import { HorizonArc } from "@/components/ui/HorizonArc";
import { ZoneHeader } from "@/components/ui/ZoneHeader";
import { balloon, field, zones } from "@/content/copy";

/**
 * 03 · Padang (0 m) — Live Surface Meteorological Station & Radiosonde Dossier.
 */
export function Field() {
  const z = zones[2];
  const headingStyle = { "--atlas-wght": z.displayWeight } as CSSProperties;

  return (
    <section
      id={z.id}
      className="zone bg-[var(--color-rag)] pt-6 pb-24 text-[var(--color-ink)] md:pb-36"
      suppressHydrationWarning
      data-axis-from={z.axisFrom}
      data-axis-to={z.axisTo}
      data-axis-scale={z.axisScale}
      data-zone={z.idName}
      data-zone-en={z.en}
      data-surface={z.surface}
      data-atmosphere={z.atmosphere}
    >
      <div className="atlas-wrap">
        <HorizonArc curvature={0.12} stroke="#16212C" opacity={0.18} className="mb-14" />
        <ZoneHeader zone={z} tone="light" />

        {/* Part A — Live Surface Station & Global Reference Stations */}
        <div className="atlas-grid mt-14 items-start gap-y-12">
          <div className="col-span-12 lg:col-span-5">
            <p className="atlas-mono mb-4 text-[var(--color-brass-ink)]">{field.kicker}</p>
            <h2
              className="atlas-display text-[clamp(2.4rem,4.6vw,4.25rem)] leading-[0.95]"
              style={headingStyle}
              data-ascent-lines=""
            >
              {field.title.map((line) => (
                <span key={line} className="block overflow-clip pb-[0.08em] -mb-[0.08em]">
                  <span className="ascent-line block">{line}</span>
                </span>
              ))}
            </h2>
            <p className="atlas-lede mt-6 text-[var(--color-ink-soft)]" data-ascent-reveal="">
              {field.body}
            </p>
            <p className="mt-5 text-xs leading-relaxed text-[var(--color-ink-soft)]">
              {field.stationDisclaimer}
            </p>
            <div data-ascent-frame="">
              <WindVane />
            </div>
          </div>

          <div className="col-span-12 lg:col-span-6 lg:col-start-7" data-ascent-frame="">
            <WeatherStation />
          </div>
        </div>

        {/* Part B — Radiosonde Balloon Companion Dossier */}
        <div className="mt-20 border-t border-[var(--color-brass)]/55 pt-16">
          <div className="atlas-grid items-start gap-y-12">
            <div className="col-span-12 lg:col-span-5">
              <p className="atlas-mono mb-4 text-[var(--color-brass-ink)]">{balloon.kicker}</p>
              <h3
                className="atlas-display text-[clamp(2.2rem,4.2vw,3.8rem)] leading-[0.96]"
                style={headingStyle}
                data-ascent-lines=""
              >
                {balloon.title.map((line) => (
                  <span key={line} className="block overflow-clip pb-[0.08em] -mb-[0.08em]">
                    <span className="ascent-line block">{line}</span>
                  </span>
                ))}
              </h3>
              <p className="atlas-lede mt-5 text-[var(--color-ink-soft)]" data-ascent-reveal="">
                {balloon.body}
              </p>

              <dl
                className="mt-7 grid grid-cols-2 gap-x-5 gap-y-4 border-t border-[var(--color-ink)]/14 pt-5"
                data-ascent-stagger=""
              >
                {balloon.specs.map((spec) => (
                  <div key={spec.k} data-stagger-item="">
                    <dt className="atlas-mono text-[var(--color-ink-soft)]">{spec.k}</dt>
                    <dd className="mt-1 font-mono text-xs tabular-nums text-[var(--color-ink)]">
                      {spec.v}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>

            {/* Open Boyle's Law expansion proportion diagram & stitched cloth tag */}
            <div className="col-span-12 lg:col-span-6 lg:col-start-7" data-ascent-frame="" data-tilt-3d="">
              <div className="border-t border-[var(--color-ink)]/18 pt-6">
                <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3">
                  <span className="atlas-mono text-[var(--color-brass-ink)]">
                    Boyle&apos;s Law · Diameter vs Pressure
                  </span>
                  <span className="atlas-mono text-[var(--color-ink-soft)]">P₁V₁ = P₂V₂</span>
                </div>

                <svg
                  className="mt-6 block h-auto w-full"
                  viewBox="0 0 560 190"
                  role="img"
                  aria-label="Geometric scale diagram showing a weather balloon expanding from 1x diameter at 0 km (1013 hPa), to 1.8x at 12 km (194 hPa), to 4.5x burst threshold near 32 km (8.7 hPa)"
                >
                  <line x1="24" y1="154" x2="536" y2="154" stroke="#16212C" strokeWidth="1" opacity="0.2" />

                  <circle cx="88" cy="118" r="12" fill="none" stroke="#16212C" strokeWidth="1.4" />
                  <line x1="88" y1="130" x2="88" y2="148" stroke="#4C5B6B" strokeWidth="0.9" strokeDasharray="2 2" />
                  <rect x="83" y="148" width="10" height="6" fill="#B89A58" />
                  <text x="88" y="172" textAnchor="middle" fill="#16212C" fontSize="10" fontFamily="var(--font-mono)">
                    0 KM · 1.0×
                  </text>
                  <text x="88" y="185" textAnchor="middle" fill="#4C5B6B" fontSize="9.5" fontFamily="var(--font-mono)">
                    1013 hPa
                  </text>

                  <circle cx="238" cy="108" r="22" fill="none" stroke="#4E7FB3" strokeWidth="1.4" />
                  <line x1="238" y1="130" x2="238" y2="148" stroke="#4C5B6B" strokeWidth="0.9" strokeDasharray="2 2" />
                  <rect x="233" y="148" width="10" height="6" fill="#B89A58" />
                  <text x="238" y="172" textAnchor="middle" fill="#16212C" fontSize="10" fontFamily="var(--font-mono)">
                    12 KM · 1.8×
                  </text>
                  <text x="238" y="185" textAnchor="middle" fill="#4C5B6B" fontSize="9.5" fontFamily="var(--font-mono)">
                    194 hPa
                  </text>

                  <circle
                    cx="432"
                    cy="76"
                    r="54"
                    fill="#DCE5EC"
                    fillOpacity="0.45"
                    stroke="#6D5622"
                    strokeWidth="1.5"
                    strokeDasharray="5 4"
                  />
                  <line x1="432" y1="130" x2="432" y2="148" stroke="#4C5B6B" strokeWidth="0.9" strokeDasharray="2 2" />
                  <rect x="427" y="148" width="10" height="6" fill="#D98A64" />
                  <text x="432" y="172" textAnchor="middle" fill="#16212C" fontSize="10" fontFamily="var(--font-mono)">
                    ~32 KM · ~4.5× BURST
                  </text>
                  <text x="432" y="185" textAnchor="middle" fill="#6D5622" fontSize="9.5" fontFamily="var(--font-mono)">
                    ~8.7 hPa
                  </text>
                </svg>

                <BalloonSign />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

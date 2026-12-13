import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { HorizonArc } from "@/components/ui/HorizonArc";
import { site } from "@/content/copy";

export const metadata: Metadata = {
  title: `404 · Beyond 100 km — ${site.name}`,
  description: "Coordinate lies outside the 0 m to 100 km sounding chart.",
};

const STILL_STARS = [
  { cx: 7, cy: 14, r: 1.1, o: 0.7 },
  { cx: 14, cy: 32, r: 0.8, o: 0.45 },
  { cx: 22, cy: 10, r: 1.4, o: 0.85 },
  { cx: 31, cy: 24, r: 0.9, o: 0.55 },
  { cx: 43, cy: 12, r: 1.0, o: 0.65 },
  { cx: 56, cy: 18, r: 1.3, o: 0.8 },
  { cx: 68, cy: 9, r: 0.9, o: 0.6 },
  { cx: 76, cy: 28, r: 1.2, o: 0.72 },
  { cx: 84, cy: 15, r: 1.5, o: 0.9 },
  { cx: 92, cy: 25, r: 0.9, o: 0.55 },
  { cx: 19, cy: 52, r: 0.8, o: 0.4 },
  { cx: 88, cy: 48, r: 1.0, o: 0.5 },
  { cx: 62, cy: 41, r: 0.8, o: 0.45 },
  { cx: 37, cy: 38, r: 1.1, o: 0.55 },
] as const;

/**
 * Bespoke archival 404 plate — "Off the Sounding Chart · Beyond 100 km".
 * Maintains Langit's vacuum-to-brass instrument aesthetic with zero twinkling
 * pinpoint stars, halo-free radiosonde parachute plate, and curved Earth limb.
 */
export default function NotFound() {
  return (
    <main className="relative flex min-h-[100svh] flex-col justify-between overflow-hidden bg-[var(--color-vacuum)] text-[var(--color-cloud)]">
      {/* Subtle still vacuum starfield (zero twinkling above 100 km) */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
        viewBox="0 0 100 100"
        preserveAspectRatio="xMidYMid slice"
      >
        {STILL_STARS.map((st, idx) => (
          <circle
            key={idx}
            cx={st.cx}
            cy={st.cy}
            r={st.r * 0.14}
            fill="#F7F5F0"
            fillOpacity={st.o}
          />
        ))}
      </svg>

      {/* Top meridian strip */}
      <header className="relative z-10 border-b border-[var(--color-cloud)]/12">
        <div className="atlas-wrap flex flex-wrap items-center justify-between gap-3 py-4">
          <Link
            href="/"
            className="atlas-mono tracking-[0.28em] text-[var(--color-cloud)] transition-opacity hover:opacity-75"
          >
            {site.issue} · {site.name.toUpperCase()}
          </Link>
          <span className="atlas-mono text-[var(--color-brass)]">
            HTTP 404 · BEYOND SOUNDING CHART
          </span>
        </div>
      </header>

      {/* Center plate */}
      <div className="atlas-wrap relative z-10 py-16 md:py-24">
        <div className="atlas-grid items-center gap-y-12">
          <div className="col-span-12 lg:col-span-7">
            <p className="atlas-mono text-[var(--color-brass)]">
              ALTITUDE &gt; 100,000 M · PRESSURE 0.00 HPA · SIGNAL LOST
            </p>
            <h1
              className="atlas-display mt-4 text-[clamp(2.6rem,5.8vw,5.25rem)] leading-[0.95] text-[var(--color-cloud)]"
              style={{ "--atlas-wght": 260 } as React.CSSProperties}
            >
              Beyond the hundred-kilometre envelope.
            </h1>
            <p className="atlas-lede mt-6 text-[var(--color-cloud-soft)]">
              This coordinate lies off the sounding chart — above the Kármán line where air can no
              longer lift a wing, carry a balloon, or conduct a sound. Drop back to sea level to
              resume the ascent.
            </p>

            <dl className="mt-8 grid gap-5 border-y border-[var(--color-cloud)]/14 py-5 sm:grid-cols-3">
              <div className="border-l border-[var(--color-brass)]/60 pl-3.5">
                <dt className="atlas-mono text-[var(--color-cloud-soft)]">Status</dt>
                <dd className="mt-1 font-mono text-sm tabular-nums text-[var(--color-cloud)]">
                  404 · Uncharted
                </dd>
              </div>
              <div className="border-l border-[var(--color-brass)]/60 pl-3.5">
                <dt className="atlas-mono text-[var(--color-cloud-soft)]">Charted Envelope</dt>
                <dd className="mt-1 font-mono text-sm tabular-nums text-[var(--color-cloud)]">
                  0 m → +100.0 km
                </dd>
              </div>
              <div className="border-l border-[var(--color-brass)]/60 pl-3.5">
                <dt className="atlas-mono text-[var(--color-cloud-soft)]">Scintillation</dt>
                <dd className="mt-1 font-mono text-sm tabular-nums text-[var(--color-cloud)]">
                  0.00 (Vacuum)
                </dd>
              </div>
            </dl>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                href="/"
                className="atlas-mono inline-flex min-h-11 items-center border border-[var(--color-brass)] bg-[var(--color-brass)] px-5 py-2.5 text-[var(--color-vacuum)] transition-colors hover:bg-transparent hover:text-[var(--color-cloud)]"
              >
                Return to launch field (0 m) ↓
              </Link>
              <Link
                href="/#thermosphere"
                className="atlas-mono inline-flex min-h-11 items-center border border-[var(--color-cloud)]/26 px-4 py-2.5 text-[var(--color-cloud)] transition-colors hover:border-[var(--color-brass)] hover:text-[var(--color-brass)]"
              >
                Inspect Kármán Line (100 km)
              </Link>
            </div>
          </div>

          <div className="col-span-12 lg:col-span-4 lg:col-start-9">
            <div className="border border-[var(--color-cloud)]/16 bg-[#0B1222] p-6 sm:p-8">
              <div className="flex items-baseline justify-between border-b border-[var(--color-cloud)]/12 pb-3">
                <span className="atlas-mono text-[var(--color-brass)]">RADIOSONDE BEACON</span>
                <span className="atlas-mono text-[var(--color-cloud-soft)]">RECOVERY STANDBY</span>
              </div>
              <div className="flex flex-col items-center py-8">
                <Image
                  src="/assets/companion/radiosonde-chute.png"
                  alt="Meteorological radiosonde suspended beneath its terracotta recovery parachute"
                  width={520}
                  height={420}
                  unoptimized
                  className="h-36 w-auto object-contain sm:h-44"
                />
                <p className="atlas-italic mt-6 text-center text-base text-[var(--color-cloud-soft)]">
                  “Every sonde launched into the sky eventually returns to grass, roof, or sea.”
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom curved Earth limb */}
      <div className="atlas-wrap relative z-10 pb-10">
        <HorizonArc
          curvature={1}
          stroke="var(--color-brass)"
          opacity={0.55}
          ticks
          arcId="not-found-earth-arc"
          inscription="EARTH MEAN RADIUS 6,371 KM · RETURN BELOW 100 KM"
          animateDraw={false}
        />
      </div>
    </main>
  );
}

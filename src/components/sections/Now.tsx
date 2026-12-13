import { BirdFlock } from "@/components/canvas/BirdFlock";
import { CelestialAlmanac } from "@/components/sections/now/CelestialAlmanac";
import { ForegroundAtmosphere } from "@/components/sections/now/ForegroundAtmosphere";
import { SolarDome } from "@/components/sections/now/SolarDome";
import { zones } from "@/content/copy";

/**
 * 01 · Sekarang (0 m) — Full-bleed 100svh 7-Layer Interleaved Hybrid 2.5D Illustrated Cloudscape:
 * - z-0: WebGL SkyStage 7 interleaved depth planes + upper canopy (10 km Cirrus wisps, 22° ice halo,
 *   11 km jet contrail, mountain-sky Milky Way with Great Rift dust lanes & click-triggered meteors)
 * - z-[4]: Interactive CelestialAlmanac (real Crux, Cassiopeia, Lyra, Orion constellations illuminated by cursor)
 * - z-[6]: Distant gliding BirdFlock
 * - z-10: Razor-sharp monumental "Langit" typography suspended over shadowed cloud valleys
 * - z-[15]: Subtle sunlit airborne dust motes & near-depth birds (zero haze over typography)
 * - z-20: Top intro, 1.4s cinematic Dawn/Noon/Dusk/Night morph controls, SolarDome handle,
 *   scroll-parting throwable SkyStickers, and full-bleed WCAG AAA bottom telemetry (cotton-rag
 *   transition sits cleanly below the fold at the top of 02 · Cahaya).
 */
export function Now() {
  const z = zones[0];

  return (
    <section
      id={z.id}
      className="zone sky-band-now relative flex min-h-[100svh] flex-col justify-between overflow-x-clip pt-20 pb-8 md:pt-24 md:pb-10"
      suppressHydrationWarning
      data-axis-from={z.axisFrom}
      data-axis-to={z.axisTo}
      data-axis-scale={z.axisScale}
      data-zone={z.idName}
      data-zone-en={z.en}
      data-surface={z.surface}
      data-atmosphere={z.atmosphere}
    >
      <CelestialAlmanac />
      <BirdFlock tone="auto" count={10} className="z-[6]" />
      <ForegroundAtmosphere />
      <SolarDome />
    </section>
  );
}

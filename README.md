# Nº 02 · Langit — A Living Almanac of the Sky

> **Scroll downward to ascend — `0 m → +100 km`.** An interactive vertical expedition from the meteorological launch field to the Kármán line, powered by live surface weather, real ICAO Standard Atmosphere physics, a 7-layer interleaved WebGL 2.5D cloudscape, and an adaptive celestial canopy.
>
> Volume two of the **Living Almanacs · Planet Cross-Section** trilogy (`Nº 01 Pasang` · **`Nº 02 Langit`** · `Nº 03 Bara`).

![Nº 02 · Langit — 01 Sekarang 7-Layer Illustrated Cloudscape, 22° Lunar Halo, Milky Way & Interactive Orion](./docs/screenshots/01-hero-7layer-night.jpg)

---

## Table of Contents

- [Overview](#overview)
- [Visual Showcase](#visual-showcase)
- [Nine Atmospheric Zones & Four Scientific Plates](#nine-atmospheric-zones--four-scientific-plates)
- [Role & Craft Scope](#role--craft-scope)
- [Tech Stack](#tech-stack)
- [Architecture & Directory Structure](#architecture--directory-structure)
- [Performance & Engineering Rules](#performance--engineering-rules)
- [Running Locally](#running-locally)
- [QA & Shareable URL Parameters](#qa--shareable-url-parameters)
- [Scientific Sources](#scientific-sources)
- [License](#license)

---

## Overview

**Langit** pairs atmospheric physics with restrained meteorological editorial craft. Scrolling downward ergonomically lifts the visitor upward across nine continuous zones — beginning beneath a real-time local sky driven by live Open-Meteo telemetry and solar geometry, passing through Rayleigh optical scattering, a personalized weather balloon launch, ten WMO cloud genera beneath the tropopause glass lid, the inverted stratospheric ozone thermometer, meteor ram-pressure ablation in the mesosphere, and geomagnetic auroral curtains above Earth's curved limb and `90 km` green airglow shell.

---

## Visual Showcase

### Atlas Elevation Map & `04 · Lepas` Liftoff

| 3-Layer Planetary Curtain Atlas (`0 m → 100 km`) | Boundary-Layer Liftoff (`04 · Lepas · 0 → 2 km`) |
|---|---|
| ![Atlas Elevation Map](./docs/screenshots/07-atlas-elevation-menu.png) | ![04 Lepas Liftoff](./docs/screenshots/08-lepas-liftoff.png) |

---

### Upper Atmosphere Interactive Scientific Plates

| `07 · Mesosfer` — Fig. 3 Meteor Shield & `380–700 nm` Spectrometer | `08 · Termosfer` — Fig. 4 Kármán Plate, Zero Scintillation & `Kp 9` Aurora |
|---|---|
| ![07 Mesosfer Meteor Lab](./docs/screenshots/02-mesosphere-meteor-lab.png) | ![08 Termosfer Karman and Aurora](./docs/screenshots/03-thermosphere-karman-aurora.png) |

<details>
<summary>Open Graph Social Card & Archival 404 Plate (<code>/beyond-karman</code>)</summary>

| Dynamic Open Graph Card (`1200×630`) | Archival 404 Plate (Above `100 km` Envelope) |
|---|---|
| ![Open Graph Social Card](./docs/screenshots/06-opengraph-card.png) | ![Archival 404 Plate](./docs/screenshots/05-not-found-404.png) |

</details>

---

## Nine Atmospheric Zones & Four Scientific Plates

### `01 · Sekarang` / Now (`0 m`)
- **7-Layer Interleaved Hybrid 2.5D Illustrated Cloudscape (WebGL / OGL):** Seven halo-free WebP plates (`clouds-far-horizon`, 3-slot addressable `clouds-upper` atlas spawning five independent rightward-drifting clouds across four interleaved Z-depths, `cloudscape-mid` + 2-tap `cloudscape-depth` displacement, `clouds-mid-front`, `clouds-near`, and soft-DOF `clouds-extreme-near`), protected by `+14%–16%` downward overscan bleed so extreme cursor movement never exposes a texture edge.
- **Adaptive Upper Sky Canopy:**
  - *Dawn / Noon / Dusk:* 10 km anisotropic *Cirrus* ice-crystal wisps deflected by cursor wind eddies (`uGusts[8]`), optical `22°` solar ice halo with faint parhelia, and a slow 11 km jet contrail widening and diffusing in the upper wind.
  - *Night / Twilight:* Natural diagonal **Milky Way** band with carved Great Rift dark dust lanes, `22°` silvery lunar ice halo around a 3D spherically shaded crescent Moon, click-triggered shooting stars naturally occluded behind clouds, and four real constellations (**Crux**, **Cassiopeia**, **Lyra**, **Orion**) whose astrolabe hairlines and designations softly illuminate inside the cursor radius.
- **Interactive Solar Dome & Collectibles:** Drag the sun across the dome (`← → ↑ ↓`, `Home`) or trigger `1.4s` Dawn / Noon / Dusk / Night morphs; fling throwable GSAP inertia collectibles (`AlmanacSeal`, `SkyOrbSticker`, `WeatherTicket`).
- **Reversible Cloud-Parting Scroll Dive:** Scrolling down parts foreground cloud wings symmetrically left and right while zooming gently forward into cotton-rag mist (`#F2EFE9`); scrolling back up smoothly sweeps the cloud curtains back around `Langit`.

### `02 · Cahaya` / Scattering (`0 m`)
- Interactive **Kasten–Young relative air-mass prism** (`AM ≈ 1× → 38×`) explaining $\lambda^{-4}$ Rayleigh scattering and USNO civil, nautical, and astronomical twilight phases, paired with scroll-scrubbed editorial typography.

### `03 · Padang` / Launch Field (`0 m`)
- Live **Open-Meteo** surface weather telemetry across six curated global stations (Jakarta, Tokyo, Reykjavik, La Paz, Atacama, London) with click-only geolocation and deterministic ICAO ISA fallback.
- Wind-responsive field windsock, live barometer dial, and **Radiosonde Tag Signing** — your signed weather balloon rises alongside you throughout the entire `0 → 100 km` ascent.

### `04 · Lepas` / Release (`0 → 2 km`)
- Hardware-composited native CSS `position: sticky` liftoff (`T−00:03 → T+00:00`) with zero pin jump, pixel-0 character wind scatter, WebGL 3D perspective cloud zoom, downward wind filaments, and smooth light-to-sky surface handover.

### `05 · Troposfer` / Troposphere (`2–12 km`) — *Fig. 1*
- **Cloud Atlas & Tropopause Lid:** Real-time volumetric Beer–Lambert 3D *Cumulus* → *Cumulonimbus incus* anvil colliding with the `−56.5 °C` tropopause glass ceiling (`11 km`) beside Mount Everest (`8,849 m`), plus an interactive ledger of all ten WMO cloud genera.

### `06 · Stratosfer` / Stratosphere (`12–50 km`) — *Fig. 2*
- **Inverted Thermometer & Ozone Shield:** Draggable `0–51 km` ISA temperature probe, Clausius–Clapeyron boiling curve (`37 °C` at the `19 km` Armstrong Limit), live UV-A / UV-B / UV-C absorption visualizer, altitude landmarks, and the **Balloon Burst** moment at each visitor's deterministic hash altitude (`29.4–34.8 km`).

### `07 · Mesosfer` / Mesosphere (`50–85 km`) — *Fig. 3*
- **Meteor Shield ("Ignorosphere"):** Drag-to-throw or keyboard-launched meteoroid entry chamber (`11–72 km/s`) comparing Stony Chondrite, Iron–Nickel, and Cometary Ice ablation via adiabatic bow-shock heating, live `380–700 nm` optical emission spectrometer, `82 km` Noctilucent polar ice clouds, and triggerable `50–90 km` Red Sprites.

### `08 · Termosfer` / Thermosphere (`85–100 km`) — *Fig. 4 & Fig. 4i*
- **Measured Kármán Plate & Aurora Spectrum:** Proportional `0 → 100 km` landmark scale, dual-aperture **Zero Atmospheric Scintillation** comparator (`0 km` turbulent vs. `100 km` vacuum), `Kp 1 → Kp 9` solar storm index synced live into cursor-deflected WebGL auroral curtains (`uKp`), atomic emission scanner (`557.7` / `630.0` / `427.8 nm`), and Earth's curved Rayleigh limb + detached `90 km` green airglow arc.

### `09 · Kembali` / Return (`100 km → 0 m`)
- Parachute recovery postcard (`RadiosondeSouvenir`) with client-side **`1200×720` archival PNG export**, shareable **`?balloon=&station=` flight links**, next local sunrise/sunset countdown, smooth Lenis return to ground (`0 m`), and the Planet Cross-Section trilogy index.

### Global Meteorological Chrome & 3-Regime Audio
- **Center-Weighted `SkyHeader`:** Active station, live Mission Clock (`T+HH:MM:SS` → `VACUUM · <0.01 hPa` above burst), anemometer / VLF audio toggle, and **Atlas** trigger.
- **3-Layer Planetary Curtain `AtlasMenu`:** Slow cinematic opening (`~1.65s`) sweeping three curved planetary veils (midnight indigo → silver mist → cotton rag with an antique-brass curved rim), depth pull-back on the live world behind, engraved left-to-right row rules, self-drawing `HorizonArc`, and an interactive `0 m → 100 km` vertical ISA preview column.
- **Draggable `Altimeter` Scrollbar, `Reticle` Cursor & `AltitudeWhisper`:** Real-time altitude/pressure telemetry with vacuum-frozen reticle above `50 km`.
- **Synthetic Web Audio (Default OFF):** Bandpass pink-noise wind (`0–12 km`), ISA air-density attenuation + muffled burst snap (`12–50 km`), and truthful transition to **VLF Magnetospheric Radio** dawn-chorus + VHF meteor-scatter pings in near-vacuum (`50–100 km`).

---

## Role & Craft Scope

- **Role:** Creative Technologist, Front-End & Graphics Engineer, Art Direction & Motion Design
- **Scope:** End-to-end concept, meteorological data modeling (ICAO ISA, Kasten–Young optics, WMO cloud genera, solar/lunar ephemeris), custom OGL/GLSL atmospheric shaders, 7-layer illustrated asset pipeline (`sharp` chroma-matte & depth-map generation), GSAP + Lenis single-ticker choreography, interactive 2D scientific canvases, procedural Web Audio synthesis, accessibility (`prefers-reduced-motion`, keyboard navigation, WCAG AA+), and Next.js 16 production optimization.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | [Next.js 16.4.3](https://nextjs.org/) (App Router, Turbopack, `cacheComponents`, `partialPrefetching`) |
| UI & Language | [React 19](https://react.dev/) + TypeScript 5 |
| Motion & Scroll | [GSAP 3.15](https://gsap.com/) (`ScrollTrigger`, `Draggable`, `InertiaPlugin`, `SplitText`) + [Lenis 1.3](https://lenis.darkroom.engineering/) |
| WebGL Graphics | [OGL 1.0](https://github.com/oframe/ogl) — single WebGL context, custom GLSL ES 1.00 shaders |
| Styling | [Tailwind CSS v4](https://tailwindcss.com/) + custom atmospheric CSS tokens |
| Asset Pipeline | [Sharp](https://sharp.pixelplumbing.com/) — halo-free alpha-choker & 2.5D depth-map WebP generation |
| Live Data | [Open-Meteo Forecast API](https://open-meteo.com/) (keyless, timeout + `localStorage` cache + ISA fallback) |
| Audio | Native Web Audio API (procedural pink-noise wind, VLF chorus & VHF meteor pings) |

---

## Architecture & Directory Structure

```text
Langit/
├── docs/screenshots/            Production captures for README showcase
├── public/assets/
│   ├── hero/                    7 WebP layers for Hybrid 2.5D Hero Cloudscape (~312 KB total)
│   ├── clouds/                  Archival gouache cirrus specimen
│   ├── companion/               Weather balloon & recovery parachute plates
│   ├── instruments/             Field barometer dial & windsock plates
│   ├── landmarks/               Everest peak, cruising airliner & strato-capsule plates
│   └── specimens/               Stony chondrite & iron-nickel meteoroid plates
└── src/
    ├── app/
    │   ├── layout.tsx           Fonts (Newsreader, Albert Sans, DM Mono), metadata, zero-FOUC bootScript
    │   ├── page.tsx             9-zone vertical composition with per-zone <Suspense> boundaries
    │   ├── globals.css          Palette tokens, typography scales, chrome & altimeter styles
    │   ├── not-found.tsx        Archival 404 plate above the 100 km Kármán envelope
    │   └── opengraph-image.tsx  Dynamic 1200×630 Open Graph card
    ├── components/
    │   ├── gl/                  SkyStage.tsx + skyShaders.ts (single OGL context, 7 textures)
    │   ├── canvas/              BirdFlock.tsx · AtmosphericDrift.tsx
    │   ├── chrome/              SkyHeader · AtlasMenu · Altimeter · AltitudeWhisper · Reticle · SkyPreloader · DebugHud
    │   ├── balloon/             BalloonCompanion · BalloonSign · RadiosondeSouvenir (PNG export)
    │   ├── stickers/            SkySticker · SkyStamps (AlmanacSeal, SkyOrbSticker, WeatherTicket)
    │   ├── providers/           Experience · MotionManager · SkyStickerManager · ZoneHydrated
    │   ├── ui/                  HorizonArc · CloudDivider · Magnetic · SeriesStrip · ZoneHeader
    │   └── sections/
    │       ├── Now.tsx          now/SolarDome · CelestialAlmanac · ForegroundAtmosphere
    │       ├── Scattering.tsx   scattering/ScatteringLab
    │       ├── Field.tsx        field/WeatherStation · WindVane
    │       ├── Release.tsx      release/ReleaseStage
    │       ├── Troposphere.tsx  troposphere/CloudAtlas
    │       ├── Stratosphere.tsx stratosphere/OzoneThermometer · AltitudeLandmarks · BurstMoment
    │       ├── Mesosphere.tsx   mesosphere/MeteorLab
    │       ├── Thermosphere.tsx thermosphere/KarmanPlate · AuroraSpectrum
    │       └── Return.tsx       return/NextHorizonTurn · BackToGroundButton
    ├── content/
    │   └── copy.ts              All editorial copy, zone metadata, WMO genera & primary citations
    └── lib/
        ├── ticker.ts            Single requestAnimationFrame hub via gsap.ticker
        ├── axis.ts              Continuous 0 m → 100 km altitude & atmospheric layer signal
        ├── isa.ts               ICAO Doc 7488/3 Standard Atmosphere solver (temp, pressure, density, sound speed)
        ├── solar.ts             Solar elevation, Kasten–Young air mass, twilight phases & lunar synodic phase
        ├── meteor.ts            Adiabatic bow-shock heating & optical spectral emission lines
        ├── sky-store.ts         Live reactive sky state with smooth 1.4s solar morph animations
        ├── weather-live.ts      Open-Meteo fetcher with station presets, cache & ISA fallback
        ├── balloon.ts           Deterministic burst altitude hash, mission clock & shareable URL params
        ├── audio.ts             3-regime procedural Web Audio engine (Air → Thinning → VLF Radio)
        ├── stage-state.ts       Zero-re-render mutable bridge for gusts, sun UV, Kp & click meteors
        ├── env.ts               Device performance tiering & reduced-motion / pointer capabilities
        ├── scroll.ts            Lenis smooth scroll bridge (autoRaf: false)
        ├── pointer.ts           Unified pointer coordinates
        ├── rect.ts              Cached element geometry
        ├── hydrated.ts          Selective hydration completion beacons
        ├── intro.ts             Preloader & hero readiness state
        ├── live-fetch.ts        Telemetry debug reporting
        └── math.ts              clamp, damp, lerp, smoothstep, seeded PRNG
```

---

## Performance & Engineering Rules

- **Single `requestAnimationFrame` (`1 rAF`):** Lenis (`autoRaf: false`), WebGL `SkyStage`, `CelestialAlmanac`, `ForegroundAtmosphere`, `BirdFlock`, `Altimeter`, and `SkyHeader` all tick exclusively through [`src/lib/ticker.ts`](src/lib/ticker.ts) (`gsap.ticker`) and pause automatically when off-screen (`tickWhileVisible`).
- **Zero React Re-Renders per Frame:** Scroll position, altitude telemetry, cursor coordinates, wind gusts, and constellation hover states flow through mutable refs and `stage-state.ts`, never `useState` inside animation loops.
- **Single WebGL Context (`1 GL`) & WebGL1 Texture Budget:** [`SkyStage.tsx`](src/components/gl/SkyStage.tsx) uses `7` `sampler2D` textures (`<= 8` WebGL1 minimum guarantee), asynchronous `KHR_parallel_shader_compile`, adaptive DPR scaling (`0.52×–1.5×`), zero GPU draws while opaque cotton-rag zones (`02 · Cahaya`, `03 · Padang`, `09 · Kembali`) cover the viewport, and clean CSS fallback if WebGL is unavailable.
- **Selective Hydration:** Zones `02–09` mount inside independent `<Suspense>` boundaries paired with `<ZoneHydrated />` beacons so GSAP `ScrollTrigger` and `axis.ts` stay synchronized with zero hydration mismatches.
- **Accessibility & Reduced Motion:** Full keyboard controls across the Solar Dome, Atlas menu (focus trap + `Esc`), probes, and meteor chamber; `?motion=reduce` or `prefers-reduced-motion: reduce` switches cleanly to native scroll and static/low-motion canvases without breaking interactivity.

---

## Running Locally

**Requirements:** Node.js `20+` and npm.

```bash
# Install dependencies
npm install

# Start development server (http://localhost:3000)
npm run dev
```

### Production Verification

```bash
npx tsc --noEmit
npm run lint
npm run build
npm run start
```

---

## QA & Shareable URL Parameters

Append query parameters to test deterministic lighting, tiers, offline mode, or share a radiosonde flight:

| Parameter | Example | Behaviour |
|---|---|---|
| `?t=` | `?t=2026-12-13T17:45` | Locks solar clock deterministically for Dawn / Noon / Dusk / Night QA and skips live weather fetches. |
| `?q=` | `?q=low` / `mid` / `high` | Forces device performance tier and WebGL DPR budget. |
| `?motion=` | `?motion=reduce` | Simulates `prefers-reduced-motion`: native scroll, static reduced-motion canvases, full interactivity kept. |
| `?offline=1` | `?offline=1` | Skips Open-Meteo API calls and uses deterministic ICAO ISA surface weather. |
| `?debug=1` | `?debug=1` | Displays thin live telemetry HUD (FPS, altitude, layer, zone, Lenis lerp, tier, WebGL DPR, data source). |
| `?balloon=` & `?station=` | `?balloon=Aurora&station=reykjavik` | Pre-loads a shared radiosonde flight tag and editorial launch station (`jakarta`, `tokyo`, `reykjavik`, `lapaz`, `atacama`, `london`). |

---

## Scientific Sources

All quantitative figures are grounded in primary meteorological and space-physics references cited in [`src/content/copy.ts`](src/content/copy.ts):

- **Standard Atmosphere:** ICAO Doc 7488/3 (ISA `0–100 km`)
- **Atmospheric Optics & Twilight:** Kasten & Young (1989) relative air-mass formula; USNO / NOAA twilight definitions
- **Clouds & Surface Weather:** WMO International Cloud Atlas (10 genera); Open-Meteo Forecast API
- **Ozone, Landmarks & Upper Atmosphere:** WMO/UNEP Ozone Assessment; NASA Earth Observatory & AIM (Noctilucent clouds, `19 km` Armstrong Limit); NOAA National Weather Service & SWPC (radiosonde burst envelopes, aurora `Kp` index & `557.7 / 630.0 / 427.8 nm` emission lines); American Meteor Society; FAI altitude records

---

## License

MIT

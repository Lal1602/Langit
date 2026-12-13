/**
 * All words on Nº 02 · Langit. English editorial copy, Indonesian zone names.
 *
 * Primary scientific references verified for every quantitative figure:
 * - Standard atmosphere (ISA): ICAO Doc 7488/3 (1993) — sea level 15.0 °C,
 *   1013.25 hPa, 1.225 kg/m³, sound speed 340.3 m/s; tropospheric lapse rate
 *   −6.5 °C/km to 11 km (−56.5 °C, 226.3 hPa); isothermal tropopause 11–20 km;
 *   stratospheric warming 20–47 km (−56.5 °C → −2.5 °C); stratopause 47–51 km;
 *   mesospheric cooling 51–85 km to −86.3 °C (down to ~−100 °C at summer polar
 *   mesopause, NASA); density at 100 km < 10⁻⁶ of sea level (~5.6×10⁻⁷ kg/m³).
 * - Atmospheric optics: Kasten & Young (1989) relative optical air mass
 *   (AM ≈ 1 at zenith, ≈ 38 at geometric horizon); Rayleigh scattering ∝ λ⁻⁴;
 *   twilight definitions (USNO / NOAA): civil 0° to −6°, nautical −6° to −12°,
 *   astronomical −12° to −18°.
 * - Cloud taxonomy & tropospheric mass: WMO International Cloud Atlas (10 genera)
 *   and NOAA National Weather Service (~80% of atmospheric mass in troposphere).
 * - Ozone layer & UV filtration: WMO / UNEP Ozone Assessment (~90% of ozone
 *   resides in the stratosphere, concentrated at 20–35 km; absorbs all UV-C and
 *   most UV-B).
 * - Landmarks: Mount Everest 8,849 m (2020 Nepal–China survey: 8,848.86 m);
 *   cruising airliner & tropopause ~11,000 m; Armstrong Limit ~19,000 m
 *   (62.5 hPa / 0.0618 atm, water boils at 37 °C, NASA); SR-71 Blackbird
 *   25,929 m (FAI sustained altitude record, 28 July 1976); WMO/NOAA weather
 *   balloon burst range ~29–35 km (ascent ~5 m/s, ~4–5× diameter expansion);
 *   Felix Baumgartner 38,969 m (Red Bull Stratos, 14 Oct 2012); Noctilucent
 *   clouds ~82,000 m (NASA AIM); Kármán Line 100,000 m (FAI convention; Earth
 *   mean radius 6,371 km → 100 km is 1.57% of radius).
 * - Mesosphere & meteors: NASA / American Meteor Society — entry velocity
 *   11–72 km/s; luminous heating driven primarily by ram-pressure compression
 *   of air ahead of the meteoroid; emission lines Na 589 nm, Mg 518 nm,
 *   Fe ~527–540 nm; Red Sprites ~50–90 km above mesoscale storm complexes.
 * - Aurora & scintillation: NOAA SWPC / NASA — atomic oxygen green 557.7 nm
 *   (100–200 km), atomic oxygen red 630.0 nm (> 200 km), ionized nitrogen N₂⁺
 *   violet-blue 427.8 nm (< 100 km); Kp index 1–9; zero atmospheric twinkling
 *   above the dense air column.
 */

import type { AtmosphereKind, AxisScale, SurfaceKind } from "@/lib/axis";

export const site = {
  name: "Langit",
  issue: "Nº 02",
  series: "Living Almanacs · Planet Cross-Section",
  title: "Langit — a living almanac of the sky",
  description:
    "An ascent from the launch field to the Kármán line at 100 km. Rayleigh light, live surface weather, ten cloud genera, the ozone shield, meteors, and aurora.",
  author: "Bilal",
  email: "bilalsanayumajid@gmail.com",
  github: "https://github.com/Lal1602",
} as const;

export interface ZoneMeta {
  readonly number: string;
  readonly id: string;
  readonly idName: string;
  readonly en: string;
  readonly axisFrom: number;
  readonly axisTo: number;
  readonly axisScale: AxisScale;
  readonly rangeLabel: string;
  readonly surface: SurfaceKind;
  readonly atmosphere: AtmosphereKind;
  readonly displayWeight: number;
  readonly figure?: string;
}

export const zones: readonly ZoneMeta[] = [
  {
    number: "01",
    id: "now",
    idName: "Sekarang",
    en: "Now",
    axisFrom: 0,
    axisTo: 0,
    axisScale: "linear",
    rangeLabel: "0 m",
    surface: "sky",
    atmosphere: "sky",
    displayWeight: 420,
  },
  {
    number: "02",
    id: "scattering",
    idName: "Cahaya",
    en: "Scattering",
    axisFrom: 0,
    axisTo: 0,
    axisScale: "linear",
    rangeLabel: "0 m",
    surface: "light",
    atmosphere: "rag",
    displayWeight: 400,
  },
  {
    number: "03",
    id: "field",
    idName: "Padang",
    en: "Launch Field",
    axisFrom: 0,
    axisTo: 0,
    axisScale: "linear",
    rangeLabel: "0 m",
    surface: "light",
    atmosphere: "rag",
    displayWeight: 390,
  },
  {
    number: "04",
    id: "release",
    idName: "Lepas",
    en: "Release",
    axisFrom: 0,
    axisTo: 2000,
    axisScale: "linear",
    rangeLabel: "0 → 2 km",
    surface: "sky",
    atmosphere: "release",
    displayWeight: 375,
  },
  {
    number: "05",
    id: "troposphere",
    idName: "Troposfer",
    en: "Troposphere",
    axisFrom: 2000,
    axisTo: 12000,
    axisScale: "linear",
    rangeLabel: "2–12 km",
    surface: "sky",
    atmosphere: "troposphere",
    displayWeight: 350,
    figure: "Fig. 1",
  },
  {
    number: "06",
    id: "stratosphere",
    idName: "Stratosfer",
    en: "Stratosphere",
    axisFrom: 12000,
    axisTo: 50000,
    axisScale: "linear",
    rangeLabel: "12–50 km",
    surface: "dark",
    atmosphere: "stratosphere",
    displayWeight: 320,
    figure: "Fig. 2",
  },
  {
    number: "07",
    id: "mesosphere",
    idName: "Mesosfer",
    en: "Mesosphere",
    axisFrom: 50000,
    axisTo: 85000,
    axisScale: "linear",
    rangeLabel: "50–85 km",
    surface: "dark",
    atmosphere: "mesosphere",
    displayWeight: 290,
    figure: "Fig. 3",
  },
  {
    number: "08",
    id: "thermosphere",
    idName: "Termosfer",
    en: "Thermosphere",
    axisFrom: 85000,
    axisTo: 100000,
    axisScale: "linear",
    rangeLabel: "85–100 km",
    surface: "dark",
    atmosphere: "thermosphere",
    displayWeight: 260,
    figure: "Fig. 4",
  },
  {
    number: "09",
    id: "return",
    idName: "Kembali",
    en: "Return",
    axisFrom: 100000,
    axisTo: 0,
    axisScale: "linear",
    rangeLabel: "↓",
    surface: "light",
    atmosphere: "return",
    displayWeight: 380,
  },
] as const;

export const now = {
  eyebrow: "A living almanac of the sky",
  issue: "Nº 02",
  lede: "A hundred kilometres of air separates a meadow from outer space. Every hour the sun redraws its colour, the barometer shifts by a few hectopascals, and twice a day around the world meteorologists let a balloon go to measure what is overhead.",
  arcCaption: "Solar elevation dome · 0° horizon to 90° zenith",
  /** Interactive hint activated in M2 once solar drag is live. */
  dragHint: "Drag the sun across the dome",
  keyboardHint: "Arrow keys move the sun · Home returns to now",
  scrollCue: "Scroll downward to ascend",
  isaFallbackLabel: "Model · ISA Standard",
  isaMetrics: [
    { label: "Elevation", value: "0 m", note: "Mean sea level" },
    { label: "Pressure", value: "1013.25 hPa", note: "1.000 atm · ISA" },
    { label: "Temperature", value: "15.0 °C", note: "288.15 K" },
    { label: "Wind 10 m", value: "12 km/h ESE", note: "30% cloud cover" },
  ],
} as const;

export const scattering = {
  kicker: "Why the sky has a colour",
  title: ["Sunlight arrives white.", "Air sorts it by", "wavelength."],
  body: [
    "Nitrogen and oxygen molecules are far smaller than the wavelengths of visible light. When sunlight hits them, short blue wavelengths (~450 nm) scatter roughly five times more strongly than long red ones (~680 nm) — Lord Rayleigh's fourth-power law. Looking away from the sun at midday, you are looking at blue light bounced sideways from every direction.",
    "As the sun sinks toward the horizon, its beam must cut through a much longer slant of atmosphere — from one air mass straight overhead to nearly thirty-eight at 0°. By the time that light reaches your eyes, most of the blue has already scattered away miles upwind, leaving copper, amber, and rose.",
  ],
  /** Interactive hint activated in M2 once elevation slider/drag is wired. */
  hint: "Drag solar elevation from zenith (90°) to horizon (0°)",
  equationLabel: "Rayleigh scattering · I ∝ λ⁻⁴",
  airMassTable: [
    {
      elevation: "90°",
      label: "Zenith",
      airMass: "1.0×",
      pathKm: "~10 km equiv.",
      hue: "#4E7FB3",
      note: "Shortest atmospheric path; short blue waves scatter evenly across the dome.",
    },
    {
      elevation: "30°",
      label: "Mid-morning",
      airMass: "2.0×",
      pathKm: "~20 km equiv.",
      hue: "#7899BA",
      note: "Twice the air column; horizon begins to pale with Mie haze scattering.",
    },
    {
      elevation: "10°",
      label: "Golden hour",
      airMass: "5.6×",
      pathKm: "~56 km equiv.",
      hue: "#C59C79",
      note: "Blue light depletes rapidly along the slant path; warm tones take the foreground.",
    },
    {
      elevation: "0°",
      label: "Geometric horizon",
      airMass: "38×",
      pathKm: "~380 km equiv.",
      hue: "#D98A64",
      note: "Kasten–Young grazing path; deep copper and crimson survive to the observer.",
    },
  ],
  twilights: [
    {
      phase: "Civil twilight",
      angle: "0° to −6°",
      note: "Horizon remains sharp; bright planets appear while enough skylight remains to read outdoors.",
    },
    {
      phase: "Nautical twilight",
      angle: "−6° to −12°",
      note: "The sea horizon fades into cobalt; sailors once took star sights against this last faint line.",
    },
    {
      phase: "Astronomical twilight",
      angle: "−12° to −18°",
      note: "Upper-air scatter dies out completely; below −18° the zenith belongs to true night.",
    },
  ],
} as const;

export const field = {
  kicker: "Surface meteorological station",
  title: ["Before anything climbs,", "we read the ground."],
  body: "At 00:00 and 12:00 UTC every day, nearly nine hundred weather stations around the globe release hydrogen or helium balloons carrying miniature radiosondes. Each sounding begins with four honest measurements taken at grass level.",
  stationTitle: "Surface reference ledger",
  stationDisclaimer:
    "Live surface readings come from Open-Meteo (no GPS requested; inferred from your timezone or chosen city). When offline or locked for QA, the page falls back cleanly to the ICAO International Standard Atmosphere.",
  useLocationLabel: "Use my location",
  cities: [
    { id: "jakarta", name: "Jakarta", region: "Indonesia", coords: "6.21° S · 106.85° E", elevM: 8 },
    { id: "tokyo", name: "Tokyo", region: "Japan", coords: "35.68° N · 139.69° E", elevM: 40 },
    { id: "reykjavik", name: "Reykjavik", region: "Iceland", coords: "64.15° N · 21.94° W", elevM: 14 },
    { id: "lapaz", name: "La Paz", region: "Bolivia", coords: "16.50° S · 68.15° W", elevM: 3640 },
    { id: "atacama", name: "Atacama", region: "Chile", coords: "22.91° S · 68.20° W", elevM: 2408 },
    { id: "london", name: "London", region: "United Kingdom", coords: "51.51° N · 0.13° W", elevM: 11 },
  ],
} as const;

export const balloon = {
  kicker: "Carry a sounding upward",
  title: ["Sign a radiosonde", "before release."],
  body: "A weather balloon leaves the meadow about two metres wide. As outside pressure drops toward a thousandth of sea level, Boyle's law swells the latex to four or five times its starting diameter until it snaps in silence between 29 and 35 kilometres up, and a small parachute brings the instrument tag home.",
  label: "Write your name on the radiosonde tag",
  placeholder: "Your name",
  sign: "Attach tag",
  signed: "Tagged. It climbs with you.",
  unsigned: "Langit",
  specs: [
    { k: "Ascent rate", v: "~5 m/s (WMO standard)" },
    { k: "Expansion", v: "1.0× → ~4.5× diameter" },
    { k: "Burst window", v: "29.4 – 34.8 km" },
    { k: "Return", v: "Orange-cream recovery chute" },
  ],
  souvenirKicker: "If found, please return to meteorological station",
  souvenirTitle: "Your radiosonde came down safely.",
  souvenirNote:
    "Burst altitude is computed deterministically from your tag name within the real WMO/NOAA radiosonde burst band (29.4–34.8 km). Expansion follows Boyle's law against the ICAO ISA pressure curve.",
} as const;

export const release = {
  countdown: ["T−00:03", "T−00:02", "T−00:01", "T+00:00"],
  moment: "Let go of the line.",
  call: "Lepas",
  callEn: "— into thin air.",
  body: "For the first two thousand metres, air still remembers the ground: warm thermals rising off roofs and fields, gusting friction from trees, dust suspended in the planetary boundary layer. Above 2 km, the free atmosphere opens.",
  telemetry: "Boundary layer cleared · 2,000 m · 795 hPa · 2.0 °C",
} as const;

export interface CloudGenus {
  readonly code: string;
  readonly name: string;
  readonly latin: string;
  readonly band: "High" | "Middle" | "Low" | "Vertical";
  readonly baseKm: string;
  readonly note: string;
}

export const troposphere = {
  range: "2 – 12 km",
  title: ["Eighty percent of the air", "and nearly all the weather", "live in this thin band."],
  body: "Warmed from below by sunlight absorbed at Earth's surface, the troposphere overturns constantly. Temperature falls at roughly 6.5 °C for every kilometre you climb — until the air reaches −56.5 °C at the tropopause, where vertical convection hits an invisible glass lid.",
  facts: [
    { k: "Atmospheric mass", v: "~80% of the entire sky" },
    { k: "Lapse rate (ISA)", v: "−6.5 °C per km" },
    { k: "Tropopause lid", v: "~11 km · −56.5 °C · 226 hPa" },
  ],
  atlas: {
    kicker: "Fig. 1 — Atlas of ten cloud genera & the tropopause lid",
    title: ["Ten shapes of water,", "flattened at eleven kilometres."],
    body: "The World Meteorological Organization sorts every cloud on Earth into ten genera. Rising surface thermals build Cumulus towers upward through the middle sky until their moisture freezes and spreads sideways into a Cumulonimbus anvil against the stable tropopause.",
    /** Interactive hint activated in M5 once thermal slider is live. */
    hint: "Raise surface thermal heating to grow a Cumulus tower to the tropopause",
    genera: [
      {
        code: "Ci",
        name: "Cirrus",
        latin: "Cirrus",
        band: "High",
        baseKm: "6 – 13 km",
        note: "Delicate filaments of pure ice crystals brushed sideways by high-altitude jet streams.",
      },
      {
        code: "Cc",
        name: "Cirrocumulus",
        latin: "Cirrocumulus",
        band: "High",
        baseKm: "6 – 12 km",
        note: "Fine rippled grains of ice — a mackerel sky signalling upper-air turbulence.",
      },
      {
        code: "Cs",
        name: "Cirrostratus",
        latin: "Cirrostratus",
        band: "High",
        baseKm: "6 – 12 km",
        note: "A translucent ice veil thin enough to cast a 22° halo around the sun or moon.",
      },
      {
        code: "Ac",
        name: "Altocumulus",
        latin: "Altocumulus",
        band: "Middle",
        baseKm: "2 – 7 km",
        note: "Parallel rolls and patches of supercooled water droplets suspended in mid-troposphere.",
      },
      {
        code: "As",
        name: "Altostratus",
        latin: "Altostratus",
        band: "Middle",
        baseKm: "2 – 6 km",
        note: "Uniform slate-grey sheet through which the sun reads as frosted ground glass.",
      },
      {
        code: "Ns",
        name: "Nimbostratus",
        latin: "Nimbostratus",
        band: "Low",
        baseKm: "0.5 – 3 km",
        note: "Deep, featureless rain layer thickening downward until it hides the sun completely.",
      },
      {
        code: "Sc",
        name: "Stratocumulus",
        latin: "Stratocumulus",
        band: "Low",
        baseKm: "0.5 – 2 km",
        note: "Earth's most common cloud cover: low honeycombed rolls capping cool marine air.",
      },
      {
        code: "St",
        name: "Stratus",
        latin: "Stratus",
        band: "Low",
        baseKm: "0 – 0.6 km",
        note: "A quiet grey blanket hugging valleys and coasts — essentially fog lifted off the grass.",
      },
      {
        code: "Cu",
        name: "Cumulus",
        latin: "Cumulus",
        band: "Low",
        baseKm: "0.5 – 2 km",
        note: "Flat condensation bases marking the exact altitude where rising warm air cools to dew point.",
      },
      {
        code: "Cb",
        name: "Cumulonimbus",
        latin: "Cumulonimbus",
        band: "Vertical",
        baseKm: "0.5 – 12 km",
        note: "The sole storm tower spanning the entire troposphere, spreading its icy anvil flat against the tropopause.",
      },
    ] as readonly CloudGenus[],
  },
} as const;

export const stratosphere = {
  range: "12 – 50 km",
  title: ["Above the storms,", "the cold reverses", "and the sky turns black."],
  body: "Most people expect air to grow colder all the way to space. In the stratosphere the opposite happens: ozone molecules intercept ultraviolet photons from the sun and convert that energy into heat, lifting the temperature from −56.5 °C back up to −2.5 °C while the noon sky overhead deepens into indigo.",
  facts: [
    { k: "Temperature", v: "−56.5 °C → −2.5 °C (inverted)" },
    { k: "Pressure", v: "226 hPa → 0.8 hPa" },
    { k: "Ozone belt", v: "20 – 35 km (~90% of Earth's O₃)" },
  ],
  plate: {
    kicker: "Fig. 2 — The inverted thermometer & ozone shield",
    title: ["Ozone warms the sky", "so ultraviolet doesn't", "scorch the ground."],
    body: "Because warmer air sits above colder air, vertical mixing shuts down — giving the stratosphere its Latin name for quiet layers. Inside this calm belt, ozone screens out 100% of lethal UV-C and roughly 95% of UV-B.",
    /** Interactive hint activated in M6 once probe & UV switches are live. */
    hint: "Slide the altitude probe along the ISA curve and toggle UV-A, UV-B, and UV-C",
    isaProfile: [
      { km: 0, tempC: 15.0, hpa: "1013.3", label: "Sea level" },
      { km: 11, tempC: -56.5, hpa: "226.3", label: "Tropopause" },
      { km: 20, tempC: -56.5, hpa: "54.7", label: "Ozone base" },
      { km: 32, tempC: -44.5, hpa: "8.7", label: "Balloon burst" },
      { km: 47, tempC: -2.5, hpa: "1.1", label: "Stratopause" },
      { km: 51, tempC: -2.5, hpa: "0.7", label: "Stratopause top" },
    ],
    uvBands: [
      {
        band: "UV-A",
        nm: "315 – 400 nm",
        penetration: "Reaches ground (~95%)",
        note: "Longest ultraviolet wave; passes largely through ozone to Earth's surface.",
      },
      {
        band: "UV-B",
        nm: "280 – 315 nm",
        penetration: "Mostly absorbed (~95%)",
        note: "Strongly attenuated in the 20–35 km ozone belt; the small fraction remaining causes sunburn.",
      },
      {
        band: "UV-C",
        nm: "100 – 280 nm",
        penetration: "Blocked 100% aloft",
        note: "Completely absorbed by diatomic oxygen and ozone before ever approaching the troposphere.",
      },
    ],
  },
  burst: {
    kicker: "Radiosonde burst · ~29.4 – 34.8 km",
    title: "The balloon snaps without a sound.",
    body: "At thirty-two kilometres, air pressure has dropped below one percent of sea level. Stretched to nearly five times its launch width, the latex shreds into fine ribbons in a soft muffled pop; the recovery parachute unfurls into air almost too thin to hold it.",
  },
} as const;

export const mesosphere = {
  range: "50 – 85 km",
  title: ["Too high for balloons.", "Too low for satellites.", "Cold enough to freeze sky."],
  body: "Atmospheric scientists sometimes nickname the mesosphere the Ignorosphere — aircraft and weather balloons cannot climb this high, and orbital satellites would burn up in minutes. Yet this frigid layer (down to −86 °C in ISA and −100 °C in polar summer) does Earth's quietest heavy work: it vaporises millions of meteoroids every day.",
  facts: [
    { k: "Temperature", v: "−2.5 °C → −86.3 °C (coldest layer)" },
    { k: "Entry speeds", v: "11 – 72 km/s" },
    { k: "Rare phenomena", v: "Noctilucent clouds (82 km) & Red Sprites" },
  ],
  plate: {
    kicker: "Fig. 3 — The meteor shield (Ignorosphere)",
    title: ["Meteors glow from compressed", "air, not mere friction."],
    body: "Plunging into the mesosphere at tens of kilometres per second, a grain of space rock cannot push air molecules aside fast enough. It slams them into a white-hot shock cushion directly in front of its nose, vaporising its own surface minerals into unmistakable spectral colours.",
    /** Interactive hint activated in M7 once meteor launch canvas is live. */
    hint: "Choose a meteoroid and launch it across the mesosphere",
    meteoroids: [
      {
        id: "chondrite",
        name: "Stony chondrite",
        composition: "Silicates · Na & Mg",
        spectrum: "Sodium 589 nm (amber) · Magnesium 518 nm (green)",
        colorHex: "#D98A64",
        altitudeKm: "75 – 95 km",
        note: "The most common meteoroid; ablates cleanly in bright yellow-white bursts with brief green magnesium flashes.",
      },
      {
        id: "iron",
        name: "Iron–nickel",
        composition: "Fe–Ni alloy",
        spectrum: "Iron 527 – 540 nm (copper-gold incandescence)",
        colorHex: "#B89A58",
        altitudeKm: "55 – 80 km",
        note: "Denser and tougher than stone; penetrates deeper into the lower mesosphere leaving a long copper-amber wake.",
      },
      {
        id: "comet",
        name: "Cometary ice",
        composition: "Porous water ice & carbon dust",
        spectrum: "Volatile CN / O emission · dusty silver trail",
        colorHex: "#DCE5EC",
        altitudeKm: "85 – 105 km",
        note: "Fragile debris shed by comets; shatters high near the mesopause into pale fast streaks.",
      },
    ],
    phenomena: [
      {
        name: "Noctilucent clouds",
        altitude: "82 km",
        note: "The highest clouds on Earth — microscopic ice crystals nucleating around meteor smoke, glowing electric silver-blue during polar summer twilight.",
      },
      {
        name: "Red Sprites",
        altitude: "50 – 90 km",
        note: "Millisecond crimson electrical discharges leaping upward into the mesosphere above intense positive lightning strikes far below.",
      },
    ],
  },
} as const;

export const thermosphere = {
  range: "85 – 100 km",
  kicker: "Fig. 4 — Edge of space, Kármán line & aurora spectrum",
  title: ["One hundred kilometres.", "Where air gives up", "and stars hold still."],
  body: "At 100 kilometres — the Kármán line — air is less than one millionth as dense as at your doorstep. Wings can no longer find lift slower than orbital velocity. Looking down, Earth's horizon bends in a crisp arc; looking out, the stars stop twinkling altogether because there is no turbulent air left between their light and your eyes.",
  curvatureCaption: "EARTH MEAN RADIUS 6,371 KM · ENTIRE ATMOSPHERE TO KÁRMÁN LINE = 1.57% OF RADIUS",
  scaleCaption: "Vertical cross-section · 0 to 100 km · landmarks pinned to true altitude",
  facts: [
    { k: "Kármán line (FAI)", v: "100,000 m (100 km)" },
    { k: "Density vs sea level", v: "< 0.000001×" },
    { k: "Starlight", v: "Zero atmospheric scintillation" },
  ],
  aurora: {
    kicker: "Fig. 4i — Solar wind & aurora emission lines",
    title: "Each colour of the aurora is a specific atom at a specific height.",
    body: "Earth's magnetic field — generated deep inside the iron core (explored in Nº 03 · Bara) — funnels charged solar wind particles toward the poles. When they collide with tenuous upper-air atoms, each species emits a fixed quantum wavelength.",
    /** Interactive hint activated in M8 once Kp storm slider is live. */
    hint: "Adjust geomagnetic storm index (Kp 1 to Kp 9)",
    kpRange: "Kp 1 (quiet polar oval) → Kp 9 (severe geomagnetic storm)",
    lines: [
      {
        species: "Atomic Oxygen (O)",
        wavelength: "557.7 nm",
        altitude: "100 – 200 km",
        hex: "#7EC8A0",
        note: "The signature pale green curtains of the aurora — our eyes are most sensitive to this line.",
      },
      {
        species: "Atomic Oxygen (O)",
        wavelength: "630.0 nm",
        altitude: "> 200 km",
        hex: "#BD6363",
        note: "Deep crimson fringes crowning the highest auroral arcs where collisions are rare enough for slow emission.",
      },
      {
        species: "Ionized Nitrogen (N₂⁺)",
        wavelength: "427.8 nm",
        altitude: "< 100 km",
        hex: "#8391D8",
        note: "Blue-violet lower borders carved when unusually energetic solar particles punch down to the mesopause.",
      },
    ],
  },
  scintillationNote:
    "Twinkling is an illusion written by pockets of warm and cool air in the troposphere. Above 100 km, starlight turns steady as pinpoints on black slate.",
} as const;

export interface AltitudeLandmark {
  readonly m: number;
  readonly label: string;
  readonly title: string;
  readonly note: string;
  readonly layer: string;
}

/** Real benchmarks fixed at true altitudes along the 0 → 100 km climb. */
export const landmarks: readonly AltitudeLandmark[] = [
  {
    m: 8849,
    label: "8,849 m",
    title: "Mount Everest",
    note: "Earth's highest summit — still entirely enclosed within the troposphere.",
    layer: "Troposphere",
  },
  {
    m: 11000,
    label: "11,000 m",
    title: "Cruising airliner & Tropopause",
    note: "Commercial jets skim the thermal ceiling (−56.5 °C) above almost all weather.",
    layer: "Tropopause",
  },
  {
    m: 19000,
    label: "19,000 m",
    title: "Armstrong Limit",
    note: "Pressure drops to 0.0618 atm (62.5 hPa); water boils at normal human body temperature (37 °C).",
    layer: "Stratosphere",
  },
  {
    m: 25929,
    label: "25,929 m",
    title: "SR-71 Blackbird",
    note: "Sustained horizontal jet-aircraft altitude record (28 July 1976).",
    layer: "Stratosphere",
  },
  {
    m: 32000,
    label: "~30–35 km",
    title: "Weather balloon burst",
    note: "Typical WMO/NOAA radiosonde burst band after ~4–5× latex expansion.",
    layer: "Stratosphere",
  },
  {
    m: 38969,
    label: "38,969 m",
    title: "Felix Baumgartner (2012)",
    note: "Stratospheric capsule jump breaking Mach 1.25 in freefall.",
    layer: "Stratosphere",
  },
  {
    m: 82000,
    label: "82,000 m",
    title: "Noctilucent clouds",
    note: "Highest ice clouds on Earth, shining in polar twilight atop the mesosphere.",
    layer: "Mesosphere",
  },
  {
    m: 100000,
    label: "100,000 m",
    title: "Kármán Line",
    note: "International FAI boundary between aeronautics and astronautics.",
    layer: "Thermosphere",
  },
] as const;

export const ret = {
  kicker: "Parachute recovery · Back to sea level",
  title: ["The air closes gently", "around you again."],
  body: "Every radiosonde launched into the stratosphere eventually returns to grass, roof, or sea. Above you, the entire hundred-kilometre envelope keeps turning — thin as the skin of an apple, heavy enough to hold every breath and cloud.",
  nextSunPrefix: "Next horizon turn",
  nextSunPlaceholder: "Calculated from your timezone once live solar telemetry mounts in M2.",
  backToGround: "Back to ground",
  made: "Edition by",
  sources:
    "Atmospheric facts verified against ICAO Doc 7488 (ISA), WMO International Cloud Atlas, NOAA National Weather Service & SWPC, NASA Earth Observatory / AIM, and FAI records. Surface weather uses Open-Meteo when online with deterministic ISA fallback.",
} as const;

export const altimeter = {
  title: "Altimeter & Barometer",
  altLabel: "ALT",
  baroLabel: "BARO",
  missionLabel: "MISSION",
  vacuumLabel: "VACUUM · 0.01 hPa",
} as const;

export const audioCopy = {
  off: "Sound off",
  on: "Sound on",
  windNote: "0–50 km: synthetic bandpass wind thinning with air density.",
  vlfNote: "50–100 km: radio-to-audio translation of magnetospheric VLF chorus (sound waves cannot travel through vacuum).",
} as const;

export const seriesIndex = {
  heading: "LIVING ALMANACS · PLANET CROSS-SECTION",
  currentTag: "Current issue",
  upcomingTag: "In preparation",
  volumes: [
    {
      issue: "Nº 01",
      name: "Pasang",
      axis: "0 → −10.9 km",
      subtitle: "The Sea",
      envKey: "NEXT_PUBLIC_URL_PASANG",
      current: false,
    },
    {
      issue: "Nº 02",
      name: "Langit",
      axis: "0 → +100 km",
      subtitle: "The Sky",
      envKey: "NEXT_PUBLIC_URL_LANGIT",
      current: true,
    },
    {
      issue: "Nº 03",
      name: "Bara",
      axis: "0 → −6,371 km",
      subtitle: "The Deep Earth",
      envKey: "NEXT_PUBLIC_URL_BARA",
      current: false,
    },
  ],
} as const;

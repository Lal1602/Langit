"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { stratosphere } from "@/content/copy";
import { useBalloon } from "@/lib/balloon";
import { env } from "@/lib/env";
import { atmosphereAt } from "@/lib/isa";
import { clamp, lerp, mixRgb, rgbToCss, seeded, type RGB } from "@/lib/math";
import { addTick } from "@/lib/ticker";

type UvBandId = "uva" | "uvb" | "uvc";

interface UvPhoton {
  band: UvBandId;
  xNorm: number; // 0..1 across right UV corridor
  km: number; // current altitude 0..51
  speedKmS: number;
  absorbKm: number; // altitude where photon is absorbed (or -2 if reaches ground)
  flash: number; // 0..1 thermal absorption ring pulse
}

const PLOT_X0 = 76;
const PLOT_X1 = 544;
const PLOT_Y0 = 28; // 52 km
const PLOT_Y1 = 332; // 0 km
const TEMP_MIN = -65;
const TEMP_MAX = 20;
const ALT_MAX_KM = 52;

const tempToX = (tempC: number) =>
  PLOT_X0 + ((tempC - TEMP_MIN) / (TEMP_MAX - TEMP_MIN)) * (PLOT_X1 - PLOT_X0);
const kmToY = (km: number) => PLOT_Y1 - (clamp(km, 0, ALT_MAX_KM) / ALT_MAX_KM) * (PLOT_Y1 - PLOT_Y0);

/** Clausius–Clapeyron boiling point of water (°C) at atmospheric pressure (hPa). */
function waterBoilingPointC(pressureHpa: number): number {
  const safeP = Math.max(0.5, pressureHpa);
  const invT = 1 / 373.15 - (8.31446 / 42300) * Math.log(safeP / 1013.25);
  return 1 / invT - 273.15;
}

/** Approximate daytime noon zenith hue from cerulean (0 km) -> deep cobalt (18 km) -> black-indigo (45 km). */
function daytimeZenithHex(km: number): { css: string; label: string } {
  const c0: RGB = [0.22, 0.42, 0.65]; // 0 km daylight blue
  const c1: RGB = [0.1, 0.17, 0.28]; // 18 km stratosphere cobalt
  const c2: RGB = [0.031, 0.047, 0.082]; // 45 km daytime black
  const rgb =
    km < 18
      ? mixRgb(c0, c1, clamp(km / 18, 0, 1))
      : mixRgb(c1, c2, clamp((km - 18) / 26, 0, 1));
  const label =
    km < 10
      ? "Cerulean daylight"
      : km < 20
        ? "Deepening cobalt"
        : km < 34
          ? "Indigo twilight at noon"
          : "Black zenith at noon";
  return { css: rgbToCss(rgb), label };
}

const UV_STYLE: Record<
  UvBandId,
  { label: string; nm: string; color: string; strokeRgba: string; summary: string }
> = {
  uva: {
    label: "UV-A",
    nm: "315–400 nm",
    color: "#8391D8",
    strokeRgba: "rgba(131, 145, 216, 0.85)",
    summary: "~95% reaches ground",
  },
  uvb: {
    label: "UV-B",
    nm: "280–315 nm",
    color: "#D98A64",
    strokeRgba: "rgba(217, 138, 100, 0.92)",
    summary: "~95% absorbed in ozone",
  },
  uvc: {
    label: "UV-C",
    nm: "100–280 nm",
    color: "#BD6363",
    strokeRgba: "rgba(189, 99, 99, 0.92)",
    summary: "100% blocked aloft",
  },
};

/**
 * Fig. 2 — Interactive Inverted ISA Thermometer & Ozone UV Shield (`0 → 51 km`).
 * - Draggable / keyboard-scrubbable altitude probe along exact ICAO Doc 7488 curve.
 * - Real-time temperature inversion, pressure, density ratio, water boiling point
 *   (flagging the 19 km Armstrong Limit), and noon sky darkening swatch.
 * - Live L2 2D Canvas simulating UV-A, UV-B, and UV-C photon attenuation and
 *   exothermic ozone absorption rings across the 20–35 km belt.
 */
export function OzoneThermometer() {
  const balloon = useBalloon();
  const [probeKm, setProbeKm] = useState(28);
  const [uvEnabled, setUvEnabled] = useState<Record<UvBandId, boolean>>({
    uva: true,
    uvb: true,
    uvc: true,
  });

  const plotBoxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const draggingRef = useRef(false);
  const inViewRef = useRef(true);
  const uvRef = useRef(uvEnabled);

  useEffect(() => {
    uvRef.current = uvEnabled;
  }, [uvEnabled]);

  // Live L2 2D Canvas: UV-A / UV-B / UV-C photon beams descending into the ozone belt
  useEffect(() => {
    const box = plotBoxRef.current;
    const canvas = canvasRef.current;
    if (!box || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const rng = seeded(0x30502f1c);
    const makePhoton = (band: UvBandId, idx: number, total: number): UvPhoton => {
      const laneOffset = band === "uva" ? 0.08 : band === "uvb" ? 0.42 : 0.74;
      const xNorm = laneOffset + (idx / Math.max(1, total)) * 0.22 + rng() * 0.04;
      let absorbKm = -2;
      if (band === "uvc") {
        absorbKm = 32 + rng() * 16; // 100% absorbed above 32 km
      } else if (band === "uvb") {
        absorbKm = rng() < 0.9 ? 20 + rng() * 14.5 : -2; // ~90–95% absorbed in 20–35 km ozone belt
      } else {
        absorbKm = rng() < 0.08 ? 16 + rng() * 16 : -2; // ~95% passes to ground
      }
      return {
        band,
        xNorm,
        km: lerp(Math.max(0, absorbKm), 52, rng()),
        speedKmS: band === "uvc" ? 13 : band === "uvb" ? 15.5 : 18,
        absorbKm,
        flash: 0,
      };
    };

    const photons: UvPhoton[] = [
      ...Array.from({ length: 7 }, (_, i) => makePhoton("uva", i, 7)),
      ...Array.from({ length: 9 }, (_, i) => makePhoton("uvb", i, 9)),
      ...Array.from({ length: 7 }, (_, i) => makePhoton("uvc", i, 7)),
    ];

    let cssW = box.clientWidth || 560;
    let cssH = box.clientHeight || 350;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    // Map SVG viewBox coords (600x376) onto current box CSS dimensions cleanly
    const sx = (vx: number) => (vx / 600) * cssW;
    const sy = (vy: number) => (vy / 376) * cssH;
    const kmToCssY = (km: number) => sy(kmToY(km));

    const drawStaticReduced = () => {
      const enabled = uvRef.current;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);

      const xStart = sx(PLOT_X0 + 18);
      const xSpan = sx(PLOT_X1 - PLOT_X0 - 36);
      const bands: Array<{ id: UvBandId; endKm: number; col: number }> = [
        { id: "uva", endKm: 0, col: 0.16 },
        { id: "uvb", endKm: 24, col: 0.52 },
        { id: "uvc", endKm: 37, col: 0.84 },
      ];

      for (const b of bands) {
        if (!enabled[b.id]) continue;
        const x = xStart + xSpan * b.col;
        const y0 = kmToCssY(51);
        const y1 = kmToCssY(b.endKm);
        ctx.save();
        ctx.strokeStyle = UV_STYLE[b.id].strokeRgba;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(x, y0);
        ctx.lineTo(x, y1);
        ctx.stroke();
        if (b.endKm > 0) {
          ctx.setLineDash([]);
          ctx.beginPath();
          ctx.arc(x, y1, 5.5, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
    };

    const resize = () => {
      const nextCssW = Math.max(240, box.clientWidth);
      const nextCssH = Math.max(180, box.clientHeight);
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      const nextW = Math.round(nextCssW * nextDpr);
      const nextH = Math.round(nextCssH * nextDpr);
      cssW = nextCssW;
      cssH = nextCssH;
      dpr = nextDpr;
      if (canvas.width !== nextW || canvas.height !== nextH) {
        canvas.width = nextW;
        canvas.height = nextH;
      }
      if (env.reduced) drawStaticReduced();
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(box);

    const io = new IntersectionObserver(
      (entries) => {
        inViewRef.current = entries[0]?.isIntersecting ?? true;
      },
      { rootMargin: "120px 0px" },
    );
    io.observe(box);

    let lastReducedKey = "";
    const off = addTick((_time, dt) => {
      if (!inViewRef.current) return;
      const enabled = uvRef.current;

      if (env.reduced) {
        const key = `${enabled.uva}:${enabled.uvb}:${enabled.uvc}:${cssW}x${cssH}`;
        if (key !== lastReducedKey) {
          lastReducedKey = key;
          drawStaticReduced();
        }
        return;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);

      const xMin = sx(PLOT_X0 + 12);
      const xSpan = sx(PLOT_X1 - PLOT_X0 - 24);
      const yTop = kmToCssY(52);
      const yBot = kmToCssY(0);

      for (const p of photons) {
        if (!enabled[p.band]) continue;

        if (p.flash > 0) {
          p.flash = Math.max(0, p.flash - dt * 1.65);
          const x = xMin + p.xNorm * xSpan;
          const y = kmToCssY(p.absorbKm);
          const radius = 3 + (1 - p.flash) * 14;
          ctx.save();
          ctx.strokeStyle =
            p.band === "uvb"
              ? `rgba(217, 138, 100, ${(p.flash * 0.65).toFixed(2)})`
              : `rgba(189, 99, 99, ${(p.flash * 0.65).toFixed(2)})`;
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.arc(x, y, radius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();

          if (p.flash <= 0.01) {
            p.km = 52;
          }
          continue;
        }

        p.km -= p.speedKmS * dt;
        if (p.absorbKm >= 0 && p.km <= p.absorbKm) {
          p.km = p.absorbKm;
          p.flash = 1;
          continue;
        }
        if (p.km < 0) {
          p.km = 52;
        }

        const x = xMin + p.xNorm * xSpan;
        const yHead = clamp(kmToCssY(p.km), yTop, yBot);
        const yTail = clamp(kmToCssY(p.km + 3.4), yTop, yBot);

        ctx.save();
        const grad = ctx.createLinearGradient(x, yTail, x, yHead);
        grad.addColorStop(0, "rgba(247, 245, 240, 0)");
        grad.addColorStop(1, UV_STYLE[p.band].strokeRgba);
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x, yTail);
        ctx.lineTo(x, yHead);
        ctx.stroke();

        ctx.fillStyle = UV_STYLE[p.band].color;
        ctx.beginPath();
        ctx.arc(x, yHead, 2.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    });

    return () => {
      off();
      ro.disconnect();
      io.disconnect();
    };
  }, []);

  const updateProbeFromClientY = (clientY: number) => {
    const box = plotBoxRef.current;
    if (!box) return;
    const rect = box.getBoundingClientRect();
    const ySvg = ((clientY - rect.top) / Math.max(1, rect.height)) * 376;
    const km = ((PLOT_Y1 - ySvg) / (PLOT_Y1 - PLOT_Y0)) * ALT_MAX_KM;
    setProbeKm(Math.round(clamp(km, 0, 51) * 2) / 2);
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateProbeFromClientY(e.clientY);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    updateProbeFromClientY(e.clientY);
  };

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 5 : 1;
    if (e.key === "ArrowUp" || e.key === "ArrowRight") {
      e.preventDefault();
      setProbeKm((v) => clamp(v + step, 0, 51));
    } else if (e.key === "ArrowDown" || e.key === "ArrowLeft") {
      e.preventDefault();
      setProbeKm((v) => clamp(v - step, 0, 51));
    } else if (e.key === "Home") {
      e.preventDefault();
      setProbeKm(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setProbeKm(51);
    }
  };

  const toggleUv = (band: UvBandId) => {
    setUvEnabled((prev) => ({ ...prev, [band]: !prev[band] }));
  };

  const isa = atmosphereAt(probeKm * 1000);
  const boilC = waterBoilingPointC(isa.pressureHpa);
  const aboveArmstrong = probeKm >= 18.8;
  const inOzone = probeKm >= 20 && probeKm <= 35;
  const zenith = daytimeZenithHex(probeKm);

  const probeX = tempToX(isa.tempC);
  const probeY = kmToY(probeKm);
  const burstKm = Number((balloon.burstMetres / 1000).toFixed(1));
  const burstIsa = atmosphereAt(balloon.burstMetres);
  const burstX = tempToX(burstIsa.tempC);
  const burstY = kmToY(burstKm);

  // Mathematically exact ICAO ISA curve points (0, 11, 20, 32, 47, 51 km)
  const curvePoints = [0, 11, 20, 32, 47, 51]
    .map((km) => {
      const st = atmosphereAt(km * 1000);
      return `${tempToX(st.tempC).toFixed(1)},${kmToY(km).toFixed(1)}`;
    })
    .join(" ");

  const quickStops = [
    { label: "Tropopause", km: 11 },
    { label: "Armstrong", km: 19 },
    { label: "Ozone Peak", km: 26 },
    { label: `Burst ${burstKm}k`, km: burstKm },
    { label: "Stratopause", km: 48 },
  ];

  return (
    <div className="atlas-grid mt-6 items-start gap-y-12">
      {/* Left 7 columns: Borderless Open-Sky ISA Temperature Inversion Curve + Live UV Photon Canvas */}
      <div className="col-span-12 lg:col-span-7" data-ascent-frame="">
        <div className="border-t border-[var(--color-cloud)]/18 pt-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3">
            <span className="atlas-mono text-[var(--color-brass)]">
              ICAO Standard Atmosphere · Thermal Inversion &amp; UV Filtration
            </span>
            <span className="atlas-mono tabular-nums text-[var(--color-cloud-soft)]">
              PROBE {probeKm.toFixed(1)} KM · {isa.tempC.toFixed(1)} °C
            </span>
          </div>

          {/* Interactive Scrubbable Plot Box (L2 UV Canvas beneath L4 Precision SVG Curve) */}
          <div
            ref={plotBoxRef}
            role="slider"
            tabIndex={0}
            aria-label="Drag vertically along the stratospheric temperature curve from 0 to 51 kilometres"
            aria-valuemin={0}
            aria-valuemax={51}
            aria-valuenow={probeKm}
            aria-valuetext={`${probeKm.toFixed(1)} kilometres, ${isa.layerName}, ${isa.tempC.toFixed(1)} degrees Celsius, ${isa.pressureHpa.toFixed(1)} hectopascals`}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onKeyDown={handleKeyDown}
            style={{ touchAction: "none" }}
            className="relative mt-5 w-full cursor-ns-resize select-none"
          >
            {/* L2 Live UV Photon Ray Canvas */}
            <canvas
              ref={canvasRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full"
            />

            {/* L4 Mathematically Plotted ICAO ISA Curve */}
            <svg
              className="relative z-10 block h-auto w-full"
              viewBox="0 0 600 376"
              role="img"
              aria-label="ICAO Standard Atmosphere temperature profile from 0 to 51 km showing cooling to minus 56.5 degrees Celsius at the tropopause and ozone-driven warming back to minus 2.5 degrees Celsius at 47 km"
            >
              {/* Ozone absorption band (20 km -> 35 km) */}
              <rect
                x={PLOT_X0}
                y={kmToY(35).toFixed(1)}
                width={PLOT_X1 - PLOT_X0}
                height={(kmToY(20) - kmToY(35)).toFixed(1)}
                fill="#7E86B0"
                fillOpacity={inOzone ? "0.28" : "0.18"}
              />
              <text
                x={PLOT_X1 - 8}
                y={(kmToY(35) + 16).toFixed(1)}
                textAnchor="end"
                fill="#DCE4EE"
                fontSize="9.5"
                letterSpacing="1.2"
                fontFamily="var(--font-mono)"
              >
                OZONE SHIELD (20–35 KM · ~90% O₃)
              </text>

              {/* Vertical temperature gridlines (-60, -40, -20, 0, +15 °C) */}
              {[-60, -40, -20, 0, 15].map((temp) => {
                const x = tempToX(temp);
                const isZero = temp === 0;
                return (
                  <g key={temp}>
                    <line
                      x1={x.toFixed(1)}
                      y1={PLOT_Y0}
                      x2={x.toFixed(1)}
                      y2={PLOT_Y1}
                      stroke={isZero ? "#B89A58" : "#F7F5F0"}
                      strokeWidth={isZero ? "1" : "0.7"}
                      strokeDasharray={isZero ? "4 4" : undefined}
                      opacity={isZero ? "0.55" : "0.14"}
                    />
                    <text
                      x={x.toFixed(1)}
                      y="354"
                      textAnchor="middle"
                      fill={isZero ? "#B89A58" : "#B6C2D1"}
                      fontSize="10"
                      fontFamily="var(--font-mono)"
                    >
                      {temp > 0 ? `+${temp}°C` : `${temp}°C`}
                    </text>
                  </g>
                );
              })}

              {/* Horizontal altitude gridlines (0, 11, 19 Armstrong, 20, 35, 47 km) */}
              {[0, 11, 19, 32, 47].map((km) => {
                const y = kmToY(km);
                const isArmstrong = km === 19;
                return (
                  <g key={km}>
                    <line
                      x1={PLOT_X0}
                      y1={y.toFixed(1)}
                      x2={PLOT_X1}
                      y2={y.toFixed(1)}
                      stroke={isArmstrong ? "#D98A64" : "#F7F5F0"}
                      strokeWidth={isArmstrong ? "0.95" : "0.7"}
                      strokeDasharray={isArmstrong ? "3 4" : undefined}
                      opacity={isArmstrong ? "0.52" : "0.14"}
                    />
                    <text
                      x={PLOT_X0 - 10}
                      y={(y + 3.5).toFixed(1)}
                      textAnchor="end"
                      fill={isArmstrong ? "#D98A64" : "#B6C2D1"}
                      fontSize="10"
                      fontFamily="var(--font-mono)"
                    >
                      {km} km
                    </text>
                  </g>
                );
              })}

              {/* Exact ISA piecewise-linear temperature curve */}
              <polyline
                points={curvePoints}
                fill="none"
                stroke="#F7F5F0"
                strokeWidth="2.2"
              />

              {/* Personal balloon burst marker pinned to exact hash altitude */}
              <circle cx={burstX.toFixed(1)} cy={burstY.toFixed(1)} r="4" fill="#D98A64" />
              <text
                x={(burstX + 10).toFixed(1)}
                y={(burstY + 3.5).toFixed(1)}
                fill="#D98A64"
                fontSize="9.5"
                fontFamily="var(--font-mono)"
              >
                BURST {burstKm} KM
              </text>

              {/* Active draggable altitude probe crosshair & brass reticle */}
              <line
                x1={PLOT_X0}
                y1={probeY.toFixed(1)}
                x2={PLOT_X1}
                y2={probeY.toFixed(1)}
                stroke="#E2CB92"
                strokeWidth="1"
                strokeDasharray="3 3"
                opacity="0.72"
              />
              <line
                x1={probeX.toFixed(1)}
                y1={PLOT_Y0}
                x2={probeX.toFixed(1)}
                y2={PLOT_Y1}
                stroke="#E2CB92"
                strokeWidth="0.9"
                strokeDasharray="2 4"
                opacity="0.45"
              />
              <circle
                cx={probeX.toFixed(1)}
                cy={probeY.toFixed(1)}
                r="10"
                fill="none"
                stroke="#E2CB92"
                strokeWidth="1.2"
              />
              <circle
                cx={probeX.toFixed(1)}
                cy={probeY.toFixed(1)}
                r="4.2"
                fill="#F7F5F0"
                stroke="#080C15"
                strokeWidth="1.2"
              />
            </svg>
          </div>

          {/* Range slider + 5 Stratospheric quick-jump benchmarks */}
          <div className="mt-4 border-t border-[var(--color-cloud)]/12 pt-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <label htmlFor="stratosphere-probe-slider" className="atlas-mono text-[var(--color-brass)]">
                Altitude Probe · 0 → 51 km
              </label>
              <span className="atlas-mono tabular-nums text-[var(--color-cloud-soft)]">
                {isa.layerName} · {probeKm.toFixed(1)} km
              </span>
            </div>

            <input
              id="stratosphere-probe-slider"
              type="range"
              min={0}
              max={51}
              step={0.5}
              value={probeKm}
              onChange={(e) => setProbeKm(Number(e.target.value))}
              className="mt-2.5 h-2 w-full cursor-pointer appearance-none bg-[var(--color-cloud)]/20 accent-[var(--color-brass)]"
            />

            <div className="mt-3 flex flex-wrap gap-2">
              {quickStops.map((st) => {
                const active = Math.abs(probeKm - st.km) <= 0.6;
                return (
                  <button
                    key={st.label}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setProbeKm(st.km)}
                    className={`atlas-mono min-h-11 border px-3 py-1.5 transition-colors ${
                      active
                        ? "border-[var(--color-brass)] bg-[var(--color-brass)]/18 text-[var(--color-cloud)]"
                        : "border-[var(--color-cloud)]/18 text-[var(--color-cloud-soft)] hover:border-[var(--color-brass)]/65 hover:text-[var(--color-cloud)]"
                    }`}
                  >
                    {st.label}
                  </button>
                );
              })}
            </div>

            {/* Live ISA & Boiling-Point Telemetry Readout Grid */}
            <dl
              className="mt-5 grid grid-cols-2 gap-4 border-t border-[var(--color-cloud)]/12 pt-4 sm:grid-cols-4"
              aria-live="polite"
            >
              <div>
                <dt className="atlas-mono text-[9.5px] text-[var(--color-cloud-soft)]">Temperature</dt>
                <dd className="mt-1 font-mono text-sm tabular-nums text-[var(--color-cloud)]">
                  {isa.tempC.toFixed(1)} °C
                </dd>
                <dd className="text-[11px] font-mono tabular-nums text-[var(--color-cloud-soft)]">
                  {isa.tempK.toFixed(1)} K
                </dd>
              </div>

              <div>
                <dt className="atlas-mono text-[9.5px] text-[var(--color-cloud-soft)]">Pressure</dt>
                <dd className="mt-1 font-mono text-sm tabular-nums text-[var(--color-cloud)]">
                  {isa.pressureHpa < 10 ? isa.pressureHpa.toFixed(2) : isa.pressureHpa.toFixed(1)} hPa
                </dd>
                <dd className="text-[11px] font-mono tabular-nums text-[var(--color-cloud-soft)]">
                  {(isa.densityRatio * 100).toFixed(isa.densityRatio < 0.05 ? 2 : 1)}% air
                </dd>
              </div>

              <div>
                <dt className="atlas-mono text-[9.5px] text-[var(--color-cloud-soft)]">
                  Water Boils At
                </dt>
                <dd
                  className={`mt-1 font-mono text-sm tabular-nums ${
                    aboveArmstrong ? "text-[var(--color-twilight)]" : "text-[var(--color-cloud)]"
                  }`}
                >
                  {boilC.toFixed(1)} °C
                </dd>
                <dd className="text-[11px] text-[var(--color-cloud-soft)]">
                  {aboveArmstrong ? "Below body temp (37°)" : "Liquid stable"}
                </dd>
              </div>

              <div>
                <dt className="atlas-mono text-[9.5px] text-[var(--color-cloud-soft)]">Noon Zenith</dt>
                <dd className="mt-1 flex items-center gap-2">
                  <span
                    className="inline-block h-3.5 w-5 shrink-0 border border-[var(--color-cloud)]/30"
                    style={{ backgroundColor: zenith.css }}
                    aria-hidden="true"
                  />
                  <span className="text-xs leading-tight text-[var(--color-cloud)]">
                    {zenith.label}
                  </span>
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </div>

      {/* Right 5 columns: Interactive UV-A / UV-B / UV-C Photon Switches & WMO/UNEP Ledger */}
      <div className="col-span-12 space-y-8 lg:col-span-5" data-ascent-frame="">
        <div className="border-t border-[var(--color-ozone)]/75 pt-5">
          <p className="atlas-mono text-[var(--color-brass)]">
            Toggle Ultraviolet Photon Streams (WMO / UNEP)
          </p>
          <p className="mt-2 text-xs leading-relaxed text-[var(--color-cloud-soft)]">
            Switch individual wavelengths on or off to observe where each solar photon stops inside
            the ozone shield and turns into stratospheric heat.
          </p>

          <div className="mt-4 grid grid-cols-3 gap-2">
            {(["uva", "uvb", "uvc"] as const).map((band) => {
              const active = uvEnabled[band];
              const meta = UV_STYLE[band];
              return (
                <button
                  key={band}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleUv(band)}
                  className={`min-h-12 border px-2.5 py-2 text-left transition-colors ${
                    active
                      ? "border-[var(--color-cloud)]/45 bg-[var(--color-meso)] text-[var(--color-cloud)]"
                      : "border-[var(--color-cloud)]/15 bg-transparent text-[var(--color-cloud-soft)] opacity-60 hover:opacity-100"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <span
                      className="inline-block h-2 w-2 shrink-0"
                      style={{ backgroundColor: active ? meta.color : "transparent", border: `1px solid ${meta.color}` }}
                      aria-hidden="true"
                    />
                    <span className="atlas-mono text-[10.5px]">{meta.label}</span>
                  </span>
                  <span className="mt-1 block font-mono text-[9.5px] opacity-80">
                    {active ? "ON" : "OFF"} · {meta.nm.split("–")[0]}nm
                  </span>
                </button>
              );
            })}
          </div>

          <ol className="mt-5 divide-y divide-[var(--color-cloud)]/12 border-t border-[var(--color-cloud)]/12">
            {stratosphere.plate.uvBands.map((uv, idx) => {
              const key: UvBandId = idx === 0 ? "uva" : idx === 1 ? "uvb" : "uvc";
              const active = uvEnabled[key];
              return (
                <li
                  key={uv.band}
                  className={`py-4 transition-opacity ${active ? "opacity-100" : "opacity-45"}`}
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="flex items-center gap-2 font-mono text-sm font-medium text-[var(--color-cloud)]">
                      <span
                        className="inline-block h-2.5 w-2.5 shrink-0"
                        style={{ backgroundColor: UV_STYLE[key].color }}
                        aria-hidden="true"
                      />
                      {uv.band}{" "}
                      <span className="text-xs font-normal text-[var(--color-cloud-soft)]">
                        · {uv.nm}
                      </span>
                    </span>
                    <span className="atlas-mono text-[var(--color-brass)]">{uv.penetration}</span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--color-cloud-soft)] sm:text-sm">
                    {uv.note}
                  </p>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </div>
  );
}

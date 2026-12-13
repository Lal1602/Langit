"use client";

import { gsap } from "gsap";
import { useCallback, useEffect, useRef, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { AlmanacSeal, SkyOrbSticker, WeatherTicket } from "@/components/stickers/SkyStamps";
import { SkySticker } from "@/components/stickers/SkySticker";
import { Magnetic } from "@/components/ui/Magnetic";
import { now, site, zones } from "@/content/copy";
import { env, initEnv } from "@/lib/env";
import { markHeroReady } from "@/lib/intro";
import { clamp, damp, smoothstep } from "@/lib/math";
import { pointer } from "@/lib/pointer";
import { scroll } from "@/lib/scroll";
import {
  animateSolarTo,
  resetSolarToNow,
  setSolarByDomeProgress,
  setSolarByElevation,
  useSkyStore,
} from "@/lib/sky-store";
import { stageState } from "@/lib/stage-state";
import { addTick } from "@/lib/ticker";

const CX = 460;
const CY = 216;
const RX = 380;
const RY = 186;
const TWILIGHT_SPAN_RAD = 0.24;

function sunCoords(elevationDeg: number, side: "east" | "west") {
  const el = clamp(elevationDeg, -18, 90);
  let theta: number;
  if (el >= 0) {
    theta = side === "east" ? Math.PI - (el / 90) * (Math.PI / 2) : (el / 90) * (Math.PI / 2);
  } else {
    const frac = Math.abs(el) / 18;
    theta = side === "east" ? Math.PI + frac * TWILIGHT_SPAN_RAD : -frac * TWILIGHT_SPAN_RAD;
  }
  return {
    x: CX + RX * Math.cos(theta),
    y: CY - RY * Math.sin(theta),
  };
}

function pointerToSolar(clientX: number, clientY: number, svg: SVGSVGElement) {
  const rect = svg.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;
  const sx = ((clientX - rect.left) / rect.width) * 920;
  const sy = ((clientY - rect.top) / rect.height) * 268;
  const nx = (sx - CX) / RX;
  const ny = (CY - sy) / RY;

  let angle = Math.atan2(ny, nx);
  if (angle < -Math.PI / 2) angle += Math.PI * 2;

  const clamped = clamp(angle, -TWILIGHT_SPAN_RAD, Math.PI + TWILIGHT_SPAN_RAD);
  const side: "east" | "west" = clamped >= Math.PI / 2 ? "east" : "west";
  let elevationDeg: number;
  if (side === "east") {
    elevationDeg =
      clamped <= Math.PI
        ? ((Math.PI - clamped) / (Math.PI / 2)) * 90
        : -((clamped - Math.PI) / TWILIGHT_SPAN_RAD) * 18;
  } else {
    elevationDeg =
      clamped >= 0 ? (clamped / (Math.PI / 2)) * 90 : (clamped / TWILIGHT_SPAN_RAD) * 18;
  }
  return { elevationDeg: clamp(elevationDeg, -18, 90), side };
}

const SKY_MOMENTS = [
  { label: "Dawn", el: 4, side: "east" as const },
  { label: "Noon", el: 64, side: "west" as const },
  { label: "Dusk", el: 3, side: "west" as const },
  { label: "Night", el: -14, side: "west" as const },
] as const;

/**
 * Living Sky Hero composition for 01 · Sekarang:
 * - Interactive drag-the-sun arc + instant Dawn/Noon/Dusk/Night moments
 * - Monumental "Langit" typography half-veiled by drifting translucent cloud mist
 * - Touchable, throwable sky collectibles (AlmanacSeal, SkyOrbSticker, WeatherTicket)
 * - Clean borderless open-air datum strip (zero heavy dashboard boxes)
 */
export function SolarDome() {
  const z = zones[0];
  const headingStyle = { "--atlas-wght": z.displayWeight } as CSSProperties;
  const sky = useSkyStore();
  const svgRef = useRef<SVGSVGElement>(null);
  const draggingRef = useRef(false);
  const farPlaneRef = useRef<HTMLDivElement>(null);
  const midPlaneRef = useRef<HTMLHeadingElement>(null);
  const nearPlaneRef = useRef<HTMLDivElement>(null);
  const leftWingRef = useRef<HTMLDivElement>(null);
  const rightWingRef = useRef<HTMLDivElement>(null);
  const datumRef = useRef<HTMLDivElement>(null);

  const { solar, weather, station, clockLabel, manualOverride } = sky;
  const pos = sunCoords(solar.elevationDeg, solar.side);
  const posRef = useRef(pos);
  useEffect(() => {
    posRef.current = pos;
  }, [pos]);

  const elevationFormatted = `${solar.elevationDeg >= 0 ? "+" : ""}${solar.elevationDeg.toFixed(1)}°`;
  const airMassFormatted =
    solar.elevationDeg < -6
      ? "Night"
      : `${solar.airMass.toFixed(solar.airMass >= 10 ? 1 : 2)}×`;

  useEffect(() => {
    markHeroReady();
    initEnv();

    const syncSunHandleToWebGL = () => {
      const svg = svgRef.current;
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const p = posRef.current;
      const sx = rect.left + (p.x / 920) * rect.width;
      const sy = rect.top + (p.y / 268) * rect.height;
      stageState.sunScreenUv[0] = clamp(sx / Math.max(1, window.innerWidth), 0.04, 0.96);
      stageState.sunScreenUv[1] = clamp(1 - sy / Math.max(1, window.innerHeight), 0.08, 0.92);
      stageState.sunScreenReady = true;
    };

    syncSunHandleToWebGL();

    if (env.reduced) {
      const onResize = () => syncSunHandleToWebGL();
      window.addEventListener("resize", onResize, { passive: true });
      const offReduced = addTick(() => {
        if (scroll.y <= window.innerHeight * 1.15) syncSunHandleToWebGL();
      });
      return () => {
        offReduced();
        window.removeEventListener("resize", onResize);
      };
    }

    const farEl = farPlaneRef.current;
    const midEl = midPlaneRef.current;
    const nearEl = nearPlaneRef.current;
    const leftWingEl = leftWingRef.current;
    const rightWingEl = rightWingRef.current;
    const datumEl = datumRef.current;
    if (!farEl || !midEl || !nearEl) return;

    gsap.set(midEl, { transformPerspective: 1200 });

    // Weighty cinema inertia (damp ~2.6 pointer, damp ~3.0 scroll) synchronized identically with WebGL SkyStage!
    let smoothNx = 0;
    let smoothNy = 0;
    let smoothScroll = clamp(window.scrollY / Math.max(1, window.innerHeight), 0, 1.15);

    const setFarX = gsap.quickSetter(farEl, "x", "px");
    const setFarY = gsap.quickSetter(farEl, "y", "px");
    const setFarScale = gsap.quickSetter(farEl, "scale");
    const setFarOp = gsap.quickSetter(farEl, "opacity");

    const setMidX = gsap.quickSetter(midEl, "x", "px");
    const setMidY = gsap.quickSetter(midEl, "y", "px");
    const setMidRy = gsap.quickSetter(midEl, "rotationY", "deg");
    const setMidRx = gsap.quickSetter(midEl, "rotationX", "deg");
    const setMidScale = gsap.quickSetter(midEl, "scale");
    const setMidOp = gsap.quickSetter(midEl, "opacity");

    const setNearX = gsap.quickSetter(nearEl, "x", "px");
    const setNearY = gsap.quickSetter(nearEl, "y", "px");

    const setLeftX = leftWingEl ? gsap.quickSetter(leftWingEl, "x", "px") : null;
    const setLeftY = leftWingEl ? gsap.quickSetter(leftWingEl, "y", "px") : null;
    const setLeftOp = leftWingEl ? gsap.quickSetter(leftWingEl, "opacity") : null;

    const setRightX = rightWingEl ? gsap.quickSetter(rightWingEl, "x", "px") : null;
    const setRightY = rightWingEl ? gsap.quickSetter(rightWingEl, "y", "px") : null;
    const setRightOp = rightWingEl ? gsap.quickSetter(rightWingEl, "opacity") : null;

    const setDatumY = datumEl ? gsap.quickSetter(datumEl, "y", "px") : null;
    const setDatumOp = datumEl ? gsap.quickSetter(datumEl, "opacity") : null;

    // Continuous Lissajous 3D idle breathing + weighty cinema pointer parallax + reversible Cloud-Parting scroll dive
    return addTick((time, dt) => {
      const vh = Math.max(1, window.innerHeight);
      if (scroll.y > vh * 1.35) {
        smoothScroll = 1.15;
        return;
      }

      const idleX = Math.sin(time * 0.24) * 0.20 + Math.sin(time * 0.11 + 1.1) * 0.09;
      const idleY = Math.cos(time * 0.18) * 0.16 + Math.sin(time * 0.095) * 0.07;

      let targetNx = idleX;
      let targetNy = idleY;
      if (env.fine && pointer.active) {
        const px = (pointer.x / Math.max(1, window.innerWidth) - 0.5) * 2;
        const py = (pointer.y / vh - 0.5) * 2;
        targetNx = clamp(px * 0.88 + idleX, -1.15, 1.15);
        targetNy = clamp(py * 0.88 + idleY, -1.15, 1.15);
      }

      smoothNx = damp(smoothNx, targetNx, 2.6, dt);
      smoothNy = damp(smoothNy, targetNy, 2.6, dt);

      const targetScroll = clamp(scroll.y / vh, 0, 1.15);
      smoothScroll = damp(smoothScroll, targetScroll, 3.0, dt);

      const sNorm = clamp(smoothScroll, 0, 1);
      const sEase = sNorm * sNorm * (3 - 2 * sNorm);

      setFarX(smoothNx * -9);
      setFarY(smoothNy * -5 + sEase * 32);
      setFarScale(1 - sEase * 0.06);
      setFarOp(1 - smoothstep(0.28, 0.86, sEase) * 0.88);

      setMidX(smoothNx * -18);
      setMidY(smoothNy * -9 + Math.sin(time * 0.48) * 3.5 - sEase * 28);
      setMidRy(smoothNx * 2.6);
      setMidRx(-smoothNy * 1.6);
      setMidScale(1 + sEase * 0.055);
      setMidOp(1 - smoothstep(0.42, 0.92, sEase));

      setNearX(smoothNx * -28);
      setNearY(smoothNy * -14 - sEase * 18);

      // Flanking collectibles smoothly sweep outward left & right alongside Layers 6 & 7 parting clouds
      const wingFade = 1 - smoothstep(0.22, 0.82, sEase) * 0.82;
      if (setLeftX && setLeftY && setLeftOp) {
        setLeftX(-sEase * 68);
        setLeftY(-sEase * 22);
        setLeftOp(wingFade);
      }
      if (setRightX && setRightY && setRightOp) {
        setRightX(sEase * 68);
        setRightY(-sEase * 22);
        setRightOp(wingFade);
      }

      if (setDatumY && setDatumOp) {
        setDatumY(sEase * 28);
        setDatumOp(1 - smoothstep(0.16, 0.64, sEase));
      }

      syncSunHandleToWebGL();
    });
  }, []);

  const updateFromClientPoint = useCallback((clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return;
    const mapped = pointerToSolar(clientX, clientY, svg);
    if (!mapped) return;
    setSolarByElevation(mapped.elevationDeg, mapped.side);
  }, []);

  const handleSvgPointerDown = (e: PointerEvent<SVGSVGElement>) => {
    if (e.pointerType === "touch") {
      const svg = svgRef.current;
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      const sx = ((e.clientX - rect.left) / rect.width) * 920;
      const sy = ((e.clientY - rect.top) / rect.height) * 268;
      if (Math.hypot(sx - pos.x, sy - pos.y) > 76) return;
    }
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromClientPoint(e.clientX, e.clientY);
  };

  const handleSvgPointerMove = (e: PointerEvent<SVGSVGElement>) => {
    if (!draggingRef.current) return;
    updateFromClientPoint(e.clientX, e.clientY);
  };

  const handleSvgPointerUp = (e: PointerEvent<SVGSVGElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<SVGGElement>) => {
    const stepDeg = e.shiftKey ? 10 : 2;
    const stepProg = e.shiftKey ? 0.08 : 0.02;
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setSolarByElevation(solar.elevationDeg + stepDeg);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setSolarByElevation(solar.elevationDeg - stepDeg);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      setSolarByDomeProgress(solar.domeProgress + stepProg);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      setSolarByDomeProgress(solar.domeProgress - stepProg);
    } else if (e.key === "Home") {
      e.preventDefault();
      resetSolarToNow();
    }
  };

  return (
    <div className="atlas-wrap relative flex flex-1 flex-col justify-between py-2 md:py-4">
      {/* Top poetic intro + live interactive solar arc (z-20 above foreground mist) */}
      <div className="atlas-grid relative z-20 items-start gap-y-4" data-hero-enter="">
        <div className="col-span-12 [text-shadow:0_1px_14px_rgba(8,12,21,0.58)] md:col-span-5">
          <p className="atlas-mono text-[var(--color-brass-sky)]">
            {site.issue} · A LIVING ALMANAC OF THE SKY
          </p>
          <p className="atlas-mono mt-1 text-[var(--color-cloud-sky)]" aria-live="polite">
            SUN {elevationFormatted} · AM {airMassFormatted} · {solar.phaseLabel.toUpperCase()}
          </p>
        </div>

        <div className="col-span-12 md:col-span-6 md:col-start-7 lg:pr-14">
          <p className="atlas-lede text-sm text-[var(--color-cloud)]/92 [text-shadow:0_1px_16px_rgba(8,12,21,0.45)] sm:text-base">
            This sky follows your hour — live light, drifting clouds, and surface air. Drag the sun
            across the dome or click open sky to stir the wind.
          </p>
          {/* Effortless 1-tap 1.4s cinematic hour morph controls */}
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {SKY_MOMENTS.map((m) => {
              const isActive =
                Math.abs(solar.elevationDeg - m.el) <= 6 &&
                (m.el <= -10 || solar.side === m.side);
              return (
                <Magnetic key={m.label} strength={0.16}>
                  <button
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => animateSolarTo(m.el, m.side, 1.4)}
                    className={`atlas-mono min-h-9 border px-2.5 py-1 text-[9.5px] transition-colors ${
                      isActive
                        ? "border-[var(--color-brass-sky)] bg-[var(--color-vacuum)]/80 text-[var(--color-brass-sky)]"
                        : "border-[var(--color-cloud)]/24 bg-[var(--color-vacuum)]/38 text-[var(--color-cloud)] hover:border-[var(--color-brass-sky)] hover:text-[var(--color-brass-sky)]"
                    }`}
                  >
                    {m.label}
                  </button>
                </Magnetic>
              );
            })}
            {manualOverride ? (
              <Magnetic strength={0.18}>
                <button
                  type="button"
                  onClick={() => resetSolarToNow()}
                  className="atlas-mono min-h-9 border border-[var(--color-brass-sky)] bg-[var(--color-vacuum)]/65 px-3 py-1 text-[9.5px] text-[var(--color-brass-sky)] transition-colors hover:bg-[var(--color-brass-sky)] hover:text-[var(--color-vacuum)]"
                >
                  Return to now
                </button>
              </Magnetic>
            ) : null}
          </div>
        </div>
      </div>

      {/* Center Stage: 4-Layer 3D Depth Sandwich (WebGL Clouds z-0 -> Langit z-10 -> Foreground Mist z-[15] -> Dome & Stickers z-20) */}
      <div className="relative my-auto py-4 md:py-6" data-hero-enter="">
        {/* Plane 1 (Far): Draggable Solar Dome Arc (z-20 so handle stays crisp & draggable) */}
        <div ref={farPlaneRef} className="relative z-20 mx-auto max-w-3xl will-change-transform">
          <svg
            ref={svgRef}
            className="block h-auto w-full cursor-grab select-none overflow-visible [filter:drop-shadow(0_1px_6px_rgba(8,12,24,0.48))] active:cursor-grabbing"
            viewBox="0 0 920 268"
            preserveAspectRatio="xMidYMid meet"
            onPointerDown={handleSvgPointerDown}
            onPointerMove={handleSvgPointerMove}
            onPointerUp={handleSvgPointerUp}
            onPointerCancel={handleSvgPointerUp}
          >
            <path
              d={`M ${CX - RX} ${CY} A ${RX} ${RY} 0 0 1 ${CX + RX} ${CY}`}
              fill="none"
              stroke="var(--color-brass-sky)"
              strokeWidth="1.05"
              opacity="0.52"
            />
            <path
              d={`M ${CX - RX} ${CY} A ${RX} ${RY} 0 0 0 ${(CX + RX * Math.cos(Math.PI + TWILIGHT_SPAN_RAD)).toFixed(1)} ${(CY - RY * Math.sin(Math.PI + TWILIGHT_SPAN_RAD)).toFixed(1)}`}
              fill="none"
              stroke="var(--color-cloud-sky)"
              strokeWidth="0.9"
              strokeDasharray="3 4"
              opacity="0.38"
            />
            <path
              d={`M ${CX + RX} ${CY} A ${RX} ${RY} 0 0 1 ${(CX + RX * Math.cos(-TWILIGHT_SPAN_RAD)).toFixed(1)} ${(CY - RY * Math.sin(-TWILIGHT_SPAN_RAD)).toFixed(1)}`}
              fill="none"
              stroke="var(--color-cloud-sky)"
              strokeWidth="0.9"
              strokeDasharray="3 4"
              opacity="0.38"
            />
            <line
              x1={CX}
              y1="26"
              x2={CX}
              y2={CY}
              stroke="var(--color-cloud)"
              strokeWidth="0.7"
              strokeDasharray="2 5"
              opacity="0.2"
            />
            <line
              x1={CX}
              y1={CY}
              x2={pos.x.toFixed(1)}
              y2={pos.y.toFixed(1)}
              stroke="var(--color-brass-sky)"
              strokeWidth="0.95"
              strokeDasharray="3 5"
              opacity="0.52"
            />

            {[
              { deg: "0° E", x: 80, y: 216, lx: 56, ly: 212 },
              { deg: "30°", x: 131, y: 123, lx: 105, ly: 114 },
              { deg: "60°", x: 270, y: 55, lx: 256, ly: 40 },
              { deg: "90° ZENITH", x: 460, y: 30, lx: 460, ly: 15 },
              { deg: "60°", x: 650, y: 55, lx: 664, ly: 40 },
              { deg: "30°", x: 789, y: 123, lx: 815, ly: 114 },
              { deg: "0° W", x: 840, y: 216, lx: 864, ly: 212 },
            ].map((tick) => (
              <g key={`${tick.deg}-${tick.x}`} aria-hidden="true">
                <circle cx={tick.x} cy={tick.y} r="1.9" fill="var(--color-brass-sky)" opacity="0.72" />
                <text
                  x={tick.lx}
                  y={tick.ly}
                  textAnchor="middle"
                  fill="var(--color-cloud-sky)"
                  fontSize="9.5"
                  letterSpacing="1.4"
                  fontFamily="var(--font-mono)"
                >
                  {tick.deg}
                </text>
              </g>
            ))}

            <g
              transform={`translate(${pos.x.toFixed(1)} ${pos.y.toFixed(1)})`}
              role="slider"
              tabIndex={0}
              aria-label="Sun position across the sky dome"
              aria-valuemin={-18}
              aria-valuemax={90}
              aria-valuenow={Math.round(solar.elevationDeg)}
              aria-valuetext={`${solar.elevationDeg.toFixed(1)} degrees, ${solar.phaseLabel}, air mass ${airMassFormatted}`}
              onKeyDown={handleKeyDown}
              style={{ touchAction: "none" }}
              className="solar-handle cursor-grab active:cursor-grabbing"
            >
              <circle r="36" fill="transparent" />
              <circle
                className="solar-focus-ring"
                r="26"
                fill="none"
                stroke="var(--color-cloud)"
                strokeWidth="1.5"
                strokeDasharray="4 3"
                opacity="0"
              />
              <circle r="20" fill="none" stroke="var(--color-brass-sky)" strokeWidth="1.2" opacity="0.9" />
              <circle r="7" fill={solar.palette.sunDisc} stroke="var(--color-vacuum)" strokeWidth="1" />
              <line x1="-28" y1="0" x2="-12" y2="0" stroke="var(--color-brass-sky)" strokeWidth="1" />
              <line x1="12" y1="0" x2="28" y2="0" stroke="var(--color-brass-sky)" strokeWidth="1" />
              <line x1="0" y1="-28" x2="0" y2="-12" stroke="var(--color-brass-sky)" strokeWidth="1" />
              <line x1="0" y1="12" x2="0" y2="28" stroke="var(--color-brass-sky)" strokeWidth="1" />
            </g>
          </svg>
        </div>

        {/* Plane 2 (Mid) & Plane 3 (Near): Monumental "Langit" suspended above live 3D WebGL Sea of Clouds */}
        <div className="relative -mt-8 flex flex-col items-center justify-center md:-mt-16">
          {/* Plane 3 (Near): Tactile throwable sky collectibles with deeper 3D parallax + reversible scroll-parting wings */}
          <div ref={nearPlaneRef} className="pointer-events-none absolute inset-0 z-20 will-change-transform">
            <div ref={leftWingRef} className="pointer-events-none absolute inset-0 will-change-transform">
              <SkySticker
                className="pointer-events-auto top-[4%] left-[4%] hidden md:block lg:left-[12%]"
                size="clamp(4.8rem, 7.6vw, 6.8rem)"
                rotate={-11}
                bob={6.2}
                label="Draggable Nº 02 Langit almanac seal"
              >
                <AlmanacSeal />
              </SkySticker>
            </div>

            <div ref={rightWingRef} className="pointer-events-none absolute inset-0 will-change-transform">
              <SkySticker
                className="pointer-events-auto -top-6 right-[5%] hidden md:block lg:right-[13%]"
                size="clamp(4.4rem, 7vw, 6.2rem)"
                rotate={9}
                bob={5.4}
                label="Draggable celestial sun and moon disc"
              >
                <SkyOrbSticker />
              </SkySticker>

              <SkySticker
                className="pointer-events-auto -bottom-6 right-[3%] hidden lg:block lg:right-[8%]"
                size="clamp(8.5rem, 12.5vw, 11.4rem)"
                rotate={-5}
                bob={7.2}
                label="Draggable live meteorological sounding ticket"
              >
                <WeatherTicket />
              </SkySticker>
            </div>
          </div>

          <h1
            ref={midPlaneRef}
            className="atlas-display relative z-10 select-none text-center text-[clamp(5.2rem,17.5vw,16rem)] leading-[0.84] tracking-[-0.04em] text-[var(--color-cloud)] will-change-transform [text-shadow:0_12px_44px_rgba(10,16,32,0.58),0_2px_12px_rgba(10,16,32,0.32)]"
            style={headingStyle}
          >
            {site.name}
          </h1>
        </div>
      </div>

      {/* Borderless open-air live surface datum strip along the lower horizon (z-20 crisp WCAG AAA) */}
      <div
        ref={datumRef}
        className="relative z-20 mt-4 flex flex-wrap items-end justify-between gap-x-8 gap-y-5 border-t border-[var(--color-cloud)]/22 pt-5 text-[var(--color-cloud)] will-change-transform [text-shadow:0_1px_16px_rgba(8,12,21,0.65)]"
        data-hero-enter=""
      >
        <dl className="flex flex-wrap items-baseline gap-x-8 gap-y-4">
          <div>
            <dt className="atlas-mono text-[9.5px] text-[var(--color-cloud-sky)]">
              Local · {station.name}
            </dt>
            <dd className="atlas-display mt-0.5 text-2xl tabular-nums">{clockLabel}</dd>
          </div>
          <div>
            <dt className="atlas-mono text-[9.5px] text-[var(--color-cloud-sky)]">Temperature</dt>
            <dd className="atlas-display mt-0.5 text-2xl tabular-nums">
              {weather.data.temperatureC.toFixed(1)} °C
            </dd>
          </div>
          <div>
            <dt className="atlas-mono text-[9.5px] text-[var(--color-cloud-sky)]">Barometer</dt>
            <dd className="atlas-display mt-0.5 text-2xl tabular-nums">
              {weather.data.pressureHpa.toFixed(1)} hPa
            </dd>
          </div>
          <div>
            <dt className="atlas-mono text-[9.5px] text-[var(--color-cloud-sky)]">Wind 10 m</dt>
            <dd className="atlas-display mt-0.5 text-2xl tabular-nums">
              {weather.data.windKmh.toFixed(0)} km/h {weather.data.windCardinal}
            </dd>
          </div>
        </dl>

        <div className="flex flex-col items-end text-right">
          <span className="atlas-mono text-[9.5px] text-[var(--color-cloud-sky)]" aria-live="polite">
            {weather.sourceLabel} · {now.dragHint}
          </span>
          <span className="atlas-mono mt-1 text-[var(--color-brass-sky)]">{now.scrollCue} ↓</span>
        </div>
      </div>
    </div>
  );
}

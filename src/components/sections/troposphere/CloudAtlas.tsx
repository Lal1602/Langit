"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { troposphere, type CloudGenus } from "@/content/copy";
import { env } from "@/lib/env";
import { atmosphereAt } from "@/lib/isa";
import { clamp, lerp, smoothstep } from "@/lib/math";
import { addTick } from "@/lib/ticker";

const TIERS = [
  { band: "High" as const, heading: "High Clouds · Ice Crystals", altitude: "6 – 13 km" },
  { band: "Middle" as const, heading: "Middle Clouds · Supercooled Water", altitude: "2 – 7 km" },
  { band: "Low" as const, heading: "Low Clouds · Boundary Moisture", altitude: "0 – 2 km" },
] as const;

interface GenusPhysics {
  minKm: number;
  maxKm: number;
  phase: string;
  optical: string;
  suggestedThermal?: number;
}

const GENUS_PHYSICS: Record<string, GenusPhysics> = {
  Ci: {
    minKm: 6.5,
    maxKm: 12.0,
    phase: "Pure hexagonal ice crystals",
    optical: "Silky jet-stream filaments · optical corona & parhelia",
  },
  Cc: {
    minKm: 6.0,
    maxKm: 11.5,
    phase: "Ice crystals & brief supercooled droplets",
    optical: "Rippled mackerel sky · upper-level gravity waves",
  },
  Cs: {
    minKm: 6.0,
    maxKm: 11.5,
    phase: "Fine hexagonal ice crystal veil",
    optical: "22° solar & lunar refraction halo",
  },
  Ac: {
    minKm: 2.2,
    maxKm: 6.8,
    phase: "Supercooled liquid droplets (with sparse ice)",
    optical: "Mid-level wavelets & castellanus pre-storm instability",
  },
  As: {
    minKm: 2.0,
    maxKm: 6.0,
    phase: "Mixed supercooled water & ice",
    optical: "Diffused frosted-glass sunlight · no sharp ground shadows",
  },
  Ns: {
    minKm: 0.6,
    maxKm: 4.0,
    phase: "Deep water droplets & snow aloft",
    optical: "Opaque rain sheet · obscures solar disc completely",
  },
  Sc: {
    minKm: 0.5,
    maxKm: 2.2,
    phase: "Warm boundary-layer water droplets",
    optical: "Honeycomb marine rolls capping cool surface air",
  },
  St: {
    minKm: 0.1,
    maxKm: 0.9,
    phase: "Fine liquid droplets (lifted fog)",
    optical: "Even grey canopy · light drizzle or mist",
  },
  Cu: {
    minKm: 0.9,
    maxKm: 2.8,
    phase: "Condensing warm water droplets",
    optical: "Sharp flat dew-point base · sunlit cream crowns",
    suggestedThermal: 18,
  },
  Cb: {
    minKm: 0.9,
    maxKm: 11.2,
    phase: "Liquid base → supercooled core → glaciated ice anvil",
    optical: "Vertical tower flattened horizontally against the 11 km tropopause",
    suggestedThermal: 94,
  },
};

const THERMAL_PRESETS = [
  { id: "fair", label: "Fair Cu", meta: "2.4 km", value: 18 },
  { id: "congestus", label: "Congestus", meta: "6.4 km", value: 52 },
  { id: "tower", label: "Storm Cell", meta: "9.8 km", value: 78 },
  { id: "anvil", label: "Anvil Lid", meta: "11.2 km", value: 96 },
] as const;

/** Maps thermal energy [0..100] to physical convective cloud-top altitude (km) hitting the 11 km lid. */
function cloudTopKmForThermal(thermalPct: number): number {
  const t = clamp(thermalPct / 100, 0, 1);
  if (t < 0.78) {
    const u = t / 0.78;
    return 1.6 + Math.pow(u, 0.92) * 8.6;
  }
  const lid = (t - 0.78) / 0.22;
  return 10.2 + (1 - Math.pow(1 - lid, 2.2)) * 1.05;
}

function convectiveStageForThermal(thermalPct: number): {
  title: string;
  note: string;
} {
  if (thermalPct < 32) {
    return {
      title: "Cumulus humilis · Fair weather",
      note: "Gentle solar heating lifts boundary-layer moisture just past its 1 km condensation level.",
    };
  }
  if (thermalPct < 64) {
    return {
      title: "Cumulus congestus · Towering updraft",
      note: "Buoyant thermals push cauliflower turrets into freezing mid-troposphere air (−20 °C).",
    };
  }
  if (thermalPct < 82) {
    return {
      title: "Cumulonimbus calvus · Deep convection",
      note: "Upper droplets glaciate into ice crystals as the storm climbs past Mount Everest (8.8 km).",
    };
  }
  return {
    title: "Cumulonimbus incus · Tropopause lid reached",
    note: "Vertical buoyancy hits the −56.5 °C thermal inversion at 11 km and shears sideways into an icy anvil.",
  };
}

/** Maps altitude in km (0..12) to normalized vertical fraction inside the stage [0=top, 1=bottom]. */
function kmToFraction(km: number): number {
  const topPad = 0.085;
  const bottomPad = 0.935;
  return lerp(bottomPad, topPad, clamp(km / 12, 0, 1));
}

// Precomputed deterministic 64x64 tileable noise lattice for real-time 3D volumetric FBM cloud shading.
const NOISE_SIZE = 64;
const NOISE_MASK = NOISE_SIZE - 1;
const NOISE_TABLE = (() => {
  const arr = new Float32Array(NOISE_SIZE * NOISE_SIZE);
  let seed = 184619;
  for (let i = 0; i < arr.length; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    arr[i] = (seed >>> 8) / 16777216;
  }
  return arr;
})();

function valueNoise2D(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const x0 = xi & NOISE_MASK;
  const x1 = (xi + 1) & NOISE_MASK;
  const y0 = (yi & NOISE_MASK) * NOISE_SIZE;
  const y1 = ((yi + 1) & NOISE_MASK) * NOISE_SIZE;

  const n00 = NOISE_TABLE[y0 + x0];
  const n10 = NOISE_TABLE[y0 + x1];
  const n01 = NOISE_TABLE[y1 + x0];
  const n11 = NOISE_TABLE[y1 + x1];
  return (n00 + (n10 - n00) * u) * (1 - v) + (n01 + (n11 - n01) * u) * v;
}

/** Domain-warped billowing FBM producing organic 3D cauliflower cumulus crowns & fibrous anvils. */
function billowFbm(x: number, y: number, octaves: number): number {
  const w0 = valueNoise2D(x * 0.65 + 4.3, y * 0.65 + 1.9);
  const w1 = valueNoise2D(x * 0.65 + 11.7, y * 0.65 + 7.2);
  let px = x + (w0 - 0.5) * 0.68;
  let py = y + (w1 - 0.5) * 0.68;

  let val = 0;
  let amp = 0.54;
  let norm = 0;
  for (let o = 0; o < octaves; o++) {
    const n = valueNoise2D(px, py);
    const billow = 1 - Math.abs(n * 2 - 1);
    val += (n * 0.52 + billow * 0.48) * amp;
    norm += amp;
    px = px * 2.04 + 13.1;
    py = py * 2.04 + 7.7;
    amp *= 0.5;
  }
  return val / norm;
}

/** Evaluates continuous 3D volumetric Cumulus -> Cumulonimbus Incus cloud density in [0, 1]. */
function sampleCloudDensity(
  nx: number,
  ny: number,
  towerX: number,
  tNorm: number,
  yBase: number,
  yTop: number,
  yTropo: number,
  anvilFactor: number,
  motion: number,
  fast: boolean,
): number {
  const topBound = Math.min(yTop, yTropo) - 0.085;
  if (ny > yBase + 0.012 || ny < topBound) return 0;

  const colH = Math.max(0.085, yBase - yTop);
  const hFrac = clamp((yBase - ny) / colH, 0, 1.15);

  // Crisp flat dew-point condensation deck at 1.05 km, 11 km tropopause lid & soft right frame fade
  const baseMask = smoothstep(yBase + 0.008, yBase - 0.024, ny);
  if (baseMask <= 0.002) return 0;
  const lidY = anvilFactor > 0.04 ? lerp(yTop - 0.04, yTropo - 0.012, anvilFactor) : yTop - 0.042;
  const lidMask = smoothstep(lidY - 0.022, lidY + 0.024, ny);
  if (lidMask <= 0.002) return 0;
  const rightMask = smoothstep(0.992, 0.905, nx);
  if (rightMask <= 0.002) return 0;

  // Asymmetric convective updraft column leaning gently downwind with altitude
  const cx =
    towerX + Math.pow(clamp(hFrac, 0, 1), 1.38) * 0.052 + Math.sin(hFrac * 5.2 + 0.4) * 0.018;
  const baseFooting = Math.exp(-hFrac * 4.8) * lerp(0.09, 0.125, tNorm);
  const trunkW = lerp(0.125, 0.165, tNorm) * lerp(1.0, 0.56, clamp(hFrac, 0, 1)) + baseFooting;
  const topCap = smoothstep(1.06, 0.68, hFrac);

  const dxCol = Math.abs(nx - cx) / Math.max(0.04, trunkW);
  let envelope = Math.max(0, 1 - dxCol * dxCol) * (0.28 + 0.72 * topCap);

  // Sculpted asymmetric cauliflower turrets (every factor strictly clamped >= 0 — zero negative*negative spikes!)
  const addTurret = (tx: number, ty: number, rx: number, ry: number, weight = 1) => {
    const d = Math.hypot((nx - tx) / Math.max(0.02, rx), (ny - ty) / Math.max(0.02, ry));
    if (d < 1.0) {
      envelope = Math.max(envelope, (1 - d * d) * weight);
    }
  };

  addTurret(towerX - trunkW * 0.58, yBase - colH * 0.3, lerp(0.095, 0.115, tNorm), Math.max(0.05, colH * 0.32), 0.96);
  addTurret(towerX + trunkW * 0.54, yBase - colH * 0.22, lerp(0.09, 0.11, tNorm), Math.max(0.045, colH * 0.26), 0.92);
  addTurret(cx - 0.055, yBase - colH * 0.58, lerp(0.085, 0.105, tNorm), Math.max(0.045, colH * 0.26), 0.95);
  addTurret(cx + 0.045, yBase - colH * 0.68, lerp(0.08, 0.1, tNorm), Math.max(0.045, colH * 0.24), 0.9);
  addTurret(cx - 0.025, yTop + colH * 0.2, lerp(0.085, 0.11, tNorm), Math.max(0.045, colH * 0.22), 0.98);

  // Downwind-sheared glaciated Cumulonimbus Incus anvil flattening cleanly under 11 km
  if (anvilFactor > 0.01) {
    const anvilY = Math.max(yTropo + 0.024, yTop + 0.024);
    const dxAnv = nx - (towerX + 0.045);
    const reach = dxAnv >= 0 ? 0.34 * anvilFactor : 0.22 * anvilFactor;
    const uAnv = Math.abs(dxAnv) / Math.max(0.03, reach);
    if (uAnv < 1.0) {
      const anvHalfH = lerp(0.068, 0.02, uAnv) * (0.55 + 0.45 * anvilFactor);
      const dyAnv = Math.abs(ny - anvilY) / Math.max(0.012, anvHalfH);
      if (dyAnv < 1.0) {
        const anvShape = (1 - uAnv * uAnv) * (1 - dyAnv * dyAnv) * anvilFactor * 1.12;
        envelope = Math.max(envelope, anvShape);
      }
    }

    if (anvilFactor > 0.42) {
      addTurret(towerX + 0.032, yTropo + 0.01, 0.072, 0.032, (anvilFactor - 0.36) * 1.3);
    }
  }

  if (envelope <= 0.001) return 0;

  const inAnvil = anvilFactor * smoothstep(yTropo + 0.14, yTropo + 0.02, ny);
  const sx = lerp(9.2, 4.2, inAnvil);
  const sy = lerp(8.8, 15.0, inAnvil);
  const boilY = motion * 0.13 * (1 - inAnvil * 0.72);
  const driftX = -motion * 0.08 * inAnvil;

  const turb = billowFbm(nx * sx + driftX + 3.1, ny * sy + boilY + 1.7, fast ? 2 : 4);
  // Keep density softly modulated (never saturated flat 1.0 plateau) so internal 3D cauliflower relief shines!
  const carved = envelope * 1.18 + (turb - 0.5) * lerp(0.92, 0.66, inAnvil) - 0.14;
  return clamp(carved, 0, 1) * baseMask * lidMask * rightMask;
}

/** Soft feathered atmospheric wisp (alpha drops cleanly to 0 at rim — zero hard oval edges). */
function drawSoftWisp(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  rgbaInner: string,
  rgbaMid: string,
  rgbaOuter: string,
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, ry / Math.max(1, rx));
  const grad = ctx.createRadialGradient(0, -rx * 0.15, rx * 0.05, 0, 0, rx);
  grad.addColorStop(0, rgbaInner);
  grad.addColorStop(0.55, rgbaMid);
  grad.addColorStop(1, rgbaOuter);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Fig. 1 — Interactive Tropospheric Column (0 → 12 km), Thermal Anvil Simulation,
 * and WMO 10-Genus Cloud Atlas.
 * Renders the growing Cumulus -> Cumulonimbus Incus storm using a true domain-warped
 * FBM volumetric density field with directional Beer-Lambert sunlight self-shadowing
 * alongside curated L3 plates (Everest 8,849 m, airliner 11 km, Cirrus ice wisps).
 */
export function CloudAtlas() {
  const [thermal, setThermal] = useState(74);
  const [selectedCode, setSelectedCode] = useState<string>("Cb");

  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const draggingRef = useRef(false);
  const inViewRef = useRef(true);
  const stateRef = useRef({ thermal: 74, selectedCode: "Cb", displayThermal: 74 });

  useEffect(() => {
    stateRef.current.thermal = thermal;
    stateRef.current.selectedCode = selectedCode;
  }, [thermal, selectedCode]);

  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Compact offscreen volumetric ImageData buffer smoothly upsampled onto the HiDPI stage
    // for photo-smooth sculpted 3D FBM cumulus billows & glaciated ice anvil at 60 FPS.
    const VOL_W = 200;
    const VOL_H = 176;
    const volCanvas = document.createElement("canvas");
    volCanvas.width = VOL_W;
    volCanvas.height = VOL_H;
    const vctx = volCanvas.getContext("2d");
    if (!vctx) return;
    const volImage = vctx.createImageData(VOL_W, VOL_H);
    const volData = volImage.data;

    let cssW = stage.clientWidth || 560;
    let cssH = stage.clientHeight || 480;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      cssW = Math.max(260, stage.clientWidth);
      cssH = Math.max(320, stage.clientHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(stage);

    const io = new IntersectionObserver(
      (entries) => {
        inViewRef.current = entries[0]?.isIntersecting ?? true;
      },
      { rootMargin: "120px 0px" },
    );
    io.observe(stage);

    let lastVolTime = -1;
    let lastVolThermal = -1;

    const rasterizeVolumetricCloud = (
      tNorm: number,
      topKm: number,
      anvilFactor: number,
      motion: number,
    ) => {
      const towerX = 0.62;
      const yBase = kmToFraction(1.05);
      const yTop = kmToFraction(topKm);
      const yTropo = kmToFraction(11.0);
      const colH = Math.max(0.085, yBase - yTop);

      // Upper-left sunlight marching vector for physical Beer-Lambert volumetric self-shadowing
      const lx = -0.032;
      const ly = -0.028;

      for (let py = 0; py < VOL_H; py++) {
        const ny = (py + 0.5) / VOL_H;
        const rowOff = py * VOL_W * 4;

        // Skip rows completely above storm top or below condensation floor
        if (ny > yBase + 0.015 || ny < Math.min(yTop, yTropo) - 0.09) {
          volData.fill(0, rowOff, rowOff + VOL_W * 4);
          continue;
        }

        const hAmb = clamp((yBase - ny) / colH, 0, 1);
        const baseDark = smoothstep(yBase - 0.1, yBase - 0.008, ny);
        const inAnvil = anvilFactor * smoothstep(yTropo + 0.14, yTropo + 0.02, ny);
        const sx = lerp(9.2, 4.2, inAnvil);
        const sy = lerp(8.8, 15.0, inAnvil);
        const boilY = motion * 0.13 * (1 - inAnvil * 0.72);
        const driftX = -motion * 0.08 * inAnvil;

        for (let px = 0; px < VOL_W; px++) {
          const idx = rowOff + px * 4;
          const nx = (px + 0.5) / VOL_W;

          // Tight horizontal skip outside possible cloud + anvil footprint
          if (nx < 0.24) {
            volData[idx + 3] = 0;
            continue;
          }

          const d = sampleCloudDensity(
            nx,
            ny,
            towerX,
            tNorm,
            yBase,
            yTop,
            yTropo,
            anvilFactor,
            motion,
            false,
          );
          if (d <= 0.03) {
            volData[idx + 3] = 0;
            continue;
          }

          // 2-step directional Beer-Lambert sunlight transmittance + 3D cauliflower surface bump relief
          const d1 = sampleCloudDensity(
            nx + lx,
            ny + ly,
            towerX,
            tNorm,
            yBase,
            yTop,
            yTropo,
            anvilFactor,
            motion,
            true,
          );
          const d2 = sampleCloudDensity(
            nx + lx * 2.4,
            ny + ly * 2.4,
            towerX,
            tNorm,
            yBase,
            yTop,
            yTropo,
            anvilFactor,
            motion,
            true,
          );

          const tNow = billowFbm(nx * sx + driftX + 3.1, ny * sy + boilY + 1.7, 2);
          const tSun = billowFbm((nx - 0.024) * sx + driftX + 3.1, (ny - 0.024) * sy + boilY + 1.7, 2);
          const bumpRelief = clamp(0.5 + (tNow - tSun) * 3.4, 0.08, 1.0);

          const opticalDepth = d1 * 0.54 + d2 * 0.46;
          const beer = Math.exp(-opticalDepth * 2.35);
          const powder = 0.74 + 0.26 * (1 - Math.exp(-d * 4.2));
          const sunBias = clamp((towerX + 0.2 - nx) * 0.48, -0.14, 0.16);
          let lit = clamp(
            beer * powder * (0.48 + 0.42 * hAmb) + bumpRelief * 0.26 + hAmb * 0.14 + sunBias,
            0,
            1,
          );
          lit *= 1 - baseDark * 0.52;

          // 3-stop mineral atmospheric lighting: cool indigo rain shadow -> misty pearl -> warm sunlit cream
          let r: number;
          let g: number;
          let b: number;
          if (lit < 0.5) {
            const u = lit / 0.5;
            r = lerp(42, 168, u);
            g = lerp(63, 188, u);
            b = lerp(92, 210, u);
          } else {
            const u = (lit - 0.5) / 0.5;
            r = lerp(168, lerp(251, 241, inAnvil), u);
            g = lerp(188, lerp(248, 246, inAnvil), u);
            b = lerp(210, lerp(240, 250, inAnvil), u);
          }

          const alpha = smoothstep(0.03, 0.36, d) * 0.96;
          volData[idx] = Math.round(r);
          volData[idx + 1] = Math.round(g);
          volData[idx + 2] = Math.round(b);
          volData[idx + 3] = Math.round(alpha * 255);
        }
      }

      vctx.putImageData(volImage, 0, 0);
    };

    const drawFrame = (time: number) => {
      const s = stateRef.current;
      if (env.reduced) {
        s.displayThermal = s.thermal;
      } else {
        s.displayThermal += (s.thermal - s.displayThermal) * 0.14;
      }

      const tNorm = clamp(s.displayThermal / 100, 0, 1);
      const topKm = cloudTopKmForThermal(s.displayThermal);
      const baseKm = 1.05;
      const yKm = (km: number) => kmToFraction(km) * cssH;

      const yGround = yKm(0);
      const yBase = yKm(baseKm);
      const yTop = yKm(topKm);
      const yTropo = yKm(11.0);
      const anvilFactor = smoothstep(0.66, 0.95, tNorm);
      const towerX = cssW * 0.62;
      const baseHalfW = cssW * lerp(0.15, 0.22, tNorm);
      const motion = env.reduced ? 0 : time;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);

      // 1. Soft feathered Altocumulus / mid-layer strata
      const midHighlight = s.selectedCode === "Ac" || s.selectedCode === "As";
      const midAlpha = midHighlight ? 0.5 : 0.18;
      const acDrift = (motion * 5.5) % (cssW * 0.34);
      for (let i = 0; i < 6; i++) {
        const px = cssW * 0.14 + ((i * cssW * 0.15 + acDrift) % (cssW * 0.72));
        const py = yKm(4.2 + (i % 2) * 0.55);
        drawSoftWisp(
          ctx,
          px,
          py,
          44 + (i % 3) * 12,
          10 + (i % 2) * 3,
          `rgba(236, 240, 244, ${(midAlpha * 0.95).toFixed(2)})`,
          `rgba(164, 184, 206, ${(midAlpha * 0.45).toFixed(2)})`,
          "rgba(110, 134, 161, 0)",
        );
      }

      // 2. Soft low-level stratiform band when St / Sc / Ns is spotlighted
      if (s.selectedCode === "St" || s.selectedCode === "Sc" || s.selectedCode === "Ns") {
        const yBand = yKm(s.selectedCode === "St" ? 0.5 : s.selectedCode === "Sc" ? 1.4 : 2.1);
        for (let i = 0; i < 6; i++) {
          const px = cssW * 0.16 + i * cssW * 0.13;
          drawSoftWisp(
            ctx,
            px,
            yBand,
            cssW * 0.12,
            s.selectedCode === "Ns" ? 30 : 14,
            s.selectedCode === "Ns" ? "rgba(155, 174, 194, 0.5)" : "rgba(220, 229, 236, 0.48)",
            "rgba(110, 132, 156, 0.24)",
            "rgba(74, 96, 120, 0)",
          );
        }
      }

      // 3. Rising warm surface thermal streamlines (0 km -> condensation base)
      const streamCount = 5;
      const streamStrength = 0.25 + tNorm * 0.75;
      ctx.save();
      for (let i = 0; i < streamCount; i++) {
        const offsetNorm = (i / (streamCount - 1) - 0.5) * 2;
        const sx = towerX + offsetNorm * (cssW * 0.11);
        const phase = (motion * (0.42 + tNorm * 0.85) + i * 0.37) % 1;
        const yStart = yGround - 3;
        const yEnd = yBase + 4;
        const segY = lerp(yStart, yEnd, phase);

        ctx.strokeStyle = `rgba(226, 203, 146, ${(0.16 + streamStrength * 0.24).toFixed(2)})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(sx, yStart);
        ctx.bezierCurveTo(
          sx + Math.sin(motion * 1.2 + i) * 6,
          lerp(yStart, yEnd, 0.35),
          sx - Math.sin(motion * 1.2 + i) * 6,
          lerp(yStart, yEnd, 0.72),
          towerX + offsetNorm * (cssW * 0.055),
          yEnd,
        );
        ctx.stroke();

        ctx.fillStyle = `rgba(226, 203, 146, ${(0.42 + streamStrength * 0.45).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(
          lerp(sx, towerX + offsetNorm * (cssW * 0.055), phase),
          segY,
          1.7 + tNorm * 1.0,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
      ctx.restore();

      // 4. True FBM Volumetric 3D Sculpted Cloud (re-rasterized smoothly when thermal moves or at ~20 Hz)
      const thermalChanged = Math.abs(s.displayThermal - lastVolThermal) > 0.08;
      if (lastVolTime < 0 || thermalChanged || time - lastVolTime >= 0.05) {
        lastVolTime = time;
        lastVolThermal = s.displayThermal;
        rasterizeVolumetricCloud(tNorm, topKm, anvilFactor, motion);
      }

      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(volCanvas, 0, 0, cssW, cssH);
      ctx.restore();

      // 5. Delicate downwind ice-shear wisps trailing past the right tip of the glaciated anvil
      if (anvilFactor > 0.15) {
        const anvilY = Math.max(yTropo + 5, yTop + 6);
        const rightReach = cssW * 0.285 * anvilFactor;
        ctx.save();
        for (let f = 0; f < 4; f++) {
          const streamOffset = ((motion * 16 + f * 24) % 96) / 96;
          const fx = towerX + lerp(rightReach * 0.45, rightReach * 1.18, streamOffset);
          const fy = anvilY + f * 4.5;
          ctx.strokeStyle = `rgba(247, 245, 240, ${((1 - streamOffset) * 0.48 * anvilFactor).toFixed(2)})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(fx, fy);
          ctx.lineTo(fx + 22 * anvilFactor, fy + 0.6);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 6. Crisp dew-point condensation base hairline
      ctx.save();
      ctx.strokeStyle = "rgba(22, 33, 44, 0.42)";
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(towerX - baseHalfW * 0.94, yBase + 0.5);
      ctx.lineTo(towerX + baseHalfW * 0.94, yBase + 0.5);
      ctx.stroke();
      ctx.restore();
    };

    drawFrame(0);

    let lastReducedKey = "";
    const off = addTick((time) => {
      if (!inViewRef.current) return;
      if (env.reduced) {
        const key = `${stateRef.current.thermal}:${stateRef.current.selectedCode}:${cssW}x${cssH}`;
        if (key !== lastReducedKey) {
          lastReducedKey = key;
          drawFrame(0);
        }
        return;
      }
      drawFrame(time);
    });

    return () => {
      off();
      ro.disconnect();
      io.disconnect();
    };
  }, []);

  const updateThermalFromPointer = (clientY: number) => {
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const frac = clamp((clientY - rect.top) / Math.max(1, rect.height), 0.085, 0.91);
    const km = lerp(12, 0, clamp((frac - 0.085) / 0.85, 0, 1));
    const pct = Math.round(clamp(((km - 1.6) / 9.65) * 100, 0, 100));
    setThermal(pct);
  };

  const handleStagePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateThermalFromPointer(e.clientY);
  };

  const handleStagePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    updateThermalFromPointer(e.clientY);
  };

  const handleStagePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleStageKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowUp" || e.key === "ArrowRight") {
      e.preventDefault();
      setThermal((prev) => clamp(prev + 6, 0, 100));
    } else if (e.key === "ArrowDown" || e.key === "ArrowLeft") {
      e.preventDefault();
      setThermal((prev) => clamp(prev - 6, 0, 100));
    } else if (e.key === "Home") {
      e.preventDefault();
      setThermal(18);
    } else if (e.key === "End") {
      e.preventDefault();
      setThermal(96);
    }
  };

  const handleSelectGenus = (genus: CloudGenus) => {
    setSelectedCode(genus.code);
    const phys = GENUS_PHYSICS[genus.code];
    if (phys?.suggestedThermal !== undefined) {
      setThermal(phys.suggestedThermal);
    }
  };

  const cloudTopKm = cloudTopKmForThermal(thermal);
  const topIsa = atmosphereAt(cloudTopKm * 1000);
  const stageMeta = convectiveStageForThermal(thermal);
  const selectedGenus =
    troposphere.atlas.genera.find((g) => g.code === selectedCode) ?? troposphere.atlas.genera[9];
  const selectedPhys = GENUS_PHYSICS[selectedGenus.code] ?? GENUS_PHYSICS.Cb;
  const selectedMidIsa = atmosphereAt(((selectedPhys.minKm + selectedPhys.maxKm) / 2) * 1000);
  const verticalTower = troposphere.atlas.genera.find((g) => g.band === "Vertical");

  const bandTopPct = kmToFraction(selectedPhys.maxKm) * 100;
  const bandBottomPct = kmToFraction(selectedPhys.minKm) * 100;
  const cloudTopPct = kmToFraction(cloudTopKm) * 100;
  const tropoPct = kmToFraction(11.0) * 100;
  const everestPct = kmToFraction(8.849) * 100;
  const groundPct = kmToFraction(0) * 100;
  const cirrusOpacity =
    selectedCode === "Ci" || selectedCode === "Cc" || selectedCode === "Cs"
      ? 0.95
      : 0.42 + smoothstep(65, 95, thermal) * 0.25;

  // `everest-peak.png` is tightly trimmed vertically (0px top/bottom transparent padding)
  // so bottom = 0 km and height = exact 0 -> 8,849 m vertical span across every viewport.
  const everestHeightPct = groundPct - everestPct;
  const everestBottomPct = 100 - groundPct;

  return (
    <div className="atlas-grid mt-12 items-start gap-y-12">
      {/* Left: Sticky Open-Sky 3-Layer Tropospheric Column (no heavy dark box!) */}
      <div className="col-span-12 lg:sticky lg:top-24 lg:col-span-6">
        <div className="border-t border-[var(--color-cloud)]/20 pt-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3">
            <span className="atlas-mono text-[var(--color-brass-sky)]">
              Fig. 1 · Tropospheric Column (0 → 12 km)
            </span>
            <span className="atlas-mono tabular-nums text-[var(--color-cloud-sky)]" aria-live="polite">
              TOP {cloudTopKm.toFixed(1)} KM · {topIsa.tempC.toFixed(1)} °C ·{" "}
              {Math.round(topIsa.pressureHpa)} HPA
            </span>
          </div>

          {/* Interactive open-sky vertical drag stage */}
          <div
            ref={stageRef}
            role="slider"
            tabIndex={0}
            aria-label="Drag vertically to raise surface thermal heating and grow a Cumulus tower to the tropopause lid"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={thermal}
            aria-valuetext={`Cloud top ${cloudTopKm.toFixed(1)} km, ${stageMeta.title}`}
            onPointerDown={handleStagePointerDown}
            onPointerMove={handleStagePointerMove}
            onPointerUp={handleStagePointerUp}
            onPointerCancel={handleStagePointerUp}
            onKeyDown={handleStageKeyDown}
            style={{
              touchAction: "none",
              background:
                "linear-gradient(180deg, rgba(13,27,50,0.34) 0%, rgba(23,49,84,0.16) 45%, rgba(52,94,141,0.18) 100%)",
            }}
            className="relative mt-2 h-[430px] w-full cursor-ns-resize overflow-hidden border-y border-[var(--color-cloud)]/14 select-none sm:h-[490px]"
          >
            {/* Active WMO Genus altitude spotlight band */}
            <div
              aria-hidden="true"
              style={{
                top: `${bandTopPct.toFixed(2)}%`,
                height: `${Math.max(3, bandBottomPct - bandTopPct).toFixed(2)}%`,
              }}
              className="pointer-events-none absolute inset-x-12 border-y border-[var(--color-brass-sky)]/45 bg-[var(--color-brass-sky)]/[0.07] transition-all duration-300"
            >
              <span
                className={`atlas-mono absolute left-2 text-[9px] text-[var(--color-brass-sky)] ${
                  bandTopPct < 18 ? "bottom-1.5" : "top-1"
                }`}
              >
                {selectedGenus.code} · {selectedGenus.name} ({selectedGenus.baseKm})
              </span>
            </div>

            {/* L3 Curated Plate: Cirrus uncinus ice crystals (6.5–12 km) */}
            <Image
              src="/assets/clouds/cirrus.png"
              alt=""
              width={760}
              height={320}
              unoptimized
              aria-hidden="true"
              style={{
                top: `${(kmToFraction(9.9) * 100).toFixed(1)}%`,
                opacity: cirrusOpacity,
              }}
              className="pointer-events-none absolute left-[16%] h-auto w-[46%] -translate-y-1/2 object-contain transition-opacity duration-300"
            />

            {/* L3 Curated Plate: Mount Everest pinned to exact proportional scale (0 -> 8,849 m) */}
            <Image
              src="/assets/landmarks/everest-peak.png"
              alt="Mount Everest scale landmark reaching 8,849 metres"
              width={480}
              height={300}
              unoptimized
              style={{
                bottom: `${everestBottomPct.toFixed(2)}%`,
                height: `${everestHeightPct.toFixed(2)}%`,
              }}
              className="pointer-events-none absolute -left-[12%] w-auto max-w-none object-contain opacity-92 sm:-left-[6%]"
            />

            {/* L3 Curated Plate: Commercial airliner cruising along the 11 km tropopause */}
            <Image
              src="/assets/landmarks/airliner-profile.png"
              alt="Cruising commercial airliner at 11 kilometres"
              width={460}
              height={200}
              unoptimized
              style={{ top: `${(tropoPct - 1.1).toFixed(2)}%` }}
              className="pointer-events-none absolute left-[14%] h-auto w-[19%] max-w-[108px] -translate-y-1/2 object-contain opacity-95"
            />

            {/* L2 Live 2D Canvas: Thermal streamlines + unified gouache Cumulus -> Anvil */}
            <canvas
              ref={canvasRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full"
            />

            {/* L4 Precision Altitude Gridlines & Tropopause Glass Lid */}
            {[12, 11, 8.85, 6, 2, 0].map((km) => {
              const topPct = kmToFraction(km) * 100;
              const isTropo = km === 11;
              const isEverest = km === 8.85;
              const isa = atmosphereAt(km * 1000);
              return (
                <div
                  key={km}
                  aria-hidden="true"
                  style={{ top: `${topPct.toFixed(2)}%` }}
                  className="pointer-events-none absolute inset-x-0 flex -translate-y-1/2 items-center"
                >
                  <span
                    className={`w-12 pr-2 text-right font-mono text-[9.5px] tabular-nums ${
                      isTropo ? "text-[var(--color-brass-sky)]" : "text-[var(--color-cloud-sky)]/85"
                    }`}
                  >
                    {isEverest ? "8.8k" : `${km} km`}
                  </span>
                  <span
                    className={`h-px flex-1 ${
                      isTropo
                        ? "border-t border-dashed border-[var(--color-brass-sky)]/90"
                        : isEverest
                          ? "border-t border-dotted border-[var(--color-cloud-sky)]/45"
                          : "bg-[var(--color-cloud)]/15"
                    }`}
                  />
                  <span
                    className={`w-12 pl-1.5 font-mono text-[9.5px] tabular-nums ${
                      isTropo ? "text-[var(--color-brass-sky)]" : "text-[var(--color-cloud-sky)]/75"
                    }`}
                  >
                    {isa.tempC >= 0 ? `+${Math.round(isa.tempC)}°` : `${Math.round(isa.tempC)}°`}
                  </span>
                </div>
              );
            })}

            {/* Tropopause glass lid callout pinned cleanly above the 12 km band */}
            <span
              aria-hidden="true"
              className="atlas-mono pointer-events-none absolute top-2 right-14 text-[9px] tracking-[0.11em] text-[var(--color-brass-sky)]"
            >
              TROPOPAUSE LID · 11 KM · −56.5 °C
            </span>

            {/* Everest summit callout right beside the 8,849 m peak */}
            <span
              aria-hidden="true"
              style={{ top: `${(everestPct - 3.0).toFixed(2)}%` }}
              className="atlas-mono pointer-events-none absolute left-14 text-[9px] text-[var(--color-cloud-sky)]"
            >
              EVEREST 8,849 M
            </span>

            {/* Dynamic Cloud-Top indicator marker on right edge */}
            <div
              aria-hidden="true"
              style={{ top: `${cloudTopPct.toFixed(2)}%` }}
              className="pointer-events-none absolute right-12 flex -translate-y-1/2 items-center gap-1.5"
            >
              <span className="border border-[var(--color-brass-sky)]/70 bg-[#080C15] px-1.5 py-0.5 font-mono text-[9px] tabular-nums text-[var(--color-brass-sky)]">
                TOP {cloudTopKm.toFixed(1)} KM
              </span>
              <span className="h-1.5 w-1.5 bg-[var(--color-brass-sky)]" />
            </div>
          </div>

          {/* Thermal heating slider + 4 stage presets */}
          <div className="mt-4 border-t border-[var(--color-cloud)]/14 pt-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <label
                htmlFor="troposphere-thermal-slider"
                className="atlas-mono text-[var(--color-brass-sky)]"
              >
                Surface Thermal Heating · +{(thermal * 0.16).toFixed(1)} °C Buoyancy
              </label>
              <span className="atlas-mono tabular-nums text-[var(--color-cloud-sky)]">
                {thermal}%
              </span>
            </div>

            <input
              id="troposphere-thermal-slider"
              type="range"
              min={0}
              max={100}
              step={1}
              value={thermal}
              onChange={(e) => setThermal(Number(e.target.value))}
              className="mt-2.5 h-2 w-full cursor-pointer appearance-none bg-[var(--color-cloud)]/20 accent-[var(--color-brass-sky)]"
            />

            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {THERMAL_PRESETS.map((preset) => {
                const active = Math.abs(thermal - preset.value) <= 6;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setThermal(preset.value)}
                    className={`min-h-11 border px-2.5 py-1.5 text-left transition-colors ${
                      active
                        ? "border-[var(--color-brass-sky)] bg-[var(--color-brass-sky)]/16 text-[var(--color-cloud)]"
                        : "border-[var(--color-cloud)]/18 bg-transparent text-[var(--color-cloud-sky)] hover:border-[var(--color-brass-sky)]/60"
                    }`}
                  >
                    <span className="atlas-mono block text-[10px]">{preset.label}</span>
                    <span className="mt-0.5 block font-mono text-[10px] tabular-nums opacity-80">
                      {preset.meta}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Live convective physics caption */}
            <div className="mt-4 border-l-2 border-[var(--color-brass-sky)]/75 pl-3.5" aria-live="polite">
              <p className="atlas-mono text-[var(--color-brass-sky)]">{stageMeta.title}</p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--color-cloud-sky)]">
                {stageMeta.note}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Right: Spotlight Genus Specimen Plate + Clickable 10-Genus WMO Cloud Atlas */}
      <div className="col-span-12 lg:col-span-6">
        {/* Selected WMO genus open-sky readout */}
        <div
          className="mb-8 border-y border-[var(--color-brass-sky)]/45 py-5"
          aria-live="polite"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--color-cloud)]/14 pb-2.5">
            <span className="atlas-mono text-[var(--color-brass-sky)]">
              SELECTED WMO GENUS · {selectedGenus.code} ({selectedGenus.band.toUpperCase()})
            </span>
            <span className="atlas-mono tabular-nums text-[var(--color-cloud-sky)]">
              {selectedGenus.baseKm}
            </span>
          </div>

          <div className="mt-3 flex flex-wrap items-baseline justify-between gap-3">
            <h4 className="atlas-display text-3xl text-[var(--color-cloud)]">{selectedGenus.name}</h4>
            <span className="font-mono text-xs tabular-nums text-[var(--color-brass-sky)]">
              ISA MID · {selectedMidIsa.tempC.toFixed(1)} °C · {Math.round(selectedMidIsa.pressureHpa)}{" "}
              hPa
            </span>
          </div>

          <p className="mt-2.5 text-sm leading-relaxed text-[var(--color-cloud-sky)]">
            {selectedGenus.note}
          </p>

          <dl className="mt-4 grid gap-3 border-t border-[var(--color-cloud)]/12 pt-3.5 sm:grid-cols-2">
            <div>
              <dt className="atlas-mono text-[9.5px] text-[var(--color-cloud-sky)]/80">
                Microphysical Phase
              </dt>
              <dd className="mt-0.5 text-xs text-[var(--color-cloud)]">{selectedPhys.phase}</dd>
            </div>
            <div>
              <dt className="atlas-mono text-[9.5px] text-[var(--color-cloud-sky)]/80">
                Field Signature
              </dt>
              <dd className="mt-0.5 text-xs text-[var(--color-cloud)]">{selectedPhys.optical}</dd>
            </div>
          </dl>
        </div>

        {/* Stratified clickable WMO 10-genus ledger */}
        <div className="space-y-8">
          {TIERS.map((tier) => {
            const list = troposphere.atlas.genera.filter((g) => g.band === tier.band);
            return (
              <div key={tier.band} className="border-t border-[var(--color-cloud)]/18 pt-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h4 className="atlas-mono text-[var(--color-brass-sky)]">{tier.heading}</h4>
                  <span className="atlas-mono text-[var(--color-cloud-sky)]">{tier.altitude}</span>
                </div>

                <ol className="mt-3 divide-y divide-[var(--color-cloud)]/12">
                  {list.map((genus) => {
                    const isSelected = genus.code === selectedCode;
                    return (
                      <li key={genus.code}>
                        <button
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => handleSelectGenus(genus)}
                          className={`grid min-h-12 w-full grid-cols-[2.75rem_1fr] items-baseline gap-x-3 gap-y-1 px-2.5 py-3 text-left transition-colors sm:grid-cols-[3rem_9.25rem_6rem_1fr] ${
                            isSelected
                              ? "border-l-2 border-[var(--color-brass-sky)] bg-[var(--color-cloud)]/[0.08]"
                              : "border-l-2 border-transparent hover:bg-[var(--color-cloud)]/[0.04]"
                          }`}
                        >
                          <span className="atlas-mono text-[var(--color-brass-sky)]">
                            {genus.code}
                          </span>
                          <span className="atlas-display text-xl text-[var(--color-cloud)]">
                            {genus.name}
                          </span>
                          <span className="atlas-mono col-start-2 tabular-nums text-[var(--color-cloud-sky)] sm:col-start-auto">
                            {genus.baseKm}
                          </span>
                          <span className="col-start-2 text-xs leading-relaxed text-[var(--color-cloud-sky)]/90 sm:col-start-auto sm:text-sm">
                            {genus.note}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </div>
            );
          })}

          {/* Full-column Cumulonimbus vertical development entry */}
          {verticalTower ? (
            <button
              type="button"
              aria-pressed={selectedCode === verticalTower.code}
              onClick={() => handleSelectGenus(verticalTower)}
              className={`block w-full border p-5 text-left transition-colors sm:p-6 ${
                selectedCode === verticalTower.code
                  ? "border-[var(--color-brass-sky)] bg-[#142B49]"
                  : "border-[var(--color-brass)]/45 bg-[var(--color-stratos)]/65 hover:border-[var(--color-brass-sky)]"
              }`}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="flex items-baseline gap-3">
                  <span className="atlas-mono text-[var(--color-brass-sky)]">
                    {verticalTower.code} · VERTICAL DEVELOPMENT
                  </span>
                  <span className="atlas-display text-2xl text-[var(--color-cloud)]">
                    {verticalTower.name}
                  </span>
                </div>
                <span className="atlas-mono text-[var(--color-cloud-sky)]">
                  {verticalTower.baseKm}
                </span>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-[var(--color-cloud-sky)]">
                {verticalTower.note}
              </p>
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

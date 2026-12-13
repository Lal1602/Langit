"use client";

import { useEffect, useRef } from "react";
import { byTier, env, initEnv } from "@/lib/env";
import { clamp, damp, smoothstep } from "@/lib/math";
import { pointer } from "@/lib/pointer";
import { scroll } from "@/lib/scroll";
import { getSkyState } from "@/lib/sky-store";
import { tickWhileVisible } from "@/lib/ticker";

interface StarNode {
  /** Normalized offset relative to constellation anchor in viewport units (X scaled by height for true shape). */
  dx: number;
  dy: number;
  /** Visual radius in CSS px (reflects apparent magnitude). */
  r: number;
  /** Spectral RGB tint (K/M giants warm copper-gold, O/B/A stars crisp sapphire-white). */
  rgb: readonly [number, number, number];
  /** Primary named star receives a subtle astrolabe halo on hover reveal. */
  primary?: boolean;
  /** Individual twinkle phase seed. */
  phase: number;
}

interface Constellation {
  id: string;
  label: string;
  sublabel: string;
  /** Normalized viewport anchor [0..1] (desktop). */
  anchorX: number;
  anchorY: number;
  /** Offset for micro mono label relative to anchor in height-normalized units. */
  labelDx: number;
  labelDy: number;
  stars: readonly StarNode[];
  edges: readonly (readonly [number, number])[];
}

/**
 * Four authentic constellations positioned in the open upper-zenith sky quadrants of 01 · Sekarang
 * (clear of header, top intro copy, Solar Dome controls, and lower 7-layer cumulus bastions):
 * - Crux (Southern Cross — signature southern sky visible from Jakarta 6.2° S)
 * - Cassiopeia (W crown above 90° Zenith)
 * - Lyra (Vega diamond beneath right controls)
 * - Orion (Equatorial hourglass + three-star Belt in upper-right sky)
 */
const CONSTELLATIONS: readonly Constellation[] = [
  {
    id: "crux",
    label: "CRUX",
    sublabel: "SOUTHERN CROSS · 88 LY",
    anchorX: 0.142,
    anchorY: 0.318,
    labelDx: 0.0,
    labelDy: 0.072,
    stars: [
      { dx: -0.008, dy: 0.044, r: 2.3, rgb: [214, 232, 255], primary: true, phase: 0.4 }, // Acrux
      { dx: 0.005, dy: -0.042, r: 1.95, rgb: [248, 198, 152], phase: 1.7 }, // Gacrux (warm red giant)
      { dx: -0.032, dy: -0.004, r: 2.1, rgb: [212, 230, 255], primary: true, phase: 2.9 }, // Mimosa
      { dx: 0.028, dy: -0.011, r: 1.55, rgb: [224, 236, 252], phase: 4.1 }, // Imai
      { dx: 0.014, dy: 0.016, r: 1.15, rgb: [244, 212, 178], phase: 5.3 }, // Ginan
    ],
    edges: [
      [0, 1],
      [2, 3],
    ],
  },
  {
    id: "cassiopeia",
    label: "CASSIOPEIA",
    sublabel: "CIRCUMPOLAR · W CROWN",
    anchorX: 0.418,
    anchorY: 0.168,
    labelDx: 0.004,
    labelDy: -0.056,
    stars: [
      { dx: -0.068, dy: -0.012, r: 1.75, rgb: [238, 240, 250], phase: 0.9 }, // Caph
      { dx: -0.034, dy: 0.024, r: 2.1, rgb: [248, 214, 162], primary: true, phase: 2.2 }, // Schedar
      { dx: 0.002, dy: -0.004, r: 1.95, rgb: [216, 232, 255], phase: 3.5 }, // Gamma Cas
      { dx: 0.034, dy: 0.022, r: 1.65, rgb: [228, 238, 252], phase: 4.8 }, // Ruchbah
      { dx: 0.066, dy: -0.016, r: 1.45, rgb: [216, 230, 252], phase: 6.0 }, // Segin
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
    ],
  },
  {
    id: "lyra",
    label: "LYRA",
    sublabel: "VEGA · 25 LY",
    anchorX: 0.618,
    anchorY: 0.342,
    labelDx: 0.0,
    labelDy: 0.058,
    stars: [
      { dx: -0.026, dy: -0.026, r: 2.55, rgb: [222, 239, 255], primary: true, phase: 1.1 }, // Vega (mag 0.03)
      { dx: -0.003, dy: -0.012, r: 1.4, rgb: [232, 238, 252], phase: 2.5 }, // Zeta
      { dx: 0.025, dy: 0.002, r: 1.45, rgb: [226, 236, 252], phase: 3.8 }, // Delta
      { dx: 0.016, dy: 0.028, r: 1.65, rgb: [216, 232, 255], phase: 5.0 }, // Gamma (Sulafat)
      { dx: -0.011, dy: 0.015, r: 1.6, rgb: [224, 235, 250], phase: 0.2 }, // Beta (Sheliak)
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 1],
    ],
  },
  {
    id: "orion",
    label: "ORION",
    sublabel: "BETELGEUSE · RIGEL",
    anchorX: 0.872,
    anchorY: 0.248,
    labelDx: 0.0,
    labelDy: 0.082,
    stars: [
      { dx: -0.034, dy: -0.056, r: 2.45, rgb: [250, 186, 134], primary: true, phase: 0.6 }, // Betelgeuse (copper supergiant)
      { dx: 0.030, dy: -0.048, r: 1.85, rgb: [214, 232, 255], phase: 1.9 }, // Bellatrix
      { dx: -0.015, dy: 0.004, r: 1.8, rgb: [218, 234, 255], phase: 3.1 }, // Alnitak
      { dx: 0.000, dy: -0.002, r: 1.9, rgb: [220, 236, 255], phase: 4.3 }, // Alnilam
      { dx: 0.015, dy: -0.008, r: 1.7, rgb: [218, 234, 255], phase: 5.4 }, // Mintaka
      { dx: -0.026, dy: 0.058, r: 1.75, rgb: [216, 232, 255], phase: 2.7 }, // Saiph
      { dx: 0.036, dy: 0.052, r: 2.5, rgb: [204, 228, 255], primary: true, phase: 4.9 }, // Rigel (blue supergiant)
    ],
    edges: [
      [0, 1],
      [0, 2],
      [1, 4],
      [2, 3],
      [3, 4],
      [2, 5],
      [4, 6],
      [5, 6],
    ],
  },
];

/**
 * Interactive Celestial Almanac overlay for 01 · Sekarang (z-[4], pointer-events-none):
 * - Renders real spectral-tinted stars for Crux, Cassiopeia, Lyra, and Orion during Twilight & Night
 * - Moving the cursor across the upper sky smoothly illuminates engraved brass-ivory constellation
 *   hairlines, subtle primary-star astrolabe rings, and delicate mono designations inside the cursor radius
 * - Synchronized with SkyStage cinema inertia (damp 2.6) and reversible Cloud-Parting scroll dive (damp 3.0)
 */
export function CelestialAlmanac() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    initEnv();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let ptrNx = 0;
    let ptrNy = 0;
    let smoothScroll = clamp(window.scrollY / Math.max(1, window.innerHeight), 0, 1.15);
    const reveals = CONSTELLATIONS.map(() => 0);

    const drawFrame = (time: number, dt: number) => {
      const cw = canvas.clientWidth;
      const ch = canvas.clientHeight;
      if (cw <= 0 || ch <= 0) return;

      const dpr = Math.min(window.devicePixelRatio || 1, byTier(2, 1.5, 1));
      const pw = Math.round(cw * dpr);
      const ph = Math.round(ch * dpr);
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw;
        canvas.height = ph;
      }

      const snap = getSkyState();
      const el = snap.solar.elevationDeg;
      const anim = env.reduced ? 0 : 1;

      // Primary stars begin piercing deep dusk (~+3 deg); full constellations emerge cleanly at Night
      const nightVis = 1 - smoothstep(-9.5, 3.5, el);
      const lineBaseVis = 1 - smoothstep(-10.5, -1.5, el);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cw, ch);

      if (nightVis <= 0.008) return;

      const targetScroll = clamp(scroll.y / Math.max(1, ch), 0, 1.15);
      smoothScroll = env.reduced ? targetScroll : damp(smoothScroll, targetScroll, 3.0, dt);
      const sNorm = clamp(smoothScroll, 0, 1);
      const sEase = sNorm * sNorm * (3 - 2 * sNorm);
      const scrollFade = 1 - smoothstep(0.32, 0.86, sEase);
      if (scrollFade <= 0.008) return;

      const idleX = (Math.sin(time * 0.17) * 0.16 + Math.sin(time * 0.079 + 1.3) * 0.07) * anim;
      const idleY = (Math.cos(time * 0.13) * 0.12 + Math.sin(time * 0.061) * 0.05) * anim;

      const targetNx =
        env.fine && pointer.active
          ? clamp((pointer.x / Math.max(1, window.innerWidth) - 0.5) * 2 + idleX, -1.15, 1.15)
          : idleX;
      const targetNy =
        env.fine && pointer.active
          ? clamp((pointer.y / Math.max(1, window.innerHeight) - 0.5) * 2 + idleY, -1.15, 1.15)
          : idleY;

      ptrNx = env.reduced ? 0 : damp(ptrNx, targetNx, 2.6, dt);
      ptrNy = env.reduced ? 0 : damp(ptrNy, targetNy, 2.6, dt);

      const compact = cw < 720;
      const scaleUnit = Math.min(ch, cw * 0.85) * (1 + sEase * 0.07);
      const zoom = 1 + sEase * 0.07;
      const revealRadius = Math.max(175, Math.min(cw, ch) * 0.29);

      // Cursor coordinate in #now canvas space (zero layout read in 60 FPS rAF — #now starts at document y=0)
      const curX = pointer.x;
      const curY = pointer.y + scroll.y;
      const hasFineCursor = env.fine && pointer.active && curY >= 0 && curY <= ch * 0.65;

      for (let ci = 0; ci < CONSTELLATIONS.length; ci++) {
        const c = CONSTELLATIONS[ci];
        // On narrow mobile screens, skip side-edge Orion & Lyra to keep header/intro completely airy
        if (compact && (c.id === "orion" || c.id === "lyra")) continue;

        const baseAx = compact && c.id === "crux" ? 0.19 : c.anchorX;
        const baseAy = c.anchorY;

        // Deep-zenith parallax + subtle scroll expansion matching SkyStage stars & Milky Way
        const ax = ((baseAx - 0.5) * zoom + 0.5) * cw + ptrNx * -11;
        const ay = ((baseAy - 0.45) * zoom + 0.45) * ch + ptrNy * -6 - sEase * ch * 0.05;

        // Smooth cursor telescope proximity reveal
        let targetRev = 0;
        if (hasFineCursor) {
          const dist = Math.hypot(curX - ax, curY - ay);
          targetRev = 1 - smoothstep(revealRadius * 0.22, revealRadius, dist);
        } else if (!env.fine && c.id === "cassiopeia") {
          // Gentle quiet whisper on touch devices so mobile visitors still see subtle astrolabe craft
          targetRev = 0.32;
        }

        reveals[ci] = env.reduced ? targetRev : damp(reveals[ci], targetRev, 4.0, dt);
        const rev = reveals[ci];

        // Compute screen positions of all stars in this constellation
        const pts = c.stars.map((s) => ({
          x: ax + s.dx * scaleUnit,
          y: ay + s.dy * scaleUnit,
          star: s,
        }));

        // 1. Engraved brass-ivory constellation hairlines (whisper 0.065 at rest -> 0.48 inside cursor halo)
        const edgeAlpha = (0.065 + rev * 0.44) * lineBaseVis * scrollFade;
        if (edgeAlpha > 0.008) {
          ctx.save();
          ctx.strokeStyle = `rgba(218, 204, 174, ${edgeAlpha.toFixed(3)})`;
          ctx.lineWidth = 0.8 + rev * 0.35;
          ctx.lineCap = "round";
          ctx.beginPath();
          for (const [iA, iB] of c.edges) {
            const pA = pts[iA];
            const pB = pts[iB];
            // Inset 4.5px from each star center so hairlines frame stars cleanly like an engraved star chart
            const dx = pB.x - pA.x;
            const dy = pB.y - pA.y;
            const len = Math.hypot(dx, dy);
            if (len < 10) continue;
            const pad = 4.5 / len;
            ctx.moveTo(pA.x + dx * pad, pA.y + dy * pad);
            ctx.lineTo(pB.x - dx * pad, pB.y - dy * pad);
          }
          ctx.stroke();
          ctx.restore();
        }

        // 2. Spectral-tinted stars + delicate astrolabe ring on primary stars when illuminated
        for (const p of pts) {
          const s = p.star;
          const twinkle = anim > 0.5 ? 0.78 + 0.22 * Math.sin(time * (1.8 + s.phase * 0.35) + s.phase) : 1;
          const starVis = s.primary ? nightVis : lineBaseVis;
          const alpha = clamp((0.68 + rev * 0.32) * twinkle * starVis * scrollFade, 0, 1);
          if (alpha <= 0.01) continue;

          const [r, g, b] = s.rgb;
          // Soft atmospheric halo around brighter magnitude stars
          const glowR = s.r * (2.6 + rev * 1.4);
          const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, glowR);
          grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${(alpha * 0.85).toFixed(3)})`);
          grad.addColorStop(0.42, `rgba(${r}, ${g}, ${b}, ${(alpha * 0.24).toFixed(3)})`);
          grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(p.x, p.y, glowR, 0, Math.PI * 2);
          ctx.fill();

          // Crisp luminous core
          ctx.fillStyle = `rgba(255, 253, 248, ${(alpha * 0.96).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, s.r * 0.56, 0, Math.PI * 2);
          ctx.fill();

          // Delicate 4-point diffraction cross + engraved astrolabe circle on primary stars during cursor reveal
          if (s.primary && rev > 0.05) {
            const ringAlpha = rev * 0.56 * lineBaseVis * scrollFade;
            ctx.save();
            ctx.strokeStyle = `rgba(222, 204, 166, ${ringAlpha.toFixed(3)})`;
            ctx.lineWidth = 0.75;
            ctx.beginPath();
            ctx.arc(p.x, p.y, 5.4 + rev * 2.4, 0, Math.PI * 2);
            ctx.stroke();

            const spike = 3.8 + rev * 3.2;
            ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${(ringAlpha * 0.78).toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(p.x - spike, p.y);
            ctx.lineTo(p.x + spike, p.y);
            ctx.moveTo(p.x, p.y - spike);
            ctx.lineTo(p.x, p.y + spike);
            ctx.stroke();
            ctx.restore();
          }
        }

        // 3. Editorial mono micro-label blooming cleanly when cursor illuminates the constellation
        if (rev > 0.06 && lineBaseVis > 0.08 && !compact) {
          const lx = ax + c.labelDx * scaleUnit;
          const ly = ay + c.labelDy * scaleUnit;
          const labelAlpha = clamp(rev * 0.88 * lineBaseVis * scrollFade, 0, 1);

          ctx.save();
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.shadowColor = "rgba(6, 10, 20, 0.85)";
          ctx.shadowBlur = 10;

          ctx.font = '500 9.5px "JetBrains Mono", ui-monospace, SFMono-Regular, monospace';
          ctx.fillStyle = `rgba(229, 211, 173, ${labelAlpha.toFixed(3)})`;
          ctx.fillText(c.label.split("").join("\u200A"), lx, ly);

          ctx.font = '400 8px "JetBrains Mono", ui-monospace, SFMono-Regular, monospace';
          ctx.fillStyle = `rgba(214, 224, 240, ${(labelAlpha * 0.74).toFixed(3)})`;
          ctx.fillText(c.sublabel, lx, ly + 12);
          ctx.restore();
        }
      }
    };

    drawFrame(0, 0);
    if (env.reduced) {
      const onSkyChange = () => drawFrame(0, 0);
      window.addEventListener("resize", onSkyChange, { passive: true });
      const offTick = tickWhileVisible(canvas, () => drawFrame(0, 0), "15% 0px");
      return () => {
        offTick();
        window.removeEventListener("resize", onSkyChange);
      };
    }

    return tickWhileVisible(canvas, (time, dt) => drawFrame(time, dt), "15% 0px");
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[4] h-full w-full"
    />
  );
}

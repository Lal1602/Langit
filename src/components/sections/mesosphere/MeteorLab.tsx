"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { mesosphere } from "@/content/copy";
import { triggerMeteorSound } from "@/lib/audio";
import { env } from "@/lib/env";
import { clamp, lerp, seeded } from "@/lib/math";
import {
  evaluateMeteorEntry,
  METEOR_SPECS,
  type MeteorCompositionId,
  type TrajectorySummary,
} from "@/lib/meteor";
import { addTick } from "@/lib/ticker";

const ALT_TOP_KM = 105;
const ALT_BOT_KM = 50;

const kmToNormY = (km: number) => clamp((ALT_TOP_KM - km) / (ALT_TOP_KM - ALT_BOT_KM), 0, 1);

interface ActiveMeteor {
  summary: TrajectorySummary;
  startX: number; // normalized 0..1
  dirX: number; // +1 rightward or -1 leftward
  progress: number; // 0..1 along luminous track
  durationS: number;
  flareAlpha: number;
}

interface SmokeTrail {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  hex: string;
  age: number;
  maxAge: number;
  driftX: number;
}

interface SpriteEvent {
  xNorm: number;
  age: number;
  duration: number;
  seed: number;
}

interface AimDrag {
  active: boolean;
  startX: number;
  startY: number;
  curX: number;
  curY: number;
}

const PRESETS: ReadonlyArray<{
  id: string;
  label: string;
  meta: string;
  comp: MeteorCompositionId;
  speed: number;
  angle: number;
}> = [
  { id: "perseid", label: "Perseid Stone", meta: "59 km/s · 40°", comp: "chondrite", speed: 59, angle: 40 },
  { id: "bolide", label: "Iron Bolide", meta: "20 km/s · 56°", comp: "iron", speed: 20, angle: 56 },
  { id: "comet", label: "Comet Dust", meta: "68 km/s · 28°", comp: "comet", speed: 68, angle: 28 },
];

/**
 * Fig. 3 — Interactive Mesospheric Meteor Shield ("Ignorosphere", 50 → 105 km):
 * - Direct pointer aim-and-throw canvas + keyboard/slider/preset precision controls.
 * - Real ISA density ablation, visible white-hot adiabatic ram-pressure bow shock
 *   ahead of the nose, elemental emission wakes (Na/Mg/Fe/CN), persistent meteor smoke,
 *   82 km polar twilight Noctilucent clouds, triggerable 50–90 km Red Sprites, and
 *   a live 380–700 nm Optical Emission Spectrometer bar.
 */
export function MeteorLab() {
  const [composition, setComposition] = useState<MeteorCompositionId>("chondrite");
  const [speedKmS, setSpeedKmS] = useState(42);
  const [angleDeg, setAngleDeg] = useState(42);
  const [noctilucentOn, setNoctilucentOn] = useState(true);
  const [spriteCount, setSpriteCount] = useState(0);
  const [launchCount, setLaunchCount] = useState(0);

  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const inViewRef = useRef(true);

  const meteorsRef = useRef<ActiveMeteor[]>([]);
  const trailsRef = useRef<SmokeTrail[]>([]);
  const spritesRef = useRef<SpriteEvent[]>([]);
  const smokeChargeRef = useRef(0.25); // 0..1 meteor smoke seeding into 82 km noctilucent belt
  const aimRef = useRef<AimDrag>({ active: false, startX: 0, startY: 0, curX: 0, curY: 0 });
  const noctRef = useRef(noctilucentOn);
  const summaryRef = useRef<TrajectorySummary>(evaluateMeteorEntry("chondrite", 42, 42));

  const currentSummary = evaluateMeteorEntry(composition, speedKmS, angleDeg);
  const activeSpec = METEOR_SPECS[composition];

  useEffect(() => {
    noctRef.current = noctilucentOn;
  }, [noctilucentOn]);

  useEffect(() => {
    summaryRef.current = currentSummary;
  }, [currentSummary]);

  const spawnMeteor = useCallback(
    (
      comp: MeteorCompositionId,
      spd: number,
      ang: number,
      entryXNorm?: number,
      dirX: 1 | -1 = 1,
      silent = false,
    ) => {
      const summary = evaluateMeteorEntry(comp, spd, ang);
      const startX =
        entryXNorm !== undefined
          ? clamp(entryXNorm, 0.12, 0.88)
          : dirX > 0
            ? 0.16 + ((meteorsRef.current.length * 0.17 + Math.random() * 0.14) % 0.34)
            : 0.62 + Math.random() * 0.22;

      const durationS = clamp(1.35 - ((spd - 11) / 61) * 0.72, 0.58, 1.38);

      // Cap concurrent live streaks at 8 for steady 60 fps.
      if (meteorsRef.current.length >= 8) {
        meteorsRef.current.shift();
      }
      meteorsRef.current.push({
        summary,
        startX,
        dirX,
        progress: 0,
        durationS,
        flareAlpha: 0,
      });
      if (!silent) {
        triggerMeteorSound(comp, spd);
      }
      setLaunchCount((c) => c + 1);
    },
    [],
  );

  const triggerSprite = useCallback(() => {
    const xNorm = 0.26 + ((spritesRef.current.length * 0.23 + Math.random() * 0.45) % 0.52);
    spritesRef.current.push({
      xNorm,
      age: 0,
      duration: 0.42,
      seed: Math.floor(Math.random() * 100000),
    });
    if (spritesRef.current.length > 4) spritesRef.current.shift();
    setSpriteCount((c) => c + 1);
  }, []);

  // Main 60 FPS L2 2D Canvas Renderer driven by shared gsap.ticker (addTick)
  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Seed faint non-twinkling upper-mesosphere stars
    const rng = seeded(0x7050a81c);
    const stars = Array.from({ length: 48 }, () => ({
      x: rng(),
      y: rng() * 0.76,
      r: 0.55 + rng() * 1.05,
      a: 0.18 + rng() * 0.44,
    }));

    let cssW = stage.clientWidth || 600;
    let cssH = stage.clientHeight || 420;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const kmToY = (km: number) => lerp(22, cssH - 22, kmToNormY(km));

    const computeEndpoints = (sum: TrajectorySummary, startXNorm: number, dirX: number) => {
      const y0 = kmToY(sum.onsetKm);
      const y1 = kmToY(sum.endKm);
      const dy = Math.max(12, y1 - y0);
      const rad = (sum.entryAngleDeg * Math.PI) / 180;
      const dx = (dy / Math.max(0.28, Math.tan(rad))) * dirX;
      const x0 = startXNorm * cssW;
      const x1 = clamp(x0 + dx, 24, cssW - 24);
      return { x0, y0, x1, y1 };
    };

    const drawBackdropAndNoctilucent = (time: number) => {
      // Translucent nocturnal wash so the live WebGL mesosphere starfield breathes directly through
      ctx.clearRect(0, 0, cssW, cssH);
      const bg = ctx.createLinearGradient(0, 0, 0, cssH);
      bg.addColorStop(0, "rgba(6, 10, 19, 0.25)");
      bg.addColorStop(0.52, "rgba(11, 19, 36, 0.34)");
      bg.addColorStop(1, "rgba(24, 39, 66, 0.44)");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, cssW, cssH);

      // Subtle steady high-altitude stars
      for (const st of stars) {
        ctx.fillStyle = `rgba(247, 245, 240, ${st.a.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(st.x * cssW, st.y * cssH, st.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Noctilucent polar twilight ice clouds pinned cleanly to 82 km
      if (noctRef.current) {
        const y82 = kmToY(82);
        const boost = 0.55 + clamp(smokeChargeRef.current, 0, 1) * 0.45;
        ctx.save();
        for (let band = 0; band < 4; band++) {
          const yOff = y82 + (band - 1.5) * 4.5;
          const grad = ctx.createLinearGradient(cssW * 0.08, yOff, cssW * 0.92, yOff);
          grad.addColorStop(0, "rgba(182, 210, 238, 0)");
          grad.addColorStop(0.28, `rgba(205, 226, 246, ${(0.18 * boost).toFixed(3)})`);
          grad.addColorStop(0.55, `rgba(232, 242, 252, ${(0.28 * boost).toFixed(3)})`);
          grad.addColorStop(0.8, `rgba(182, 210, 238, ${(0.14 * boost).toFixed(3)})`);
          grad.addColorStop(1, "rgba(182, 210, 238, 0)");

          ctx.strokeStyle = grad;
          ctx.lineWidth = 2.2 - band * 0.35;
          ctx.beginPath();
          for (let px = cssW * 0.08; px <= cssW * 0.92; px += 18) {
            const wave =
              Math.sin(px * 0.022 + time * 0.45 + band * 1.3) * 3.4 +
              Math.sin(px * 0.055 - time * 0.25 + band) * 1.4;
            if (px === cssW * 0.08) ctx.moveTo(px, yOff + wave);
            else ctx.lineTo(px, yOff + wave);
          }
          ctx.stroke();
        }
        ctx.restore();
      }
    };

    const drawSprite = (sp: SpriteEvent, isStatic = false) => {
      const p = isStatic ? 0.35 : clamp(sp.age / sp.duration, 0, 1);
      // Fast rise, smooth millisecond decay
      const intensity = isStatic ? 0.85 : p < 0.16 ? p / 0.16 : Math.pow(1 - (p - 0.16) / 0.84, 1.8);
      if (intensity <= 0.02) return;

      const cx = sp.xNorm * cssW;
      const yTop = kmToY(88);
      const yCore = kmToY(72);
      const yBot = kmToY(52);
      const r = seeded(sp.seed);

      ctx.save();
      // Brief storm-top positive lightning glow at bottom mesosphere boundary (50 km floor)
      const flashGrad = ctx.createRadialGradient(cx, cssH - 4, 2, cx, cssH - 4, 65);
      flashGrad.addColorStop(0, `rgba(247, 232, 224, ${(intensity * 0.48).toFixed(2)})`);
      flashGrad.addColorStop(1, "rgba(189, 99, 99, 0)");
      ctx.fillStyle = flashGrad;
      ctx.fillRect(cx - 70, cssH - 70, 140, 70);

      // Diffuse upper crimson sprite halo (75–88 km)
      const halo = ctx.createRadialGradient(cx, yCore - 14, 4, cx, yCore, 54);
      halo.addColorStop(0, `rgba(218, 108, 108, ${(intensity * 0.52).toFixed(2)})`);
      halo.addColorStop(0.55, `rgba(189, 99, 99, ${(intensity * 0.26).toFixed(2)})`);
      halo.addColorStop(1, "rgba(189, 99, 99, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.ellipse(cx, yCore - 8, 52, 42, 0, 0, Math.PI * 2);
      ctx.fill();

      // Braided crimson vertical jellyfish tendrils (85 km -> 52 km)
      for (let t = 0; t < 7; t++) {
        const spread = (t - 3) * (6 + r() * 3.5);
        const topX = cx + spread * 0.55;
        const botX = cx + spread * 1.45;
        const tendrilGrad = ctx.createLinearGradient(topX, yTop, botX, yBot);
        tendrilGrad.addColorStop(0, `rgba(218, 112, 112, ${(intensity * 0.35).toFixed(2)})`);
        tendrilGrad.addColorStop(0.45, `rgba(218, 104, 104, ${(intensity * 0.82).toFixed(2)})`);
        tendrilGrad.addColorStop(0.82, `rgba(148, 112, 198, ${(intensity * 0.48).toFixed(2)})`);
        tendrilGrad.addColorStop(1, "rgba(131, 145, 216, 0)");

        ctx.strokeStyle = tendrilGrad;
        ctx.lineWidth = t === 3 ? 2.0 : 1.15;
        ctx.beginPath();
        ctx.moveTo(topX, yTop + r() * 14);
        ctx.quadraticCurveTo(
          cx + spread * 0.9 + (r() - 0.5) * 6,
          yCore + (r() - 0.5) * 14,
          botX,
          yBot - r() * 12,
        );
        ctx.stroke();
      }
      ctx.restore();
    };

    const drawMeteorStreak = (
      sum: TrajectorySummary,
      x0: number,
      y0: number,
      x1: number,
      y1: number,
      headFrac: number,
      tailFrac: number,
    ) => {
      const spec = METEOR_SPECS[sum.composition];
      const hx = lerp(x0, x1, headFrac);
      const hy = lerp(y0, y1, headFrac);
      const tx = lerp(x0, x1, tailFrac);
      const ty = lerp(y0, y1, tailFrac);
      const angle = Math.atan2(y1 - y0, x1 - x0);

      // Brightness envelope rises smoothly to peak luminosity then tapers
      const lum = Math.sin(clamp(headFrac, 0, 1) * Math.PI);
      const bright = clamp(0.28 + lum * 0.92, 0.25, 1);

      ctx.save();
      // Spectral emission wake
      const wakeGrad = ctx.createLinearGradient(tx, ty, hx, hy);
      wakeGrad.addColorStop(0, "rgba(247, 245, 240, 0)");
      wakeGrad.addColorStop(0.55, spec.glowRgba);
      wakeGrad.addColorStop(1, spec.headHex);

      ctx.strokeStyle = wakeGrad;
      ctx.lineWidth = sum.composition === "iron" ? 3.2 : sum.composition === "comet" ? 2.1 : 2.6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(hx, hy);
      ctx.stroke();

      // Secondary atomic Mg/CN emission tint fringe along upper wake
      const secondaryLine = spec.lines[0];
      if (secondaryLine) {
        ctx.strokeStyle = secondaryLine.hex;
        ctx.globalAlpha = 0.34 * bright;
        ctx.lineWidth = 5.5;
        ctx.beginPath();
        ctx.moveTo(lerp(tx, hx, 0.45), lerp(ty, hy, 0.45));
        ctx.lineTo(hx, hy);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // Visible adiabatic ram-pressure bow-shock cushion directly AHEAD of the meteoroid nose!
      ctx.translate(hx, hy);
      ctx.rotate(angle);

      const shockRadius = (sum.composition === "iron" ? 8.5 : 7) * (0.7 + bright * 0.45);
      const shockGlow = ctx.createRadialGradient(2.5, 0, 0.5, 1.5, 0, shockRadius * 2.1);
      shockGlow.addColorStop(0, `rgba(255, 250, 240, ${(0.95 * bright).toFixed(2)})`);
      shockGlow.addColorStop(0.4, spec.glowRgba);
      shockGlow.addColorStop(1, "rgba(247, 245, 240, 0)");
      ctx.fillStyle = shockGlow;
      ctx.beginPath();
      ctx.arc(1.5, 0, shockRadius * 2.1, 0, Math.PI * 2);
      ctx.fill();

      // Crisp bright bow-shock leading crescent ahead of the nose
      ctx.strokeStyle = `rgba(255, 252, 245, ${(0.92 * bright).toFixed(2)})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(1.5, 0, shockRadius * 0.72, -Math.PI * 0.42, Math.PI * 0.42);
      ctx.stroke();

      // White-hot core nucleus
      ctx.fillStyle = spec.headHex;
      ctx.beginPath();
      ctx.arc(0, 0, 2.3 + bright * 1.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const drawStaticReduced = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawBackdropAndNoctilucent(0);
      const sum = summaryRef.current;
      const { x0, y0, x1, y1 } = computeEndpoints(sum, 0.24, 1);
      drawMeteorStreak(sum, x0, y0, x1, y1, 0.92, 0.04);

      if (spritesRef.current.length > 0) {
        drawSprite(spritesRef.current[spritesRef.current.length - 1], true);
      }
    };

    const resize = () => {
      const nextCssW = Math.max(240, stage.clientWidth);
      const nextCssH = Math.max(260, stage.clientHeight);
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
    ro.observe(stage);

    const io = new IntersectionObserver(
      (entries) => {
        inViewRef.current = entries[0]?.isIntersecting ?? true;
      },
      { rootMargin: "140px 0px" },
    );
    io.observe(stage);

    // Seed one subtle demonstration entry shortly after entering view (skipped under reduced motion)
    let autoSeeded = false;
    let lastReducedKey = "";

    const off = addTick((time, dt) => {
      if (!inViewRef.current) return;

      if (env.reduced) {
        const s = summaryRef.current;
        const key = `${s.composition}:${s.entrySpeedKmS}:${s.entryAngleDeg}:${noctRef.current}:${spritesRef.current.length}:${cssW}x${cssH}`;
        if (key !== lastReducedKey) {
          lastReducedKey = key;
          drawStaticReduced();
        }
        return;
      }

      if (!autoSeeded) {
        autoSeeded = true;
        spawnMeteor("chondrite", 42, 42, 0.24, 1, true);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawBackdropAndNoctilucent(time);

      // 1. Update & render persistent drifting meteor smoke trails
      smokeChargeRef.current = Math.max(0.22, smokeChargeRef.current - dt * 0.035);
      for (let i = trailsRef.current.length - 1; i >= 0; i--) {
        const tr = trailsRef.current[i];
        tr.age += dt;
        if (tr.age >= tr.maxAge) {
          trailsRef.current.splice(i, 1);
          continue;
        }
        const fade = Math.pow(1 - tr.age / tr.maxAge, 1.5);
        const shift = tr.age * tr.driftX;
        ctx.save();
        ctx.strokeStyle = tr.hex;
        ctx.globalAlpha = fade * 0.26;
        ctx.lineWidth = 2.6 + tr.age * 1.4;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(tr.x0 + shift * 0.5, tr.y0);
        ctx.quadraticCurveTo(
          (tr.x0 + tr.x1) * 0.5 + shift * 1.4,
          (tr.y0 + tr.y1) * 0.5 + 3,
          tr.x1 + shift * 0.8,
          tr.y1,
        );
        ctx.stroke();
        ctx.restore();
      }

      // 2. Update & render active Red Sprites
      for (let i = spritesRef.current.length - 1; i >= 0; i--) {
        const sp = spritesRef.current[i];
        sp.age += dt;
        if (sp.age >= sp.duration) {
          spritesRef.current.splice(i, 1);
          continue;
        }
        drawSprite(sp, false);
      }

      // 3. Update & render active incoming meteoroids
      for (let i = meteorsRef.current.length - 1; i >= 0; i--) {
        const m = meteorsRef.current[i];
        m.progress += dt / m.durationS;
        const { x0, y0, x1, y1 } = computeEndpoints(m.summary, m.startX, m.dirX);

        if (m.progress >= 1) {
          // Deposit persistent meteor smoke trail & boost 82 km Noctilucent dust charge
          const spec = METEOR_SPECS[m.summary.composition];
          trailsRef.current.push({
            x0: lerp(x0, x1, 0.22),
            y0: lerp(y0, y1, 0.22),
            x1,
            y1,
            hex: spec.wakeHex,
            age: 0,
            maxAge: 5.5,
            driftX: 6 + (m.summary.composition === "comet" ? 5 : 2),
          });
          if (trailsRef.current.length > 10) trailsRef.current.shift();
          smokeChargeRef.current = clamp(smokeChargeRef.current + 0.28, 0, 1);
          meteorsRef.current.splice(i, 1);
          continue;
        }

        // Physical easing: rapid entry, aerodynamic deceleration near terminal fragmentation
        const headFrac = 1 - Math.pow(1 - m.progress, 1.55);
        const tailFrac = Math.max(0, headFrac - (m.summary.composition === "comet" ? 0.42 : 0.34));
        drawMeteorStreak(m.summary, x0, y0, x1, y1, headFrac, tailFrac);

        // Terminal ablation flash burst near endKm (unless surviving dark flight)
        if (!m.summary.survivesDarkFlight && headFrac > 0.84) {
          const fp = (headFrac - 0.84) / 0.16;
          const flashR = 6 + fp * 24;
          ctx.save();
          ctx.strokeStyle = `rgba(247, 245, 240, ${((1 - fp) * 0.55).toFixed(2)})`;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(lerp(x0, x1, headFrac), lerp(y0, y1, headFrac), flashR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      // 4. Interactive brass trajectory aim vector while visitor drags inside chamber
      const aim = aimRef.current;
      if (aim.active) {
        const dx = aim.curX - aim.startX;
        const dy = Math.max(12, aim.curY - aim.startY);
        const dist = Math.hypot(dx, dy);
        ctx.save();
        ctx.strokeStyle = "rgba(226, 203, 146, 0.85)";
        ctx.lineWidth = 1.25;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(aim.startX, aim.startY);
        ctx.lineTo(aim.startX + dx, aim.startY + dy);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(aim.startX, aim.startY, 5, 0, Math.PI * 2);
        ctx.stroke();
        if (dist > 14) {
          ctx.fillStyle = "#E2CB92";
          ctx.beginPath();
          ctx.arc(aim.startX + dx, aim.startY + dy, 3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    });

    return () => {
      off();
      ro.disconnect();
      io.disconnect();
    };
  }, [spawnMeteor]);

  // Direct pointer drag-to-throw / click-to-launch inside the mesosphere chamber
  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    aimRef.current = { active: true, startX: x, startY: y, curX: x, curY: y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!aimRef.current.active || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    aimRef.current.curX = e.clientX - rect.left;
    aimRef.current.curY = e.clientY - rect.top;
  };

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (!aimRef.current.active || !stageRef.current) return;
    const aim = aimRef.current;
    aim.active = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    const rect = stageRef.current.getBoundingClientRect();
    const dx = aim.curX - aim.startX;
    const dy = aim.curY - aim.startY;
    const dist = Math.hypot(dx, dy);
    const entryXNorm = aim.startX / Math.max(1, rect.width);

    if (dist > 18 && dy > 6) {
      const computedAngle = Math.round(
        clamp((Math.atan2(dy, Math.max(6, Math.abs(dx))) * 180) / Math.PI, 15, 75),
      );
      const computedSpeed = Math.round(clamp(14 + (dist / Math.max(120, rect.width * 0.45)) * 56, 11, 72));
      const dirX: 1 | -1 = dx < -8 ? -1 : 1;
      setAngleDeg(computedAngle);
      setSpeedKmS(computedSpeed);
      spawnMeteor(composition, computedSpeed, computedAngle, entryXNorm, dirX);
    } else {
      spawnMeteor(composition, speedKmS, angleDeg, entryXNorm, entryXNorm > 0.62 ? -1 : 1);
    }
  };

  const handleStageKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      spawnMeteor(composition, speedKmS, angleDeg);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      setSpeedKmS((s) => clamp(s + 3, 11, 72));
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      setSpeedKmS((s) => clamp(s - 3, 11, 72));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setAngleDeg((a) => clamp(a + 3, 15, 75));
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setAngleDeg((a) => clamp(a - 3, 15, 75));
    }
  };

  const selectComposition = (comp: MeteorCompositionId) => {
    const spec = METEOR_SPECS[comp];
    setComposition(comp);
    setSpeedKmS(spec.defaultSpeedKmS);
    setAngleDeg(spec.defaultAngleDeg);
    spawnMeteor(comp, spec.defaultSpeedKmS, spec.defaultAngleDeg);
  };

  const applyPreset = (p: (typeof PRESETS)[number]) => {
    setComposition(p.comp);
    setSpeedKmS(p.speed);
    setAngleDeg(p.angle);
    spawnMeteor(p.comp, p.speed, p.angle);
  };

  return (
    <div className="atlas-grid mt-12 items-start gap-y-12">
      {/* Left 7 columns: Open-Sky Mesosphere Entry Chamber + Live Optical Spectrometer (borderless!) */}
      <div className="col-span-12 lg:col-span-7" data-ascent-frame="">
        <div className="border-t border-[var(--color-cloud)]/18 pt-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3">
            <span className="atlas-mono text-[var(--color-brass)]">
              Fig. 3 · Mesosphere Entry Chamber (50 → 105 km)
            </span>
            <span className="atlas-mono tabular-nums text-[var(--color-cloud-soft)]">
              {activeSpec.name.toUpperCase()} · {speedKmS} KM/S · {angleDeg}°
            </span>
          </div>

          {/* Interactive Drag-to-Throw / Click-to-Launch Canvas Stage */}
          <div
            ref={stageRef}
            role="group"
            aria-roledescription="interactive meteor entry canvas"
            tabIndex={0}
            aria-label="Mesosphere meteor entry canvas. Drag downward to aim and throw a meteoroid, or press Space or Enter to launch."
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onKeyDown={handleStageKeyDown}
            style={{ touchAction: "none" }}
            className="relative mt-2 h-[380px] w-full cursor-crosshair overflow-hidden border-y border-[var(--color-cloud)]/14 select-none sm:h-[430px]"
          >
            <canvas
              ref={canvasRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full"
            />

            {/* L4 Precision Altitude Gridlines (100, 85, 82 Noctilucent, 70, 50 km) */}
            {[100, 85, 82, 70, 50].map((km) => {
              const topPct = lerp(5.2, 94.8, kmToNormY(km));
              const isNoct = km === 82;
              return (
                <div
                  key={km}
                  aria-hidden="true"
                  style={{ top: `${topPct.toFixed(2)}%` }}
                  className="pointer-events-none absolute inset-x-0 flex -translate-y-1/2 items-center"
                >
                  <span
                    className={`w-12 pr-2 text-right font-mono text-[9.5px] tabular-nums ${
                      isNoct ? "text-[#DCE5EC]" : "text-[var(--color-cloud-soft)]/75"
                    }`}
                  >
                    {km} km
                  </span>
                  <span
                    className={`h-px flex-1 ${
                      isNoct
                        ? "border-t border-dashed border-[#DCE5EC]/45"
                        : "bg-[var(--color-cloud)]/12"
                    }`}
                  />
                </div>
              );
            })}

            {/* Interactive cue & 82 km Noctilucent callout */}
            <span
              aria-hidden="true"
              className="atlas-mono pointer-events-none absolute top-2.5 right-3 left-14 truncate text-right text-[9px] text-[var(--color-brass)]"
            >
              <span className="hidden sm:inline">DRAG DOWNWARD TO THROW · </span>
              CLICK TO LAUNCH
            </span>
            {noctilucentOn ? (
              <span
                aria-hidden="true"
                style={{ top: `${(lerp(5.2, 94.8, kmToNormY(82)) - 3.6).toFixed(2)}%` }}
                className="atlas-mono pointer-events-none absolute right-3 text-[9px] text-[#DCE5EC]/85"
              >
                NOCTILUCENT ICE CLOUDS · 82 KM
              </span>
            ) : null}
            <span
              aria-hidden="true"
              className="atlas-mono pointer-events-none absolute bottom-2 right-3 left-14 truncate text-right text-[9px] text-[var(--color-twilight)]/85"
            >
              <span className="hidden sm:inline">STORM CLOUD TOPS FAR BELOW · </span>
              RED SPRITES 50–90 KM
            </span>
          </div>

          {/* Live Optical Emission Spectrometer Bar (380 nm -> 700 nm) */}
          <div className="mt-4 border border-[var(--color-cloud)]/14 bg-[#05080F] p-3.5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="atlas-mono text-[9.5px] text-[var(--color-brass)]">
                Optical Emission Spectrometer · 380 – 700 nm
              </span>
              <span className="atlas-mono text-[9.5px] text-[var(--color-cloud-soft)]">
                {activeSpec.lines.map((l) => `${l.element} ${Math.round(l.nm)}nm`).join(" · ")}
              </span>
            </div>

            <div className="relative mt-2.5 h-7 w-full border border-[var(--color-cloud)]/14 bg-[#080C15]">
              {/* Wavelength ticks (400..650 nm) */}
              {[400, 450, 500, 550, 600, 650].map((nm) => {
                const leftPct = ((nm - 380) / (700 - 380)) * 100;
                return (
                  <span
                    key={nm}
                    aria-hidden="true"
                    style={{ left: `${leftPct.toFixed(1)}%` }}
                    className="absolute inset-y-0 w-px bg-[var(--color-cloud)]/10"
                  />
                );
              })}

              {/* Glowing atomic emission lines for active composition */}
              {activeSpec.lines.map((line) => {
                const leftPct = clamp(((line.nm - 380) / (700 - 380)) * 100, 1, 99);
                return (
                  <span
                    key={`${line.element}-${line.nm}`}
                    title={`${line.element} · ${line.nm} nm`}
                    style={{
                      left: `${leftPct.toFixed(1)}%`,
                      backgroundColor: line.hex,
                      opacity: line.strength,
                      boxShadow: `0 0 8px ${line.hex}`,
                    }}
                    className="absolute inset-y-0.5 w-[2.5px] -translate-x-1/2"
                  />
                );
              })}
            </div>

            <div className="mt-1 flex justify-between font-mono text-[9px] tabular-nums text-[var(--color-cloud-soft)]/70">
              <span>380 nm (UV-Violet)</span>
              <span>500 nm (Green)</span>
              <span>600 nm (Amber)</span>
              <span>700 nm (Red)</span>
            </div>
          </div>

          {/* Primary Launch / Phenomena Actions + Angle & Velocity Sliders */}
          <div className="mt-4 border-t border-[var(--color-cloud)]/12 pt-4">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => spawnMeteor(composition, speedKmS, angleDeg)}
                className="atlas-mono min-h-11 border border-[var(--color-twilight)] bg-[var(--color-twilight)]/18 px-4 py-2 text-[var(--color-cloud)] transition-colors hover:bg-[var(--color-twilight)]/32"
              >
                Launch meteoroid
              </button>
              <button
                type="button"
                onClick={triggerSprite}
                className="atlas-mono min-h-11 border border-[#BD6363]/65 bg-[#BD6363]/14 px-3.5 py-2 text-[var(--color-cloud)] transition-colors hover:bg-[#BD6363]/28"
              >
                Trigger Red Sprite
              </button>
              <button
                type="button"
                aria-pressed={noctilucentOn}
                onClick={() => setNoctilucentOn((v) => !v)}
                className={`atlas-mono min-h-11 border px-3.5 py-2 transition-colors ${
                  noctilucentOn
                    ? "border-[#DCE5EC]/60 bg-[#DCE5EC]/14 text-[var(--color-cloud)]"
                    : "border-[var(--color-cloud)]/18 text-[var(--color-cloud-soft)] hover:text-[var(--color-cloud)]"
                }`}
              >
                Noctilucent 82 km: {noctilucentOn ? "On" : "Off"}
              </button>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <div className="flex items-baseline justify-between">
                  <label htmlFor="meteor-speed-slider" className="atlas-mono text-[var(--color-brass)]">
                    Entry Velocity
                  </label>
                  <span className="atlas-mono tabular-nums text-[var(--color-cloud)]">
                    {speedKmS} km/s
                  </span>
                </div>
                <input
                  id="meteor-speed-slider"
                  type="range"
                  min={11}
                  max={72}
                  step={1}
                  value={speedKmS}
                  onChange={(e) => setSpeedKmS(Number(e.target.value))}
                  className="mt-2 h-2 w-full cursor-pointer appearance-none bg-[var(--color-cloud)]/20 accent-[var(--color-twilight)]"
                />
              </div>

              <div>
                <div className="flex items-baseline justify-between">
                  <label htmlFor="meteor-angle-slider" className="atlas-mono text-[var(--color-brass)]">
                    Entry Angle
                  </label>
                  <span className="atlas-mono tabular-nums text-[var(--color-cloud)]">
                    {angleDeg}°
                  </span>
                </div>
                <input
                  id="meteor-angle-slider"
                  type="range"
                  min={15}
                  max={75}
                  step={1}
                  value={angleDeg}
                  onChange={(e) => setAngleDeg(Number(e.target.value))}
                  className="mt-2 h-2 w-full cursor-pointer appearance-none bg-[var(--color-cloud)]/20 accent-[var(--color-brass)]"
                />
              </div>
            </div>

            {/* 3 Quick Trajectory Presets */}
            <div className="mt-3 grid grid-cols-3 gap-2">
              {PRESETS.map((p) => {
                const active =
                  composition === p.comp &&
                  Math.abs(speedKmS - p.speed) <= 3 &&
                  Math.abs(angleDeg - p.angle) <= 4;
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => applyPreset(p)}
                    className={`min-h-11 border px-2.5 py-1.5 text-left transition-colors ${
                      active
                        ? "border-[var(--color-brass)] bg-[var(--color-brass)]/14 text-[var(--color-cloud)]"
                        : "border-[var(--color-cloud)]/16 text-[var(--color-cloud-soft)] hover:border-[var(--color-brass)]/60 hover:text-[var(--color-cloud)]"
                    }`}
                  >
                    <span className="atlas-mono block text-[10px]">{p.label}</span>
                    <span className="mt-0.5 block font-mono text-[9.5px] tabular-nums opacity-80">
                      {p.meta}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Live Ram-Pressure Physics & Terminal Fate Readout */}
            <dl
              className="mt-4 grid grid-cols-2 gap-3 border-t border-[var(--color-cloud)]/12 pt-4 sm:grid-cols-4"
              aria-live="polite"
            >
              <div>
                <dt className="atlas-mono text-[9.5px] text-[var(--color-cloud-soft)]">Bow Shock</dt>
                <dd className="mt-0.5 font-mono text-sm tabular-nums text-[var(--color-twilight)]">
                  {currentSummary.peakShockTempK.toLocaleString("en-US")} K
                </dd>
              </div>
              <div>
                <dt className="atlas-mono text-[9.5px] text-[var(--color-cloud-soft)]">Peak Glow</dt>
                <dd className="mt-0.5 font-mono text-sm tabular-nums text-[var(--color-cloud)]">
                  {currentSummary.peakKm.toFixed(1)} km
                </dd>
              </div>
              <div>
                <dt className="atlas-mono text-[9.5px] text-[var(--color-cloud-soft)]">End Altitude</dt>
                <dd className="mt-0.5 font-mono text-sm tabular-nums text-[var(--color-cloud)]">
                  {currentSummary.endKm.toFixed(1)} km
                </dd>
              </div>
              <div>
                <dt className="atlas-mono text-[9.5px] text-[var(--color-cloud-soft)]">Entries / Sprites</dt>
                <dd className="mt-0.5 font-mono text-sm tabular-nums text-[var(--color-cloud-soft)]">
                  {launchCount} / {spriteCount}
                </dd>
              </div>
            </dl>
            <p className="mt-2 font-mono text-xs text-[var(--color-cloud-soft)]" aria-live="polite">
              {currentSummary.fateLabel}
            </p>
          </div>
        </div>
      </div>

      {/* Right 5 columns: Interactive 3-Composition Specimen Cards + Rare Phenomena Dossier */}
      <div className="col-span-12 space-y-8 lg:col-span-5" data-ascent-frame="">
        <div>
          <p className="atlas-mono text-[var(--color-brass)]">
            Choose Meteoroid Composition &amp; Spectrum
          </p>

          <ol className="mt-4 space-y-3">
            {mesosphere.plate.meteoroids.map((m) => {
              const id = m.id as MeteorCompositionId;
              const isSelected = composition === id;
              const spec = METEOR_SPECS[id];
              return (
                <li key={m.id}>
                  <button
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => selectComposition(id)}
                    className={`block w-full border-l-2 py-4 pr-2 pl-4 text-left transition-colors ${
                      isSelected
                        ? "border-[var(--color-brass)] bg-[var(--color-cloud)]/[0.06]"
                        : "border-[var(--color-cloud)]/16 hover:border-[var(--color-cloud)]/45 hover:bg-[var(--color-cloud)]/[0.03]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <span className="flex items-center gap-2.5">
                            <span
                              className="inline-block h-2.5 w-4 shrink-0"
                              style={{ backgroundColor: m.colorHex }}
                              aria-hidden="true"
                            />
                            <span className="atlas-display text-2xl text-[var(--color-cloud)]">
                              {m.name}
                            </span>
                          </span>
                          <span className="atlas-mono text-[var(--color-brass)]">
                            {m.altitudeKm}
                          </span>
                        </div>

                        <p className="mt-1.5 font-mono text-xs text-[var(--color-cloud)]/90">
                          {m.composition} · {spec.densityKgM3.toLocaleString("en-US")} kg/m³
                        </p>
                        <p className="mt-1.5 text-xs leading-relaxed text-[var(--color-cloud-soft)]">
                          {m.note}
                        </p>

                        {/* L4 Mini Spectral Barcode for each composition */}
                        <div className="mt-3 flex items-center gap-2">
                          <span className="atlas-mono text-[9px] text-[var(--color-cloud-soft)]">
                            LINES
                          </span>
                          <div className="relative h-2 flex-1 bg-[#080C15]">
                            {spec.lines.map((line) => (
                              <span
                                key={`${line.element}-${line.nm}`}
                                style={{
                                  left: `${clamp(((line.nm - 380) / 320) * 100, 2, 98).toFixed(1)}%`,
                                  backgroundColor: line.hex,
                                }}
                                className="absolute inset-y-0 w-[3px] -translate-x-1/2"
                              />
                            ))}
                          </div>
                        </div>
                      </div>

                      {/* Curated halo-free L3 Nano Banana Archival Specimen Plates (Chondrite + Iron) */}
                      {id === "chondrite" ? (
                        <Image
                          src="/assets/specimens/meteor-chondrite.png"
                          alt="Archival stony chondrite meteorite specimen showing dark fusion crust and silicate chondrules"
                          width={460}
                          height={460}
                          unoptimized
                          className="h-20 w-20 shrink-0 object-contain drop-shadow-[0_10px_22px_rgba(8,12,21,0.65)]"
                        />
                      ) : id === "iron" ? (
                        <Image
                          src="/assets/specimens/meteor-iron.png"
                          alt="Archival iron-nickel meteorite specimen showing Widmanstätten pattern"
                          width={380}
                          height={380}
                          unoptimized
                          className="h-20 w-20 shrink-0 object-contain drop-shadow-[0_10px_22px_rgba(8,12,21,0.65)]"
                        />
                      ) : null}
                    </div>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>

        {/* Rare Upper-Mesosphere Phenomena Notes */}
        <div className="border-t border-[var(--color-cloud)]/16 pt-5">
          <p className="atlas-mono text-[var(--color-brass)]">
            Rare Mesospheric Phenomena (50 – 90 km)
          </p>
          <div className="mt-4 space-y-4">
            {mesosphere.plate.phenomena.map((p) => (
              <div key={p.name} className="border-l border-[var(--color-cloud)]/24 pl-4">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm font-medium text-[var(--color-cloud)]">{p.name}</span>
                  <span className="atlas-mono text-[var(--color-brass)]">{p.altitude}</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--color-cloud-soft)] sm:text-sm">
                  {p.note}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

"use client";

import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Mesh, Program, Renderer, Texture, Triangle, type OGLRenderingContext } from "ogl";
import { useEffect, useRef } from "react";
import { axis } from "@/lib/axis";
import { loadAndDecodeAsset } from "@/lib/asset-preloader";
import { byTier, env, initEnv } from "@/lib/env";
import { onZoneHydrated } from "@/lib/hydrated";
import { reportGlScale } from "@/lib/live-fetch";
import { clamp, damp } from "@/lib/math";
import { pointer } from "@/lib/pointer";
import { scroll } from "@/lib/scroll";
import { getSkyState } from "@/lib/sky-store";
import { lunarPhaseAt } from "@/lib/solar";
import { pushSkyGust, stageState, triggerClickMeteor } from "@/lib/stage-state";
import { addTick } from "@/lib/ticker";
import { skyFragment, skyVertex } from "./skyShaders";

/**
 * Compile and link asynchronously via KHR_parallel_shader_compile so main-thread
 * frame budget stays clear during boot.
 */
function warmProgram(gl: OGLRenderingContext, vs: string, fs: string): Promise<void> {
  const ext = gl.getExtension("KHR_parallel_shader_compile") as {
    COMPLETION_STATUS_KHR: number;
  } | null;
  if (!ext) return Promise.resolve();

  const make = (type: number, src: string) => {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    return shader;
  };

  const v = make(gl.VERTEX_SHADER, vs);
  const f = make(gl.FRAGMENT_SHADER, fs);
  const p = gl.createProgram();
  if (!v || !f || !p) return Promise.resolve();

  gl.attachShader(p, v);
  gl.attachShader(p, f);
  gl.linkProgram(p);

  return new Promise<void>((resolve) => {
    const check = () => {
      if (!gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR)) {
        window.setTimeout(check, 36);
        return;
      }
      gl.deleteProgram(p);
      gl.deleteShader(v);
      gl.deleteShader(f);
      resolve();
    };
    check();
  });
}

/**
 * Single-context Pure-Dynamic 3D WebGL Atmospheric Stage for Nº 02 · Langit.
 * - Volumetric backlit clouds, 3D phased moon, crepuscular god-rays, cursor-reactive
 *   wind eddies (uGusts[8]), cursor-deflected aurora curtains, and floating 90 km airglow.
 * - Zero GPU draws while opaque rag-paper zones (02 · Cahaya, 03 · Padang, 09 · Kembali)
 *   cover the viewport; adaptive DPR governor keeps frame times smooth.
 */
export function SkyStage() {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    initEnv();
    const container = hostRef.current;
    if (!container) return;

    let renderer: Renderer;
    try {
      renderer = new Renderer({
        dpr: 1,
        alpha: false,
        antialias: false,
        depth: false,
        stencil: false,
        powerPreference: "high-performance",
      });
    } catch {
      reportGlScale(null);
      stageState.ready = true;
      window.dispatchEvent(new Event("langit:gl-ready"));
      return;
    }

    const gl = renderer.gl;
    if (!gl) {
      reportGlScale(null);
      stageState.ready = true;
      window.dispatchEvent(new Event("langit:gl-ready"));
      return;
    }

    const canvas = gl.canvas as HTMLCanvasElement;
    canvas.style.display = "block";
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    container.appendChild(canvas);

    // Crisp retina DPR budget — Hybrid 2.5D texture shading cruises at locked 60 FPS
    const dprMax = byTier(1.5, 1.25, 1.0);
    let scale = byTier(1.0, 0.92, 0.80);
    const minScale = byTier(0.72, 0.62, 0.52);
    const tierValue = env.tier === "high" ? 2 : env.tier === "mid" ? 1 : 0;

    // Hybrid 2.5D illustrated cloudscape textures (NPOT WebGL1+WebGL2 safe linear clamp)
    const makeTex = () =>
      new Texture(gl, {
        image: new Uint8Array([0, 0, 0, 0]),
        width: 1,
        height: 1,
        generateMipmaps: false,
        minFilter: gl.LINEAR,
        magFilter: gl.LINEAR,
        wrapS: gl.CLAMP_TO_EDGE,
        wrapT: gl.CLAMP_TO_EDGE,
        flipY: true,
      });

    const texFar = makeTex();
    const texUpper = makeTex();
    const texMid = makeTex();
    const texDepth = makeTex();
    const texMidFront = makeTex();
    const texNear = makeTex();
    const texExtremeNear = makeTex();

    // OGL Program.js checks Array.isArray(uniform.value) for vec4[] array uniforms.
    const gustBuf: number[] = new Array<number>(32).fill(0);
    for (let i = 0; i < 8; i++) {
      gustBuf[i * 4 + 0] = 0.5;
      gustBuf[i * 4 + 1] = 0.5;
      gustBuf[i * 4 + 2] = -20;
      gustBuf[i * 4 + 3] = 0;
    }

    const uniforms = {
      uViewport: { value: [1, 1] },
      uTime: { value: 0 },
      uAltitude: { value: 0 },
      uHeroMode: { value: 1 },
      uHeroScroll: { value: 0 },
      uRelease: { value: 0 },
      uReturnBlend: { value: 0 },
      uZenith: { value: [0.106, 0.224, 0.373] },
      uMid: { value: [0.173, 0.337, 0.522] },
      uHorizon: { value: [0.863, 0.898, 0.925] },
      uSunDisc: { value: [0.969, 0.961, 0.941] },
      uSunUv: { value: [0.7, 0.72] },
      uSunEl: { value: 42 },
      uMoonPhase: { value: 0.28 },
      uCloud: { value: 0.3 },
      uWind: { value: [0.4, 0.1] },
      uScrollY: { value: 0 },
      uTier: { value: tierValue },
      uKp: { value: stageState.auroraKp },
      uReduced: { value: env.reduced ? 1 : 0 },
      uPointer: { value: [0.5, 0.5] },
      uGusts: { value: gustBuf },
      uClickMeteor: { value: [0.5, 0.8, -20, -0.45] },
      uTexFar: { value: texFar },
      uTexUpper: { value: texUpper },
      uTexMid: { value: texMid },
      uTexDepth: { value: texDepth },
      uTexMidFront: { value: texMidFront },
      uTexNear: { value: texNear },
      uTexExtremeNear: { value: texExtremeNear },
      uTexReady: { value: 0 },
    };

    let mesh: Mesh | null = null;
    let disposed = false;
    let loadedTexCount = 0;
    let texturesReady = false;
    let fullFrameRendered = false;

    const loadTexImage = (tex: Texture, src: string) => {
      void loadAndDecodeAsset(src).then((img) => {
        if (disposed) return;
        if (img) {
          tex.image = img;
          tex.needsUpdate = true;
        }
        loadedTexCount += 1;
        if (loadedTexCount >= 7) {
          texturesReady = true;
          stageState.texturesReady = true;
        }
      });
    };

    loadTexImage(texFar, "/assets/hero/clouds-far-horizon.webp");
    loadTexImage(texUpper, "/assets/hero/clouds-upper.webp");
    loadTexImage(texMid, "/assets/hero/cloudscape-mid.webp");
    loadTexImage(texDepth, "/assets/hero/cloudscape-depth.webp");
    loadTexImage(texMidFront, "/assets/hero/clouds-mid-front.webp");
    loadTexImage(texNear, "/assets/hero/clouds-near.webp");
    loadTexImage(texExtremeNear, "/assets/hero/clouds-extreme-near.webp");

    void warmProgram(gl, skyVertex, skyFragment).then(() => {
      if (disposed) return;
      const program = new Program(gl, {
        vertex: skyVertex,
        fragment: skyFragment,
        uniforms,
        depthTest: false,
        depthWrite: false,
      });
      mesh = new Mesh(gl, { geometry: new Triangle(gl), program });
    });

    let width = 0;
    let height = 0;

    const resize = (force = false) => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (!force && w === width && h === height) return;
      width = Math.max(1, w);
      height = Math.max(1, h);
      const effectiveDpr = Math.min(window.devicePixelRatio || 1, dprMax) * scale;
      renderer.dpr = effectiveDpr;
      renderer.setSize(width, height);
      uniforms.uViewport.value = [width, height];
      reportGlScale(effectiveDpr);
    };
    resize(true);

    const ro = new ResizeObserver(() => resize());
    ro.observe(container);

    // Document y-bounds of the see-through sky zones so opaque paper zones cost 0 GPU draws.
    const bounds = { nowEnd: 0, releaseStart: Infinity, thermoEnd: Infinity, returnTop: Infinity };
    const measure = () => {
      const sy = window.scrollY;
      const nowEl = document.getElementById("now");
      const relEl = document.getElementById("release");
      const thermoEl = document.getElementById("thermosphere");
      const retEl = document.getElementById("return");
      const relBox = relEl?.parentElement?.classList.contains("pin-spacer")
        ? relEl.parentElement
        : relEl;

      bounds.nowEnd = nowEl ? nowEl.getBoundingClientRect().bottom + sy : 0;
      bounds.releaseStart = relBox ? relBox.getBoundingClientRect().top + sy : Infinity;
      bounds.thermoEnd = thermoEl ? thermoEl.getBoundingClientRect().bottom + sy : Infinity;
      bounds.returnTop = retEl ? retEl.getBoundingClientRect().top + sy : bounds.thermoEnd;
    };
    measure();
    ScrollTrigger.addEventListener("refresh", measure);
    const offZones = onZoneHydrated(() => {
      window.requestAnimationFrame(measure);
    });
    const bodyRo = new ResizeObserver(() => measure());
    bodyRo.observe(document.body);

    // Clicking or swiftly sweeping across open sky spawns organic atmospheric wind eddies.
    let lastSweepGust = 0;
    const onPointerDown = (e: PointerEvent) => {
      if (env.reduced) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("button, a, input, [data-sticker], [role='slider']")) return;
      pushSkyGust(e.clientX, e.clientY, 0.92);
      // Clicking open upper sky during twilight or night launches a luminous shooting star
      if (scroll.y < bounds.nowEnd + 80 && e.clientY < window.innerHeight * 0.62) {
        if (getSkyState().solar.elevationDeg < 6) {
          triggerClickMeteor(e.clientX, e.clientY);
        }
      }
    };
    const onPointerMove = (e: PointerEvent) => {
      if (env.reduced || !pointer.active) return;
      const speed = Math.hypot(e.movementX || 0, e.movementY || 0);
      if (speed > 26 && stageState.clock - lastSweepGust > 0.32) {
        lastSweepGust = stageState.clock;
        pushSkyGust(e.clientX, e.clientY, clamp(speed / 65, 0.35, 0.82));
      }
    };
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    let lost = false;
    const onLost = (e: Event) => {
      e.preventDefault();
      lost = true;
      document.documentElement.removeAttribute("data-gl");
      canvas.style.visibility = "hidden";
      reportGlScale(null);
    };
    canvas.addEventListener("webglcontextlost", onLost);

    let visible = true;
    let firstFrame = true;
    let warmElapsed = 0;
    let frameCount = 0;
    let frameSum = 0;
    let smoothPtrX = 0.5;
    let smoothPtrY = 0.5;
    let smoothHeroScroll = clamp(window.scrollY / Math.max(1, window.innerHeight), 0, 1.15);

    const off = addTick((time, dt) => {
      stageState.clock = env.reduced ? 12.0 : time;
      if (lost || !mesh) return;

      const y = scroll.y;
      // Keep Hero 7-layer cloudscape active 220px past #now so scroll-up re-entry smoothly closes the parted clouds
      const inHero = y < bounds.nowEnd + 220;
      const inAscent = y + height > bounds.releaseStart - 24 && y < bounds.returnTop + height * 0.55;
      const shouldShow = inHero || inAscent;
      // Begin smoothly lowering & dissolving Earth's bottom limb 38% of a viewport
      // BEFORE #return enters from the bottom so 08 -> 09 has zero horizontal seam.
      const returnBlend = clamp(
        (y + height * 1.38 - bounds.returnTop) / Math.max(1, height * 0.85),
        0,
        1,
      );

      // Keep smoothHeroScroll parked at parted state (1.15) while scrolled below Hero so
      // scrolling back UP or returning to 0 m smoothly sweeps the 7 cloud curtains back together!
      if (!inHero) {
        smoothHeroScroll = 1.15;
      }

      if (shouldShow !== visible) {
        visible = shouldShow;
        canvas.style.visibility = shouldShow ? "visible" : "hidden";
      }
      const needsWarmRender = firstFrame || (texturesReady && !fullFrameRendered);
      if (!shouldShow && !needsWarmRender) return;
      if (stageState.held && !needsWarmRender) return;

      const snap = getSkyState();
      const { solar, weather } = snap;
      const pal = solar.palette;
      const moon = lunarPhaseAt(snap.utcMs);

      const elClamped = clamp(solar.elevationDeg, -18, 90);
      const theta =
        elClamped >= 0
          ? solar.side === "east"
            ? Math.PI - (elClamped / 90) * (Math.PI / 2)
            : (elClamped / 90) * (Math.PI / 2)
          : solar.side === "east"
            ? Math.PI + (Math.abs(elClamped) / 18) * 0.24
            : -(Math.abs(elClamped) / 18) * 0.24;

      const sunU = stageState.sunScreenReady
        ? stageState.sunScreenUv[0]
        : 0.5 + 0.28 * Math.cos(theta);
      const sunV = stageState.sunScreenReady
        ? stageState.sunScreenUv[1]
        : 0.44 + 0.16 * Math.sin(theta);

      const windRad = (weather.data.windDeg * Math.PI) / 180;
      const windSpeed = clamp(weather.data.windKmh / 30, 0.18, 2.2);

      // Weighty cinema inertia (damp ~2.6) for buttery-smooth aerial camera pan + reversible scroll dive (damp 3.0)
      const targetPtrX = pointer.active ? clamp(pointer.x / Math.max(1, width), 0, 1) : 0.5;
      const targetPtrY = pointer.active ? clamp(1 - pointer.y / Math.max(1, height), 0, 1) : 0.5;
      smoothPtrX = env.reduced ? 0.5 : damp(smoothPtrX, targetPtrX, 2.6, dt);
      smoothPtrY = env.reduced ? 0.5 : damp(smoothPtrY, targetPtrY, 2.6, dt);

      const targetHeroScroll = clamp(y / Math.max(1, height), 0, 1.15);
      if (inHero) {
        smoothHeroScroll = env.reduced
          ? targetHeroScroll
          : damp(smoothHeroScroll, targetHeroScroll, 3.0, dt);
      }

      for (let i = 0; i < 8; i++) {
        const g = stageState.gusts[i];
        gustBuf[i * 4 + 0] = g.x;
        gustBuf[i * 4 + 1] = g.y;
        gustBuf[i * 4 + 2] = g.t;
        gustBuf[i * 4 + 3] = g.strength;
      }

      const cm = stageState.clickMeteor;
      uniforms.uClickMeteor.value = [cm.x, cm.y, cm.t, cm.angle];

      uniforms.uTime.value = stageState.clock;
      uniforms.uAltitude.value = inHero ? 0 : axis.altitudeMetres;
      uniforms.uHeroMode.value = inHero ? 1 : 0;
      uniforms.uHeroScroll.value = inHero ? smoothHeroScroll : 1.15;
      uniforms.uRelease.value = stageState.releaseProgress;
      uniforms.uReturnBlend.value = inHero ? 0 : returnBlend;
      uniforms.uZenith.value = pal.zenithRgb;
      uniforms.uMid.value = pal.midRgb;
      uniforms.uHorizon.value = pal.horizonRgb;
      uniforms.uSunDisc.value = [
        clamp(pal.zenithRgb[0] * 0.1 + 0.94, 0, 1),
        clamp(0.76 + clamp(solar.elevationDeg / 45, 0, 1) * 0.2, 0, 1),
        clamp(0.56 + clamp(solar.elevationDeg / 45, 0, 1) * 0.38, 0, 1),
      ];
      uniforms.uSunUv.value = [sunU, sunV];
      uniforms.uSunEl.value = solar.elevationDeg;
      uniforms.uMoonPhase.value = moon.phase;
      uniforms.uCloud.value = clamp(weather.data.cloudPct / 100, 0, 1);
      uniforms.uWind.value = [Math.sin(windRad) * windSpeed, Math.cos(windRad) * windSpeed * 0.2];
      uniforms.uScrollY.value = y;
      uniforms.uKp.value = env.reduced
        ? stageState.auroraKp
        : damp(uniforms.uKp.value, stageState.auroraKp, 4.5, dt);
      uniforms.uReduced.value = env.reduced ? 1 : 0;
      uniforms.uPointer.value = [smoothPtrX, smoothPtrY];
      if (texturesReady) {
        // When warming up behind SkyPreloader (or reduced motion), snap uTexReady = 1 immediately
        // so the full 7-layer illustrated cloudscape is already 100% visible the instant the veil lifts!
        uniforms.uTexReady.value =
          env.reduced || stageState.held || !fullFrameRendered
            ? 1
            : damp(uniforms.uTexReady.value, 1, 5.5, dt);
      }

      renderer.render({ scene: mesh });

      if (firstFrame) {
        firstFrame = false;
        document.documentElement.setAttribute("data-gl", "");
      }
      if (texturesReady && !fullFrameRendered) {
        fullFrameRendered = true;
        stageState.ready = true;
        window.dispatchEvent(new Event("langit:gl-ready"));
      }

      warmElapsed += dt;
      if (warmElapsed > 1.8 && scale > minScale) {
        frameCount += 1;
        frameSum += dt;
        if (frameCount >= 45) {
          if (frameSum / frameCount > 0.0195) {
            scale = Math.max(minScale, scale - 0.1);
            resize(true);
          }
          frameCount = 0;
          frameSum = 0;
        }
      }
    });

    return () => {
      disposed = true;
      off();
      ro.disconnect();
      bodyRo.disconnect();
      offZones();
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      ScrollTrigger.removeEventListener("refresh", measure);
      canvas.removeEventListener("webglcontextlost", onLost);
      document.documentElement.removeAttribute("data-gl");
      reportGlScale(null);
      gl.deleteTexture(texFar.texture);
      gl.deleteTexture(texUpper.texture);
      gl.deleteTexture(texMid.texture);
      gl.deleteTexture(texDepth.texture);
      gl.deleteTexture(texMidFront.texture);
      gl.deleteTexture(texNear.texture);
      gl.deleteTexture(texExtremeNear.texture);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      canvas.remove();
    };
  }, []);

  return (
    <div
      ref={hostRef}
      data-sky-stage=""
      className="pointer-events-none fixed inset-x-0 top-0 z-0 h-lvh will-change-transform"
      aria-hidden="true"
    />
  );
}

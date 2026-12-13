import { Suspense } from "react";
import { BalloonCompanion } from "@/components/balloon/BalloonCompanion";
import { AtmosphericDrift } from "@/components/canvas/AtmosphericDrift";
import { Altimeter } from "@/components/chrome/Altimeter";
import { AltitudeWhisper } from "@/components/chrome/AltitudeWhisper";
import { DebugHud } from "@/components/chrome/DebugHud";
import { Reticle } from "@/components/chrome/Reticle";
import { SkyHeader } from "@/components/chrome/SkyHeader";
import { SkyPreloader } from "@/components/chrome/SkyPreloader";
import { SkyStage } from "@/components/gl/SkyStage";
import { Experience } from "@/components/providers/Experience";
import { MotionManager } from "@/components/providers/MotionManager";
import { SkyStickerManager } from "@/components/providers/SkyStickerManager";
import { ZoneHydrated } from "@/components/providers/ZoneHydrated";
import { Field } from "@/components/sections/Field";
import { Mesosphere } from "@/components/sections/Mesosphere";
import { Now } from "@/components/sections/Now";
import { Release } from "@/components/sections/Release";
import { Return } from "@/components/sections/Return";
import { Scattering } from "@/components/sections/Scattering";
import { Stratosphere } from "@/components/sections/Stratosphere";
import { Thermosphere } from "@/components/sections/Thermosphere";
import { Troposphere } from "@/components/sections/Troposphere";

/**
 * Selective hydration page architecture (`01-shared-engine.md`):
 * - Experience boots Lenis, pointer, and the altitude axis first.
 * - SkyPreloader calibrates barometric datum on first visit (skipped on repeat / ?t= / reduced).
 * - SkyStage mounts the single OGL WebGL atmospheric context (`fixed z-0`).
 * - Each zone sits inside its own Suspense boundary above the stage (`relative z-10`).
 */
export default function Page() {
  return (
    <>
      <Experience />
      <a href="#scattering" className="skip-link atlas-mono">
        Skip to content
      </a>
      <SkyPreloader />
      <SkyStage />
      <AtmosphericDrift />
      <SkyHeader />
      <Altimeter />
      <AltitudeWhisper />
      <BalloonCompanion />

      <main id="main" className="relative z-10">
        <Now />
        <Suspense fallback={null}>
          <Scattering />
          <ZoneHydrated id="scattering" />
        </Suspense>
        <Suspense fallback={null}>
          <Field />
          <ZoneHydrated id="field" />
        </Suspense>
        <Suspense fallback={null}>
          <Release />
          <ZoneHydrated id="release" />
        </Suspense>
        <Suspense fallback={null}>
          <Troposphere />
          <ZoneHydrated id="troposphere" />
        </Suspense>
        <Suspense fallback={null}>
          <Stratosphere />
          <ZoneHydrated id="stratosphere" />
        </Suspense>
        <Suspense fallback={null}>
          <Mesosphere />
          <ZoneHydrated id="mesosphere" />
        </Suspense>
        <Suspense fallback={null}>
          <Thermosphere />
          <ZoneHydrated id="thermosphere" />
        </Suspense>
      </main>

      <Suspense fallback={null}>
        <Return />
        <ZoneHydrated id="return" />
      </Suspense>

      <div className="grain" aria-hidden="true" />
      <Reticle />
      <SkyStickerManager />
      <MotionManager />
      <DebugHud />
    </>
  );
}

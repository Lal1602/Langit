"use client";

import { useSyncExternalStore } from "react";
import { atmosphereAt } from "./isa";
import { clamp, lerp, smoothstep } from "./math";

/**
 * Full 3-regime synthetic atmospheric & magnetospheric audio engine (default OFF):
 * - AudioContext is NEVER created or resumed until explicit user interaction
 *   (clicking the audio instrument in SkyHeader).
 * - Regime 1 (0–12 km · Troposphere): bandpass-filtered pink-noise wind modulated
 *   by live surface wind speed and scroll velocity.
 * - Regime 2 (12–50 km · Stratosphere): low-pass attenuation matching ISA air
 *   density decay + sharp muffled low-pass latex snap at balloon burst.
 * - Regime 3 (50–100 km · Mesosphere & Thermosphere): mechanical sound dies out;
 *   switches truthfully to a soft radio-to-audio translation of magnetospheric
 *   VLF dawn-chorus whistles & geomagnetic beat hum modulated by aurora Kp (1–9),
 *   plus optional VHF meteor-scatter radio pings when launching meteors in Fig. 3.
 */

export type AudioRegime = "wind" | "thin" | "vlf";

export function audioRegimeAt(altitudeMetres: number, zoneId: string): AudioRegime {
  if (zoneId === "return") return "wind";
  if (altitudeMetres >= 50000) return "vlf";
  if (altitudeMetres >= 12000) return "thin";
  return "wind";
}

const listeners = new Set<() => void>();
let enabled = false;

interface AudioRig {
  ctx: AudioContext;
  master: GainNode;
  windGain: GainNode;
  bandpass: BiquadFilterNode;
  lowpass: BiquadFilterNode;
  source: AudioBufferSourceNode;
  vlfHumGain: GainNode;
  vlfFilter: BiquadFilterNode;
  vlfOscA: OscillatorNode;
  vlfOscB: OscillatorNode;
  nextChirpAt: number;
  chirpSeed: number;
}

let rig: AudioRig | null = null;

function emit() {
  listeners.forEach((l) => l());
}

function nextRand(active: AudioRig): number {
  active.chirpSeed = (Math.imul(active.chirpSeed, 1664525) + 1013904223) >>> 0;
  return active.chirpSeed / 4294967296;
}

function createPinkNoiseBuffer(ctx: AudioContext): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = sampleRate * 4; // 4-second seamless loop buffer
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);

  // Paul Kellet's pink-noise IIR approximation driven by deterministic white noise
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;
  let seed = 0x51a7c3d1;

  for (let i = 0; i < length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const white = (seed / 4294967296) * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.969 * b2 + white * 0.153852;
    b3 = 0.8665 * b3 + white * 0.3104856;
    b4 = 0.55 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.016898;
    const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.05;
    b6 = white * 0.115926;
    data[i] = clamp(pink, -1, 1);
  }

  // Short crossfade at loop seam to prevent any click on wraparound
  const fadeSamples = Math.min(2048, Math.floor(length * 0.05));
  for (let i = 0; i < fadeSamples; i++) {
    const t = i / fadeSamples;
    data[i] = data[i] * t + data[length - fadeSamples + i] * (1 - t);
  }

  return buffer;
}

function ensureRig(): AudioRig | null {
  if (rig) return rig;
  if (typeof window === "undefined") return null;
  const AudioCtx =
    window.AudioContext ||
    (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;

  try {
    const ctx = new AudioCtx();

    const master = ctx.createGain();
    master.gain.value = 0.0001;
    master.connect(ctx.destination);

    // Bus 1: Tropospheric/Stratospheric wind pink noise
    const source = ctx.createBufferSource();
    source.buffer = createPinkNoiseBuffer(ctx);
    source.loop = true;

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = "bandpass";
    bandpass.frequency.value = 340;
    bandpass.Q.value = 1.1;

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = "lowpass";
    lowpass.frequency.value = 1600;
    lowpass.Q.value = 0.6;

    const windGain = ctx.createGain();
    windGain.gain.value = 0.85;

    source.connect(bandpass);
    bandpass.connect(lowpass);
    lowpass.connect(windGain);
    windGain.connect(master);
    source.start();

    // Bus 2: Magnetospheric VLF slow geomagnetic beat hum (> 50 km only)
    const vlfOscA = ctx.createOscillator();
    vlfOscA.type = "sine";
    vlfOscA.frequency.value = 164;

    const vlfOscB = ctx.createOscillator();
    vlfOscB.type = "sine";
    vlfOscB.frequency.value = 165.35;

    const vlfFilter = ctx.createBiquadFilter();
    vlfFilter.type = "lowpass";
    vlfFilter.frequency.value = 380;
    vlfFilter.Q.value = 0.7;

    const vlfHumGain = ctx.createGain();
    vlfHumGain.gain.value = 0.0001;

    vlfOscA.connect(vlfFilter);
    vlfOscB.connect(vlfFilter);
    vlfFilter.connect(vlfHumGain);
    vlfHumGain.connect(master);
    vlfOscA.start();
    vlfOscB.start();

    rig = {
      ctx,
      master,
      windGain,
      bandpass,
      lowpass,
      source,
      vlfHumGain,
      vlfFilter,
      vlfOscA,
      vlfOscB,
      nextChirpAt: ctx.currentTime + 0.8,
      chirpSeed: 0x3f8c2a91,
    };
    return rig;
  } catch {
    return null;
  }
}

/** Fires one delicate rising-tone magnetospheric VLF dawn-chorus harmonic chirp. */
function scheduleVlfChirp(active: AudioRig, presence: number, kpNorm: number) {
  const { ctx, master } = active;
  const now = ctx.currentTime;

  const baseFreq = lerp(520, 880, nextRand(active)) + kpNorm * 240;
  const endFreq = baseFreq * lerp(1.38, 1.95, nextRand(active));
  const dur = lerp(0.32, 0.72, nextRand(active));

  const osc = ctx.createOscillator();
  osc.type = nextRand(active) > 0.65 ? "triangle" : "sine";
  osc.frequency.setValueAtTime(baseFreq, now);
  osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur);

  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime((baseFreq + endFreq) * 0.5, now);
  filter.Q.value = 4.2;

  const envGain = ctx.createGain();
  const peak = clamp((0.09 + kpNorm * 0.11) * presence, 0.0001, 0.22);
  envGain.gain.setValueAtTime(0.0001, now);
  envGain.gain.linearRampToValueAtTime(peak, now + dur * 0.34);
  envGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

  osc.connect(filter);
  filter.connect(envGain);
  envGain.connect(master);

  osc.start(now);
  osc.stop(now + dur + 0.04);
}

export function isSoundOn(): boolean {
  return enabled;
}

export function setSoundEnabled(next: boolean): boolean {
  if (next === enabled) return enabled;

  if (next) {
    const active = ensureRig();
    if (!active) {
      enabled = false;
      emit();
      return false;
    }
    if (active.ctx.state === "suspended") {
      void active.ctx.resume();
    }
    const now = active.ctx.currentTime;
    active.master.gain.cancelScheduledValues(now);
    active.master.gain.setTargetAtTime(0.11, now, 0.25);
    enabled = true;
  } else {
    enabled = false;
    if (rig) {
      const now = rig.ctx.currentTime;
      rig.master.gain.cancelScheduledValues(now);
      rig.master.gain.setTargetAtTime(0.0001, now, 0.16);
    }
  }

  emit();
  return enabled;
}

export function toggleSound(): boolean {
  return setSoundEnabled(!enabled);
}

/**
 * Modulates wind and VLF chorus smoothly from Experience's shared gsap.ticker loop.
 * Zero-cost no-op when audio is disabled.
 */
export function updateAudioEnvironment(
  altitudeMetres: number,
  windKmh: number,
  scrollVelocity: number,
  auroraKp = 4,
  zoneId = "now",
) {
  if (!enabled || !rig || rig.ctx.state !== "running") return;

  const now = rig.ctx.currentTime;
  const isa = atmosphereAt(altitudeMetres);
  const inReturn = zoneId === "return";

  // 1. Mechanical wind bus (0–50 km, fading into thin vacuum silence above 48 km)
  const airPresence =
    clamp(Math.pow(isa.densityRatio, 0.32), 0, 1) * (1 - smoothstep(42000, 56000, altitudeMetres));
  const windEnergy = clamp(windKmh / 35, 0.18, 1.25);
  const scrollRush = clamp(Math.abs(scrollVelocity) * 0.012, 0, 0.45);

  const targetWind = Math.max(
    0.0001,
    (0.42 + windEnergy * 0.42 + scrollRush * 0.35) * airPresence,
  );
  const targetBand = 240 + windEnergy * 240 + scrollRush * 320;
  const targetLow = 260 + airPresence * 1900;

  rig.windGain.gain.setTargetAtTime(targetWind, now, 0.18);
  rig.bandpass.frequency.setTargetAtTime(targetBand, now, 0.18);
  rig.lowpass.frequency.setTargetAtTime(targetLow, now, 0.18);

  // 2. Magnetospheric VLF radio-to-audio translation bus (50–100 km, muted in Return)
  const vlfPresence = inReturn ? 0 : smoothstep(48000, 68000, altitudeMetres);
  const kpNorm = clamp((auroraKp - 1) / 8, 0, 1);

  const targetVlfHum = Math.max(0.0001, vlfPresence * (0.07 + kpNorm * 0.095));
  rig.vlfHumGain.gain.setTargetAtTime(targetVlfHum, now, 0.35);
  rig.vlfOscB.frequency.setTargetAtTime(165.1 + kpNorm * 2.1, now, 0.4);
  rig.vlfFilter.frequency.setTargetAtTime(320 + kpNorm * 260, now, 0.4);

  // Sporadic VLF dawn-chorus chirps intensify & quicken gently with solar storm Kp
  if (vlfPresence > 0.18 && now >= rig.nextChirpAt) {
    scheduleVlfChirp(rig, vlfPresence, kpNorm);
    const minGap = lerp(2.1, 0.78, kpNorm);
    const maxGap = lerp(4.2, 1.85, kpNorm);
    rig.nextChirpAt = now + lerp(minGap, maxGap, nextRand(rig));
  } else if (vlfPresence <= 0.18) {
    rig.nextChirpAt = now + 0.65;
  }
}

/**
 * Short, heavily muffled low-pass latex snap fired when the balloon bursts in
 * thin stratospheric air (~7–12 hPa). Respects mute strictly (no-op if sound is OFF).
 */
export function triggerBurstSound() {
  if (!enabled || !rig || rig.ctx.state !== "running") return;

  const { ctx } = rig;
  const now = ctx.currentTime;

  // 220 ms shaped white-noise impulse heavily muffled through a descending 340->95 Hz low-pass filter
  const len = Math.floor(ctx.sampleRate * 0.22);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let seed = 0x7b29c41f;
  for (let i = 0; i < len; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const white = (seed / 4294967296) * 2 - 1;
    const envCurve = Math.exp(-i / (ctx.sampleRate * 0.032));
    data[i] = white * envCurve;
  }

  const src = ctx.createBufferSource();
  src.buffer = buf;

  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(340, now);
  filter.frequency.exponentialRampToValueAtTime(95, now + 0.18);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.16, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  src.start(now);
  src.stop(now + 0.22);
}

/**
 * Brief VHF meteor-scatter Doppler radio ping (like Graves 143.05 MHz radar echoes
 * bouncing off ionized mesospheric plasma trails). Strictly silent when audio is OFF.
 */
export function triggerMeteorSound(
  composition: "chondrite" | "iron" | "comet",
  speedKmS: number,
) {
  if (!enabled || !rig || rig.ctx.state !== "running") return;

  const { ctx } = rig;
  const now = ctx.currentTime;
  const speedFrac = clamp((speedKmS - 11) / 61, 0, 1);

  const startHz =
    composition === "iron"
      ? lerp(680, 920, speedFrac)
      : composition === "comet"
        ? lerp(1080, 1520, speedFrac)
        : lerp(860, 1240, speedFrac);
  const endHz = startHz * lerp(0.76, 0.62, speedFrac);
  const dur = composition === "iron" ? 0.44 : composition === "comet" ? 0.26 : 0.34;

  const osc = ctx.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(startHz, now);
  osc.frequency.exponentialRampToValueAtTime(endHz, now + dur);

  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.setValueAtTime((startHz + endHz) * 0.5, now);
  bp.Q.value = 5.5;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.032, now + 0.018);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

  osc.connect(bp);
  bp.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + dur + 0.04);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useSoundOn(): boolean {
  return useSyncExternalStore(subscribe, isSoundOn, () => false);
}

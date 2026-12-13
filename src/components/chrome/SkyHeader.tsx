"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AtlasMenu } from "@/components/chrome/AtlasMenu";
import { altimeter, audioCopy, site } from "@/content/copy";
import { audioRegimeAt, toggleSound, useSoundOn, type AudioRegime } from "@/lib/audio";
import { axis, formatAltitude } from "@/lib/axis";
import { ASCENT_RATE_MS, formatMissionClock, getBalloon } from "@/lib/balloon";
import { atmosphereAt } from "@/lib/isa";
import { scroll, scrollToTarget } from "@/lib/scroll";
import { useSkyStore } from "@/lib/sky-store";
import { addTick } from "@/lib/ticker";

/**
 * Center-weighted meteorological chrome bar for Nº 02 · Langit:
 * - Left: active weather station & local clock (plus compact altitude on < lg mobile).
 * - Center: spaced small-caps LANGIT wordmark + live radiosonde Mission Clock
 *   (`T+HH:MM:SS` at 5 m/s, switching to `VACUUM · hPa · km to Kármán` above balloon burst).
 * - Right: 3-cup anemometer Web Audio toggle & Atlas elevation menu trigger.
 *
 * Uses opaque surface-adaptive scrim (zero glassmorphism) and DOM-ref updates
 * per tick (zero React renders per scroll frame).
 */
export function SkyHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  const soundOn = useSoundOn();
  const { station, clockLabel, weather, frozenQaClock } = useSkyStore();

  const headerRef = useRef<HTMLElement>(null);
  const missionRef = useRef<HTMLSpanElement>(null);
  const missionCompactRef = useRef<HTMLSpanElement>(null);
  const mobileAltRef = useRef<HTMLSpanElement>(null);
  const soundBtnRef = useRef<HTMLButtonElement>(null);
  const anemoSvgRef = useRef<SVGSVGElement>(null);
  const vlfSvgRef = useRef<SVGSVGElement>(null);
  const soundLabelRef = useRef<HTMLSpanElement>(null);
  const menuBtnRef = useRef<HTMLButtonElement>(null);
  const openRef = useRef(false);
  const focusedRef = useRef(false);
  const soundOnRef = useRef(soundOn);

  useEffect(() => {
    soundOnRef.current = soundOn;
  }, [soundOn]);

  useEffect(() => {
    openRef.current = menuOpen;
    if (menuOpen && headerRef.current) {
      headerRef.current.removeAttribute("data-hidden");
    }
  }, [menuOpen]);

  useEffect(() => {
    let solid = false;
    let hidden = false;
    let lastMission = "";
    let lastMissionCompact = "";
    let lastMobileAlt = "";
    let lastRegime: AudioRegime | "" = "";
    let lastSoundFlag: boolean | null = null;

    return addTick(() => {
      const header = headerRef.current;
      if (!header) return;

      const wantSolid = scroll.y > 120;
      if (wantSolid !== solid) {
        solid = wantSolid;
        header.toggleAttribute("data-solid", solid);
      }

      if (!openRef.current && !focusedRef.current) {
        const wantHide = scroll.y > 240 && scroll.velocity > 1.6;
        const wantShow = scroll.y <= 240 || scroll.velocity < -1.1;
        if (wantHide && !hidden) {
          hidden = true;
          header.setAttribute("data-hidden", "");
        } else if (wantShow && hidden) {
          hidden = false;
          header.removeAttribute("data-hidden");
        }
      } else if (hidden) {
        hidden = false;
        header.removeAttribute("data-hidden");
      }

      const alt = axis.altitudeMetres;
      const profile = getBalloon();
      let missionText: string;
      let missionCompactText: string;

      if (axis.zoneId === "return") {
        missionText = `RECOVERY · ${formatAltitude(alt)}`;
        missionCompactText = "RECOVERY";
      } else if (alt >= profile.burstMetres) {
        const isa = atmosphereAt(alt);
        const hpaStr = isa.pressureHpa < 0.05 ? "<0.01 hPa" : `${isa.pressureHpa.toFixed(2)} hPa`;
        const remKm = Math.max(0, (100000 - alt) / 1000);
        missionText =
          remKm <= 0.6
            ? `KÁRMÁN LINE · 100.0 KM`
            : `VACUUM · ${hpaStr} · ${remKm.toFixed(1)} KM TO KÁRMÁN`;
        missionCompactText = remKm <= 0.6 ? "KÁRMÁN · 100 KM" : `VACUUM · ${hpaStr}`;
      } else {
        const clockStr = formatMissionClock(alt / ASCENT_RATE_MS);
        missionText = `${altimeter.missionLabel} ${clockStr}`;
        missionCompactText = clockStr;
      }

      if (missionRef.current && missionText !== lastMission) {
        lastMission = missionText;
        missionRef.current.textContent = missionText;
      }
      if (missionCompactRef.current && missionCompactText !== lastMissionCompact) {
        lastMissionCompact = missionCompactText;
        missionCompactRef.current.textContent = missionCompactText;
      }

      const mAltText = formatAltitude(alt);
      if (mobileAltRef.current && mAltText !== lastMobileAlt) {
        lastMobileAlt = mAltText;
        mobileAltRef.current.textContent = mAltText;
      }

      // Truthful acoustic regime indicator: anemometer (0–50 km air) vs VLF magnetospheric radio (>50 km vacuum)
      const regime = audioRegimeAt(alt, axis.zoneId);
      const isSound = soundOnRef.current;
      if (regime !== lastRegime || isSound !== lastSoundFlag) {
        lastRegime = regime;
        lastSoundFlag = isSound;
        const isVlf = regime === "vlf";
        if (anemoSvgRef.current) anemoSvgRef.current.style.display = isVlf ? "none" : "block";
        if (vlfSvgRef.current) vlfSvgRef.current.style.display = isVlf ? "block" : "none";
        if (soundLabelRef.current) {
          soundLabelRef.current.textContent = !isSound ? "Off" : isVlf ? "VLF" : "On";
        }
        if (soundBtnRef.current) {
          soundBtnRef.current.title = !isSound
            ? `${audioCopy.off} — synthetic atmospheric & VLF audio`
            : isVlf
              ? `${audioCopy.on} — ${audioCopy.vlfNote}`
              : `${audioCopy.on} — ${audioCopy.windNote}`;
        }
      }
    });
  }, []);

  const handleCloseMenu = useCallback(() => setMenuOpen(false), []);

  const modeBadge =
    weather.mode === "live" ? "LIVE" : weather.mode === "cached" ? "CACHED" : "MODEL";

  return (
    <>
      <header
        ref={headerRef}
        onFocusCapture={() => {
          focusedRef.current = true;
          headerRef.current?.removeAttribute("data-hidden");
        }}
        onBlurCapture={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            focusedRef.current = false;
          }
        }}
        className="sky-header fixed inset-x-0 top-0 z-[50]"
      >
        <div className="atlas-wrap grid grid-cols-[1fr_auto_1fr] items-center gap-3 py-2.5 sm:py-3">
          {/* Left: Station & clock (desktop) + compact altitude readout (< lg mobile) */}
          <div className="flex min-w-0 items-center gap-3">
            <span className="atlas-mono hidden truncate text-[var(--chrome-muted)] md:inline">
              {station.name} · {clockLabel}
              {frozenQaClock ? " (QA)" : ""} · {modeBadge}
            </span>
            <span className="atlas-mono whitespace-nowrap text-[10px] tracking-[0.06em] text-[var(--chrome-accent)] lg:hidden">
              <span ref={mobileAltRef}>0 m</span>
            </span>
          </div>

          {/* Center: Small-caps wordmark LANGIT + Mission Clock beneath */}
          <div className="flex flex-col items-center text-center">
            <a
              href="#now"
              onClick={(e) => {
                e.preventDefault();
                scrollToTarget("#now", { duration: 1.2 });
              }}
              className="atlas-mono tracking-[0.32em] text-[var(--chrome-ink)] transition-opacity hover:opacity-75"
            >
              {site.name.toUpperCase()}
            </a>
            <span
              ref={missionRef}
              className="atlas-mono mt-0.5 hidden whitespace-nowrap text-[10px] tracking-[0.11em] text-[var(--chrome-accent)] sm:inline"
            >
              {altimeter.missionLabel} T+00:00:00
            </span>
            <span
              ref={missionCompactRef}
              className="atlas-mono mt-0.5 whitespace-nowrap text-[9.5px] tracking-[0.07em] text-[var(--chrome-accent)] sm:hidden"
            >
              T+00:00:00
            </span>
          </div>

          {/* Right: 3-cup anemometer / VLF radio Web Audio toggle & Atlas elevation menu */}
          <div className="flex items-center justify-end gap-2">
            <button
              ref={soundBtnRef}
              type="button"
              onClick={() => toggleSound()}
              aria-pressed={soundOn}
              aria-label={soundOn ? audioCopy.on : audioCopy.off}
              title={soundOn ? `${audioCopy.on} — click to mute` : `${audioCopy.off} — synthetic atmospheric & VLF audio`}
              className="inline-flex min-h-11 min-w-11 items-center justify-center border border-[var(--chrome-rule)] px-2.5 text-[var(--chrome-ink)] transition-colors hover:border-[var(--chrome-accent)]"
            >
              {/* Geometric L4 3-cup meteorological anemometer rotor (0–50 km air) */}
              <svg
                ref={anemoSvgRef}
                className={`h-4 w-4 ${soundOn ? "anemometer-spinning text-[var(--chrome-accent)]" : ""}`}
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="2" fill="currentColor" />
                <line x1="12" y1="10" x2="12" y2="4" stroke="currentColor" strokeWidth="1.25" />
                <path d="M12 2.5 A2.4 2.4 0 0 1 14.4 4.9 L12 4.9 Z" fill="currentColor" />
                <line x1="13.7" y1="13" x2="18.9" y2="16" stroke="currentColor" strokeWidth="1.25" />
                <path d="M20.2 15.2 A2.4 2.4 0 0 1 18.4 18.4 L17.6 16.3 Z" fill="currentColor" />
                <line x1="10.3" y1="13" x2="5.1" y2="16" stroke="currentColor" strokeWidth="1.25" />
                <path d="M3.8 16.8 A2.4 2.4 0 0 1 5.6 13.6 L6.4 15.7 Z" fill="currentColor" />
              </svg>

              {/* Geometric L4 VLF magnetospheric radio-wave glyph (> 50 km vacuum) */}
              <svg
                ref={vlfSvgRef}
                style={{ display: "none" }}
                className={`h-4 w-4 ${soundOn ? "vlf-pulse text-[var(--chrome-accent)]" : ""}`}
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="2" fill="currentColor" />
                <path
                  d="M8.5 8.5 A5 5 0 0 0 8.5 15.5 M15.5 8.5 A5 5 0 0 1 15.5 15.5"
                  stroke="currentColor"
                  strokeWidth="1.35"
                  strokeLinecap="round"
                />
                <path
                  d="M5.4 5.8 A9.2 9.2 0 0 0 5.4 18.2 M18.6 5.8 A9.2 9.2 0 0 1 18.6 18.2"
                  stroke="currentColor"
                  strokeWidth="1.2"
                  strokeOpacity="0.65"
                  strokeLinecap="round"
                />
              </svg>

              <span ref={soundLabelRef} className="atlas-mono ml-2 hidden sm:inline">
                {soundOn ? "On" : "Off"}
              </span>
            </button>

            <button
              ref={menuBtnRef}
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-expanded={menuOpen}
              aria-controls="atlas-menu"
              className="atlas-mono inline-flex min-h-11 items-center border border-[var(--chrome-rule)] px-3.5 text-[var(--chrome-ink)] transition-colors hover:border-[var(--chrome-accent)]"
            >
              Atlas
            </button>
          </div>
        </div>
      </header>

      <AtlasMenu open={menuOpen} onClose={handleCloseMenu} returnFocusTo={menuBtnRef} />
    </>
  );
}

"use client";

import Image from "next/image";
import { useState } from "react";
import { field } from "@/content/copy";
import { clamp } from "@/lib/math";
import { selectStation, useSkyStore } from "@/lib/sky-store";
import { EDITORIAL_STATIONS, requestUserLocation } from "@/lib/weather-live";

/**
 * Live Surface Meteorological Station + 6-City Editorial Switcher in 03 · Padang.
 * Geolocation is strictly click-only (never invoked on mount).
 */
export function WeatherStation() {
  const { station, weather, weatherLoading, clockLabel } = useSkyStore();
  const [geoStatus, setGeoStatus] = useState<string | null>(null);
  const [geoBusy, setGeoBusy] = useState(false);

  const handleUseLocation = async () => {
    setGeoBusy(true);
    setGeoStatus("Requesting browser coordinates…");
    const result = await requestUserLocation();
    setGeoBusy(false);
    if (result.ok) {
      setGeoStatus(null);
      selectStation(result.station);
    } else {
      setGeoStatus(result.reason);
    }
  };

  const statusText = weatherLoading
    ? "Sampling…"
    : weather.mode === "fallback"
      ? weather.sourceLabel
      : `${weather.mode === "live" ? "Live" : "Cached"} · ${weather.sourceLabel}`;

  // Sea-level brass aneroid dial sweep: 960 hPa (-135 deg) -> 1013.25 hPa (0 deg) -> 1066.5 hPa (+135 deg).
  // High-elevation stations (e.g. La Paz 646 hPa) gently hit the lower mechanical stop (-148 deg).
  const pressureHpa = weather.data.pressureHpa;
  const aneroidDeg = clamp(((pressureHpa - 1013.25) / 53.25) * 135, -148, 148);
  const belowSeaDial = pressureHpa < 958;

  return (
    <div className="border-t border-[var(--color-ink)]/18 pt-5">
      <div className="flex flex-wrap items-baseline justify-between gap-3 pb-3">
        <span className="atlas-mono text-[var(--color-brass-ink)]">
          {field.stationTitle} · {station.name} ({clockLabel})
        </span>
        <span className="atlas-mono text-[var(--color-ink-soft)]" aria-live="polite">
          {statusText}
        </span>
      </div>

      {/* Live Brass Aneroid Barometer (L3 dial plate + L4 live SVG needle) + 4 surface metrics */}
      <div className="mt-6 flex flex-col gap-6 sm:flex-row sm:items-center">
        <div className="flex shrink-0 flex-col items-center">
          <div className="relative h-28 w-28 sm:h-32 sm:w-32">
            <Image
              src="/assets/instruments/barometer-dial.png"
              alt={`Brass aneroid barometer reading ${pressureHpa.toFixed(1)} hPa`}
              width={420}
              height={420}
              unoptimized
              className="h-full w-full object-contain"
            />
            {/* Concentric L4 live indicator needle + 1013.25 hPa brass reference hand */}
            <svg
              viewBox="0 0 120 120"
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full"
            >
              {/* Fixed ISA 1013.25 hPa brass index tick at 12 o'clock */}
              <line
                x1="60"
                y1="21"
                x2="60"
                y2="29"
                stroke="#B89A58"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              {/* Live blued-steel aneroid pointer needle */}
              <g
                style={{
                  transformBox: "view-box",
                  transformOrigin: "60px 60px",
                  transform: `rotate(${aneroidDeg.toFixed(1)}deg)`,
                  transition: "transform 650ms var(--ease-baro)",
                }}
              >
                <line
                  x1="60"
                  y1="72"
                  x2="60"
                  y2="26"
                  stroke="#16212C"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <polygon points="60,21 57.5,29 62.5,29" fill="#16212C" />
                <circle cx="60" cy="74" r="2.8" fill="#16212C" />
              </g>
              {/* Center jewel cap */}
              <circle cx="60" cy="60" r="3.4" fill="#B89A58" stroke="#16212C" strokeWidth="0.9" />
            </svg>
          </div>
          <span className="atlas-mono mt-1.5 text-[9.5px] text-[var(--color-ink-soft)]">
            {belowSeaDial ? "BELOW SEA-LEVEL DIAL" : "ANEROID · 1013.3 REF"}
          </span>
        </div>

        {/* Live / elevation-aware ISA readings */}
        <dl className="grid flex-1 grid-cols-2 gap-x-6 gap-y-5">
        <div>
          <dt className="atlas-mono text-[var(--color-ink-soft)]">Temp 2 m</dt>
          <dd className="atlas-display mt-1 text-2xl tabular-nums text-[var(--color-ink)] sm:text-3xl">
            {weather.data.temperatureC.toFixed(1)} °C
          </dd>
          <dd className="mt-0.5 text-xs text-[var(--color-ink-soft)]">
            {(weather.data.temperatureC + 273.15).toFixed(1)} K
          </dd>
        </div>

        <div>
          <dt className="atlas-mono text-[var(--color-ink-soft)]">Barometer</dt>
          <dd className="atlas-display mt-1 text-2xl tabular-nums text-[var(--color-ink)] sm:text-3xl">
            {weather.data.pressureHpa.toFixed(1)} hPa
          </dd>
          <dd className="mt-0.5 text-xs text-[var(--color-ink-soft)]">
            {(weather.data.pressureHpa / 1013.25).toFixed(3)} atm · +{station.elevM.toLocaleString("en-US")} m
          </dd>
        </div>

        <div>
          <dt className="atlas-mono text-[var(--color-ink-soft)]">Wind 10 m</dt>
          <dd className="atlas-display mt-1 flex items-center gap-2 text-2xl tabular-nums text-[var(--color-ink)] sm:text-3xl">
            <span>{weather.data.windKmh.toFixed(1)} km/h</span>
            <svg
              className="h-4 w-4 shrink-0 text-[var(--color-brass-ink)]"
              viewBox="0 0 16 16"
              aria-hidden="true"
              style={{ transform: `rotate(${Math.round(weather.data.windDeg)}deg)` }}
            >
              <path d="M8 1.5 L11.2 13 L8 10.6 L4.8 13 Z" fill="currentColor" />
            </svg>
          </dd>
          <dd className="mt-0.5 text-xs text-[var(--color-ink-soft)]">
            {weather.data.windCardinal} · {Math.round(weather.data.windDeg)}°
          </dd>
        </div>

        <div>
          <dt className="atlas-mono text-[var(--color-ink-soft)]">Cloud Cover</dt>
          <dd className="atlas-display mt-1 text-2xl tabular-nums text-[var(--color-ink)] sm:text-3xl">
            {Math.round(weather.data.cloudPct)}%
          </dd>
          <dd className="mt-0.5 text-xs text-[var(--color-ink-soft)]">{station.region}</dd>
        </div>
      </dl>
      </div>

      {/* 6 Editorial World Stations + Click-only geolocation */}
      <div className="mt-8 border-t border-[var(--color-ink)]/14 pt-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="atlas-mono text-[var(--color-brass-ink)]">
            World Stations · Compare Real Pressure &amp; Sky
          </p>
          <button
            type="button"
            disabled={geoBusy}
            onClick={() => void handleUseLocation()}
            className="atlas-mono min-h-11 border border-[var(--color-ink)]/30 px-3 py-1.5 text-[var(--color-ink)] transition-colors hover:border-[var(--color-ink)] hover:bg-[var(--color-ink)] hover:text-[var(--color-cloud)] disabled:opacity-50"
          >
            {field.useLocationLabel}
          </button>
        </div>

        {geoStatus ? (
          <p className="mt-2 text-xs text-[var(--color-ink-soft)]" aria-live="polite">
            {geoStatus}
          </p>
        ) : null}

        <ul className="mt-3 divide-y divide-[var(--color-ink)]/10">
          {EDITORIAL_STATIONS.map((city) => {
            const active = station.id === city.id;
            const coordStr = `${Math.abs(city.lat).toFixed(2)}° ${city.lat >= 0 ? "N" : "S"} · ${Math.abs(city.lon).toFixed(2)}° ${city.lon >= 0 ? "E" : "W"}`;

            return (
              <li key={city.id}>
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setGeoStatus(null);
                    selectStation(city);
                  }}
                  className={`grid min-h-11 w-full grid-cols-[1fr_auto] items-center gap-x-4 py-2 text-left text-sm transition-colors hover:bg-[var(--color-ink)]/[0.03] sm:grid-cols-[9rem_1fr_auto] ${
                    active ? "bg-[var(--color-ink)]/[0.045]" : ""
                  }`}
                >
                  <span className="flex items-center gap-2 font-medium text-[var(--color-ink)]">
                    <span
                      className={`inline-block h-1.5 w-1.5 shrink-0 ${
                        active ? "bg-[var(--color-brass-ink)]" : "bg-[var(--color-ink)]/20"
                      }`}
                      aria-hidden="true"
                    />
                    {city.name}
                  </span>
                  <span className="hidden font-mono text-xs tabular-nums text-[var(--color-ink-soft)] sm:inline">
                    {coordStr}
                  </span>
                  <span className="font-mono text-xs tabular-nums text-[var(--color-ink-soft)]">
                    +{city.elevM.toLocaleString("en-US")} m
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

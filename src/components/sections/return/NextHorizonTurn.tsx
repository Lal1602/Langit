"use client";

import { ret } from "@/content/copy";
import { useSkyStore } from "@/lib/sky-store";

function formatLocalMinutes(totalMin: number): string {
  const norm = ((Math.round(totalMin) % 1440) + 1440) % 1440;
  const hh = Math.floor(norm / 60);
  const mm = norm % 60;
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

function extractTimeFromIso(iso: string | null): number | null {
  if (!iso) return null;
  const m = /T(\d{2}):(\d{2})/.exec(iso);
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

function parseClockMinutes(clockLabel: string): number {
  const m = /^(\d{2}):(\d{2})$/.exec(clockLabel);
  if (!m) return 720;
  return Number(m[1]) * 60 + Number(m[2]);
}

/**
 * Displays the next upcoming sunrise or sunset for the active station
 * (Open-Meteo daily ephemeris when live, NOAA solar calculation when offline).
 */
export function NextHorizonTurn() {
  const { station, weather, solar, clockLabel } = useSkyStore();
  const nowMin = parseClockMinutes(clockLabel);

  const riseMin =
    extractTimeFromIso(weather.data.sunriseIso) ??
    (solar.sunriseUtcMin !== null ? (solar.sunriseUtcMin + station.utcOffsetMin + 1440) % 1440 : null);
  const setMin =
    extractTimeFromIso(weather.data.sunsetIso) ??
    (solar.sunsetUtcMin !== null ? (solar.sunsetUtcMin + station.utcOffsetMin + 1440) % 1440 : null);

  let eventText = "Polar day or polar night — the sun does not cross the horizon today.";
  if (riseMin !== null && setMin !== null) {
    if (nowMin < riseMin) {
      eventText = `Sunrise at ${formatLocalMinutes(riseMin)} (${station.name} local time)`;
    } else if (nowMin < setMin) {
      eventText = `Sunset at ${formatLocalMinutes(setMin)} (${station.name} local time)`;
    } else {
      const tomorrowRise = extractTimeFromIso(weather.data.nextSunriseIso) ?? riseMin;
      eventText = `Next sunrise at ${formatLocalMinutes(tomorrowRise)} (${station.name} local time)`;
    }
  }

  return (
    <div className="mt-7 border-l border-[var(--color-brass)] pl-4">
      <p className="atlas-mono text-[var(--color-brass-ink)]">
        {ret.nextSunPrefix} · {station.name}
      </p>
      <p className="mt-1 font-mono text-sm tabular-nums text-[var(--color-ink)]">{eventText}</p>
      <p className="mt-1 text-xs text-[var(--color-ink-soft)]">
        Launch conditions: {weather.data.pressureHpa.toFixed(1)} hPa ·{" "}
        {weather.data.temperatureC.toFixed(1)} °C · {weather.sourceLabel}
      </p>
    </div>
  );
}

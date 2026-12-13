"use client";

import Image from "next/image";
import { useState } from "react";
import { balloon, site } from "@/content/copy";
import { formatMissionClock, useBalloon } from "@/lib/balloon";
import { useSkyStore } from "@/lib/sky-store";

interface SouvenirExportData {
  name: string;
  signed: boolean;
  burstKm: string;
  stretch: string;
  burstClock: string;
  stationName: string;
  pressureHpa: string;
  tempC: string;
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, maxLines);
}

function loadOptionalImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function resolveFontVar(varName: string, fallback: string): string {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  return raw ? `${raw}, ${fallback}` : fallback;
}

async function renderSouvenirBlob(data: SouvenirExportData): Promise<Blob> {
  if (document.fonts?.ready) {
    await Promise.race([
      document.fonts.ready,
      new Promise<void>((resolve) => window.setTimeout(resolve, 400)),
    ]);
  }

  const W = 1200;
  const H = 720;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable");

  const displayFont = resolveFontVar("--font-display", "Georgia, serif");
  const sansFont = resolveFontVar("--font-sans", "system-ui, sans-serif");
  const monoFont = resolveFontVar("--font-mono", "ui-monospace, monospace");

  // Outer rag paper mat
  ctx.fillStyle = "#F2EFE9";
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = "rgba(22, 33, 44, 0.14)";
  ctx.lineWidth = 1;
  ctx.strokeRect(28.5, 28.5, W - 57, H - 57);

  // Inner archival cardstock with dashed meteorological return-mail border
  const cardX = 48;
  const cardY = 48;
  const cardW = W - 96;
  const cardH = H - 96;

  ctx.fillStyle = "#F7F5F0";
  ctx.fillRect(cardX, cardY, cardW, cardH);

  ctx.save();
  ctx.strokeStyle = "rgba(22, 33, 44, 0.38)";
  ctx.lineWidth = 1.5;
  ctx.setLineDash([8, 6]);
  ctx.strokeRect(cardX + 0.75, cardY + 0.75, cardW - 1.5, cardH - 1.5);
  ctx.restore();

  const padL = 88;
  const padR = W - 88;

  // Header strip
  ctx.font = `500 13px ${monoFont}`;
  ctx.fillStyle = "#6D5622";
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.fillText(`SOUNDING SOUVENIR · ${site.issue}`, padL, 102);

  ctx.fillStyle = "#4C5B6B";
  ctx.textAlign = "right";
  ctx.fillText("POSTAGE PREPAID · 0 M → 100 KM", padR, 102);

  ctx.strokeStyle = "rgba(22, 33, 44, 0.15)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padL, 118);
  ctx.lineTo(padR, 118);
  ctx.stroke();

  // Headline & kicker (left column)
  ctx.textAlign = "left";
  ctx.font = `500 13px ${monoFont}`;
  ctx.fillStyle = "#16212C";
  ctx.fillText(balloon.souvenirKicker.toUpperCase(), padL, 162);

  const headline = data.signed
    ? `${data.name}'s radiosonde came down safely.`
    : balloon.souvenirTitle;

  ctx.font = `300 44px ${displayFont}`;
  ctx.fillStyle = "#16212C";
  const titleLines = wrapCanvasText(ctx, headline, 730, 2);
  titleLines.forEach((line, idx) => {
    ctx.fillText(line, padL, 224 + idx * 54);
  });

  // Brass surveyor's hairline accent
  const ruleY = 224 + titleLines.length * 54 + 4;
  ctx.fillStyle = "#B89A58";
  ctx.fillRect(padL, ruleY, 72, 2);

  // Halo-free radiosonde parachute gouache plate (top right)
  const chuteImg = await loadOptionalImage("/assets/companion/radiosonde-chute.png");
  if (chuteImg && chuteImg.naturalWidth > 0 && chuteImg.naturalHeight > 0) {
    const slotW = 240;
    const slotH = 200;
    const scale = Math.min(slotW / chuteImg.naturalWidth, slotH / chuteImg.naturalHeight);
    const drawW = chuteImg.naturalWidth * scale;
    const drawH = chuteImg.naturalHeight * scale;
    const drawX = padR - drawW - 6;
    const drawY = 136 + (slotH - drawH) * 0.5;
    ctx.drawImage(chuteImg, drawX, drawY, drawW, drawH);
  }

  // Telemetry 2x2 Ledger
  const ledgerTop = 368;
  const ledgerMid = 456;
  const ledgerBot = 544;
  const colMidX = padL + (padR - padL) * 0.5;

  ctx.strokeStyle = "rgba(22, 33, 44, 0.14)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padL, ledgerTop);
  ctx.lineTo(padR, ledgerTop);
  ctx.moveTo(padL, ledgerMid);
  ctx.lineTo(padR, ledgerMid);
  ctx.moveTo(padL, ledgerBot);
  ctx.lineTo(padR, ledgerBot);
  ctx.moveTo(colMidX, ledgerTop + 12);
  ctx.lineTo(colMidX, ledgerBot - 12);
  ctx.stroke();

  const cells = [
    {
      x: padL,
      y: ledgerTop + 34,
      k: "TAG NAME",
      v: data.signed ? data.name : balloon.unsigned,
    },
    {
      x: colMidX + 28,
      y: ledgerTop + 34,
      k: "BURST ALTITUDE",
      v: `${data.burstKm} km · ${data.stretch}× Boyle stretch`,
    },
    {
      x: padL,
      y: ledgerMid + 34,
      k: "COLDEST LAYER (TROPOPAUSE)",
      v: `−56.5 °C · ${data.burstClock}`,
    },
    {
      x: colMidX + 28,
      y: ledgerMid + 34,
      k: "LAUNCH SURFACE",
      v: `${data.stationName} · ${data.pressureHpa} hPa · ${data.tempC} °C`,
    },
  ];

  for (const cell of cells) {
    ctx.font = `500 11.5px ${monoFont}`;
    ctx.fillStyle = "#6D5622";
    ctx.fillText(cell.k, cell.x, cell.y);

    ctx.font = `500 20px ${monoFont}`;
    ctx.fillStyle = "#16212C";
    ctx.fillText(cell.v, cell.x, cell.y + 30);
  }

  // Archival recovery note & colophon stamp
  ctx.font = `400 14px ${sansFont}`;
  ctx.fillStyle = "#4C5B6B";
  const noteLines = wrapCanvasText(ctx, balloon.souvenirNote, padR - padL - 260, 2);
  noteLines.forEach((line, idx) => {
    ctx.fillText(line, padL, 590 + idx * 22);
  });

  ctx.textAlign = "right";
  ctx.font = `500 12px ${monoFont}`;
  ctx.fillStyle = "#6D5622";
  ctx.fillText(`${site.issue} · ${site.name.toUpperCase()}`, padR, 594);
  ctx.fillStyle = "#4C5B6B";
  ctx.fillText("ISA 1976 · LIVING ALMANAC OF THE SKY", padR, 616);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Could not encode PNG"));
    }, "image/png");
  });
}

/**
 * Personalized Radiosonde Recovery Postcard in 09 · Kembali.
 * Reflects the visitor's signed tag name, deterministic stratospheric burst
 * altitude, Boyle peak expansion, launch station weather, and offers a
 * client-side archival PNG sounding-slip download.
 */
export function RadiosondeSouvenir() {
  const profile = useBalloon();
  const { station, weather } = useSkyStore();
  const [exporting, setExporting] = useState(false);
  const [status, setStatus] = useState<string>("");

  const handleSavePng = async () => {
    if (exporting) return;
    setExporting(true);
    setStatus("Rendering archival slip…");
    try {
      const slug = (profile.signed ? profile.name : "almanac")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "almanac";
      const filename = `langit-radiosonde-${slug}.png`;

      const blob = await renderSouvenirBlob({
        name: profile.name,
        signed: profile.signed,
        burstKm: (profile.burstMetres / 1000).toFixed(1),
        stretch: profile.peakDiameterRatio.toFixed(2),
        burstClock: formatMissionClock(profile.burstSeconds),
        stationName: station.name,
        pressureHpa: weather.data.pressureHpa.toFixed(1),
        tempC: weather.data.temperatureC.toFixed(1),
      });

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      setStatus(`Saved ${filename}`);
    } catch {
      setStatus("Could not save PNG in this browser.");
    } finally {
      setExporting(false);
    }
  };

  const handleCopyFlightLink = async () => {
    try {
      const url = new URL(window.location.href);
      url.search = "";
      url.hash = "";
      if (profile.signed) url.searchParams.set("balloon", profile.name);
      url.searchParams.set("station", station.id);
      const href = url.toString();

      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(href);
        setStatus("Flight link copied");
      } else {
        setStatus(href);
      }
    } catch {
      setStatus("Clipboard blocked by browser");
    }
  };

  return (
    <div className="border border-dashed border-[var(--color-ink)]/38 bg-[var(--color-cloud)] p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--color-ink)]/14 pb-3">
        <span className="atlas-mono text-[var(--color-brass-ink)]">
          SOUNDING SOUVENIR · {site.issue}
        </span>
        <span className="atlas-mono text-[var(--color-ink-soft)]">POSTAGE PREPAID</span>
      </div>

      <div className="mt-4 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="font-mono text-xs uppercase tracking-[0.09em] text-[var(--color-ink)]">
            {balloon.souvenirKicker}
          </p>
          <p className="atlas-display mt-2 text-2xl text-[var(--color-ink)]">
            {profile.signed ? `${profile.name}'s radiosonde came down safely.` : balloon.souvenirTitle}
          </p>
        </div>
        <Image
          src="/assets/companion/radiosonde-chute.png"
          alt="Recovered meteorological radiosonde suspended beneath its terracotta parachute"
          width={520}
          height={420}
          unoptimized
          className="h-20 w-auto shrink-0 object-contain sm:h-24"
        />
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 border-y border-[var(--color-ink)]/12 py-4">
        <div>
          <dt className="atlas-mono text-[var(--color-ink-soft)]">Tag Name</dt>
          <dd className="mt-0.5 font-mono text-sm text-[var(--color-ink)]">
            {profile.signed ? profile.name : balloon.unsigned}
          </dd>
        </div>
        <div>
          <dt className="atlas-mono text-[var(--color-ink-soft)]">Burst Altitude</dt>
          <dd className="mt-0.5 font-mono text-sm tabular-nums text-[var(--color-ink)]">
            {(profile.burstMetres / 1000).toFixed(1)} km · {profile.peakDiameterRatio.toFixed(2)}×
          </dd>
        </div>
        <div>
          <dt className="atlas-mono text-[var(--color-ink-soft)]">Coldest Layer</dt>
          <dd className="mt-0.5 font-mono text-sm tabular-nums text-[var(--color-ink)]">
            −56.5 °C · {formatMissionClock(profile.burstSeconds)}
          </dd>
        </div>
        <div>
          <dt className="atlas-mono text-[var(--color-ink-soft)]">Launch Surface</dt>
          <dd className="mt-0.5 font-mono text-sm tabular-nums text-[var(--color-ink)]">
            {station.name} · {weather.data.pressureHpa.toFixed(1)} hPa
          </dd>
        </div>
      </dl>

      <p className="mt-4 text-xs leading-relaxed text-[var(--color-ink-soft)]">
        {balloon.souvenirNote}
      </p>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-ink)]/12 pt-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSavePng}
            disabled={exporting}
            className="atlas-mono inline-flex min-h-11 items-center border border-[var(--color-ink)]/35 bg-[var(--color-rag)] px-3.5 py-2 text-[var(--color-ink)] transition-colors hover:border-[var(--color-ink)] hover:bg-[var(--color-ink)] hover:text-[var(--color-cloud)] disabled:opacity-60"
          >
            {exporting ? "Preparing slip…" : "Save sounding slip (PNG) ↓"}
          </button>
          <button
            type="button"
            onClick={handleCopyFlightLink}
            className="atlas-mono inline-flex min-h-11 items-center border border-[var(--color-ink)]/24 bg-transparent px-3 py-2 text-[var(--color-ink-soft)] transition-colors hover:border-[var(--color-ink)] hover:text-[var(--color-ink)]"
          >
            Copy flight link
          </button>
        </div>
        <span
          className="atlas-mono text-[10px] text-[var(--color-ink-soft)]"
          aria-live="polite"
        >
          {status || "1200 × 720 ARCHIVAL CARD"}
        </span>
      </div>
    </div>
  );
}

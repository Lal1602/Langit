import type { ZoneMeta } from "@/content/copy";

interface ZoneHeaderProps {
  zone: ZoneMeta;
  tone: "light" | "sky" | "dark";
}

/** Editorial atlas chapter header rule shared across zones 02–09. */
export function ZoneHeader({ zone, tone }: ZoneHeaderProps) {
  const muted = tone === "light" ? "text-[var(--color-ink-soft)]" : "text-[var(--color-cloud-soft)]";
  const accent =
    tone === "light"
      ? "text-[var(--color-brass-ink)]"
      : tone === "sky"
        ? "text-[var(--color-brass-sky)]"
        : "text-[var(--color-brass)]";
  const rule = tone === "light" ? "border-[var(--color-ink)]/16" : "border-[var(--color-cloud)]/16";

  return (
    <div className={`flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 border-b pb-3.5 ${rule}`}>
      <div className="flex flex-wrap items-baseline gap-x-3.5 gap-y-1">
        <span className={`atlas-mono ${accent}`}>{zone.number}</span>
        <span className="atlas-mono">{zone.idName}</span>
        <span className={`atlas-mono ${muted}`}>/ {zone.en}</span>
      </div>
      <div className="flex items-baseline gap-x-4">
        {zone.figure ? <span className={`atlas-mono ${accent}`}>{zone.figure}</span> : null}
        <span className={`atlas-mono ${muted}`}>{zone.rangeLabel}</span>
      </div>
    </div>
  );
}

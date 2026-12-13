import { seriesIndex } from "@/content/copy";

const VOLUME_URLS: Record<string, string | undefined> = {
  NEXT_PUBLIC_URL_PASANG: process.env.NEXT_PUBLIC_URL_PASANG,
  NEXT_PUBLIC_URL_LANGIT: process.env.NEXT_PUBLIC_URL_LANGIT,
  NEXT_PUBLIC_URL_BARA: process.env.NEXT_PUBLIC_URL_BARA,
};

function sanitizePublicUrl(raw: string | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (trimmed.startsWith("https://") || trimmed.startsWith("http://") || trimmed.startsWith("/")) {
    return trimmed;
  }
  return null;
}

/**
 * Editorial serial index connecting the Planet Cross-Section trilogy.
 * Volumes without a configured public URL render calmly as non-clickable
 * "In preparation" entries (zero dead `#` links).
 */
export function SeriesStrip() {
  const portalUrl = sanitizePublicUrl(process.env.NEXT_PUBLIC_URL_PORTAL);

  return (
    <nav
      aria-label="Planet Cross-Section almanac series"
      className="border-t border-[var(--color-ink)]/16 pt-8"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <p className="atlas-mono text-[var(--color-brass-ink)]">{seriesIndex.heading}</p>
        {portalUrl ? (
          <a
            href={portalUrl}
            className="atlas-mono text-[var(--color-ink-soft)] underline decoration-[var(--color-brass)]/60 underline-offset-4 transition-colors hover:text-[var(--color-ink)]"
          >
            Planet Cross-Section Index →
          </a>
        ) : null}
      </div>

      <ol className="mt-5 divide-y divide-[var(--color-ink)]/12 border-y border-[var(--color-ink)]/14">
        {seriesIndex.volumes.map((vol) => {
          const href = vol.current ? null : sanitizePublicUrl(VOLUME_URLS[vol.envKey]);

          const rowContent = (
            <div className="grid grid-cols-[3.5rem_1fr_auto] items-baseline gap-x-4 gap-y-1 py-3.5 sm:grid-cols-[4rem_9rem_10rem_1fr_auto]">
              <span className="atlas-mono text-[var(--color-brass-ink)]">{vol.issue}</span>
              <span className="atlas-display text-xl text-[var(--color-ink)]">{vol.name}</span>
              <span className="atlas-mono col-start-2 whitespace-nowrap text-[var(--color-ink-soft)] sm:col-start-auto">
                {vol.axis}
              </span>
              <span className="hidden text-sm text-[var(--color-ink-soft)] sm:inline">
                {vol.subtitle}
              </span>
              <span className="atlas-mono text-right text-[var(--color-ink-soft)]">
                {vol.current ? (
                  <span className="text-[var(--color-brass-ink)]">{seriesIndex.currentTag}</span>
                ) : href ? (
                  <span className="text-[var(--color-ink)]">Open issue →</span>
                ) : (
                  seriesIndex.upcomingTag
                )}
              </span>
            </div>
          );

          return (
            <li key={vol.issue}>
              {href ? (
                <a
                  href={href}
                  className="block transition-colors hover:bg-[var(--color-ink)]/[0.03]"
                >
                  {rowContent}
                </a>
              ) : (
                <div aria-current={vol.current ? "page" : undefined}>{rowContent}</div>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

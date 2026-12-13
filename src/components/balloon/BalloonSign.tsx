"use client";

import { useState, type FormEvent } from "react";
import { balloon } from "@/content/copy";
import { formatMissionClock, signBalloon, useBalloon } from "@/lib/balloon";

/**
 * Interactive radiosonde cloth-tag signing form in 03 · Padang.
 * Persists visitor name to localStorage (`langit:balloon`), computes a
 * deterministic burst altitude (29.4–34.8 km), and syncs live to 09 · Kembali.
 */
export function BalloonSign() {
  const profile = useBalloon();
  const [draft, setDraft] = useState("");
  const [editing, setEditing] = useState(false);

  const showForm = !profile.signed || editing;

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    signBalloon(trimmed);
    setEditing(false);
  };

  const handleEdit = () => {
    setDraft(profile.name);
    setEditing(true);
  };

  const handleClear = () => {
    signBalloon("");
    setDraft("");
    setEditing(false);
  };

  return (
    <div className="mt-6 border border-dashed border-[var(--color-ink)]/38 bg-[var(--color-rag)] p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="atlas-mono text-[var(--color-brass-ink)]">
          RADIOSONDE FIELD TAG · Nº 02
        </span>
        <span className="atlas-mono text-[var(--color-ink-soft)]" aria-live="polite">
          {profile.signed ? balloon.signed : "HARMLESS WEATHER INSTRUMENT"}
        </span>
      </div>

      <p className="mt-2 font-mono text-xs uppercase tracking-[0.08em] text-[var(--color-ink)]">
        {balloon.souvenirKicker}
      </p>

      {showForm ? (
        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <label htmlFor="radiosonde-name" className="atlas-mono block text-[var(--color-ink-soft)]">
            {balloon.label}
          </label>
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <input
              id="radiosonde-name"
              type="text"
              maxLength={28}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={balloon.placeholder}
              autoComplete="given-name"
              className="min-h-11 flex-1 border border-[var(--color-ink)]/30 bg-[var(--color-cloud)] px-3.5 py-2 font-mono text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink-soft)]/70 focus:border-[var(--color-ink)]"
            />
            <button
              type="submit"
              disabled={!draft.trim()}
              className="atlas-mono min-h-11 border border-[var(--color-ink)] bg-[var(--color-ink)] px-5 py-2 text-[var(--color-cloud)] transition-colors hover:bg-transparent hover:text-[var(--color-ink)] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {balloon.sign}
            </button>
          </div>
        </form>
      ) : (
        <div className="mt-4 border-t border-[var(--color-ink)]/14 pt-4">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <div>
              <span className="atlas-mono block text-[var(--color-ink-soft)]">Tagged To</span>
              <span className="atlas-display text-2xl text-[var(--color-ink)]">{profile.name}</span>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleEdit}
                className="atlas-mono min-h-11 border border-[var(--color-ink)]/30 px-3.5 py-1.5 text-[var(--color-ink)] transition-colors hover:border-[var(--color-ink)]"
              >
                Edit
              </button>
              <button
                type="button"
                onClick={handleClear}
                className="atlas-mono min-h-11 border border-[var(--color-ink)]/22 px-3.5 py-1.5 text-[var(--color-ink-soft)] transition-colors hover:border-[var(--color-ink)] hover:text-[var(--color-ink)]"
              >
                Clear
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Deterministic mission profile derived from tag name */}
      <dl className="mt-5 grid grid-cols-3 gap-3 border-t border-[var(--color-ink)]/14 pt-4">
        <div>
          <dt className="atlas-mono text-[var(--color-ink-soft)]">Burst Alt</dt>
          <dd className="mt-0.5 font-mono text-xs tabular-nums text-[var(--color-ink)] sm:text-sm">
            {(profile.burstMetres / 1000).toFixed(1)} km
          </dd>
        </div>
        <div>
          <dt className="atlas-mono text-[var(--color-ink-soft)]">Peak Width</dt>
          <dd className="mt-0.5 font-mono text-xs tabular-nums text-[var(--color-ink)] sm:text-sm">
            {profile.peakDiameterRatio.toFixed(2)}×
          </dd>
        </div>
        <div>
          <dt className="atlas-mono text-[var(--color-ink-soft)]">Climb Time</dt>
          <dd className="mt-0.5 font-mono text-xs tabular-nums text-[var(--color-ink)] sm:text-sm">
            {formatMissionClock(profile.burstSeconds)}
          </dd>
        </div>
      </dl>

      <p className="mt-3 text-xs leading-relaxed text-[var(--color-ink-soft)]">
        {balloon.souvenirNote}
      </p>
    </div>
  );
}

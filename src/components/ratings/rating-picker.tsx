"use client";

import { useState, useTransition } from "react";
import {
  GAME_RATING_MAX,
  GAME_RATING_MIN,
  formatGameRating,
  type RatingSaveResult,
} from "@/lib/game-rating-math";
import { attempt } from "@/lib/attempt";
import { cn } from "@/lib/utils";
import { FormError } from "@/components/ui/form-message";


const SCORES = Array.from(
  { length: GAME_RATING_MAX - GAME_RATING_MIN + 1 },
  (_, i) => GAME_RATING_MIN + i,
);

/** Row of 1–10 chips. Tapping a number saves it. Clearing is a separate link. */
export function RatingChips({
  value,
  onPick,
  disabled,
}: {
  value: number | null;
  onPick: (rating: number) => void;
  disabled?: boolean;
}) {
  return (
    <div
      className="grid grid-cols-5 sm:grid-cols-10 gap-2"
      role="radiogroup"
      aria-label="Your rating out of 10"
    >
      {SCORES.map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-label={`${n} out of 10`}
          aria-checked={value === n}
          // One tab stop for the group; arrow keys move between scores.
          tabIndex={(value ?? SCORES[0]) === n ? 0 : -1}
          disabled={disabled}
          onClick={() => onPick(n)}
          onKeyDown={(event) => {
            const step =
              event.key === "ArrowRight" || event.key === "ArrowDown"
                ? 1
                : event.key === "ArrowLeft" || event.key === "ArrowUp"
                  ? -1
                  : 0;
            if (step === 0 || disabled) return;
            event.preventDefault();
            const next = SCORES[SCORES.indexOf(n) + step];
            if (next == null) return;
            onPick(next);
            const group = event.currentTarget.parentElement;
            (group?.children[SCORES.indexOf(next)] as HTMLElement | undefined)?.focus();
          }}
          className={cn(
            "h-11 rounded-xl border text-base font-bold tabular-nums transition disabled:opacity-60",
            value === n
              ? "border-[var(--color-teal)] bg-[var(--color-teal)] text-[var(--color-on-primary)] shadow-[var(--glow-lime)]"
              : "border-[var(--color-border)] bg-[var(--color-panel)] hover:border-[var(--color-teal)]",
          )}
        >
          {n}
        </button>
      ))}
    </div>
  );
}

export function overallLine(
  gameName: string,
  overall: { average: number; count: number } | null,
) {
  if (!overall) return `You haven't rated ${gameName} yet.`;
  return `Your ${gameName} rating: ${formatGameRating(overall.average)} (average of ${overall.count} rated game${overall.count === 1 ? "" : "s"})`;
}

/** Signed-in rating on the history page: saves on tap. */
export function PlayRatingPicker({
  gameName,
  initial,
  initialOverall,
  save,
}: {
  gameName: string;
  initial: number | null;
  initialOverall: { average: number; count: number } | null;
  save: (rating: number | null) => Promise<RatingSaveResult>;
}) {
  const [value, setValue] = useState(initial);
  const [overall, setOverall] = useState(initialOverall);
  const [error, setError] = useState<string | null>(null);
  /** The last save, so the user can take it back straight away. */
  const [saved, setSaved] = useState<{
    rating: number | null;
    previous: number | null;
  } | null>(null);
  const [pending, startTransition] = useTransition();

  function change(next: number | null, quiet = false) {
    const previous = value;
    setValue(next);
    setError(null);
    setSaved(null);
    startTransition(async () => {
      const result = await attempt(() => save(next));
      if ("error" in result) {
        setValue(previous);
        setError(result.error);
      } else {
        setOverall(result.overall);
        if (!quiet) setSaved({ rating: next, previous });
      }
    });
  }

  function pick(n: number) {
    // Tapping the chosen number again keeps it; clearing needs its own link.
    if (value === n) return;
    change(n);
  }

  return (
    <div className="space-y-3">
      <RatingChips value={value} onPick={pick} disabled={pending} />
      {error ? (
        <FormError>{error}</FormError>
      ) : (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <p className="text-sm text-[var(--color-muted)]">
            {overallLine(gameName, overall)}
          </p>
          {saved && (
            <p role="status" className="text-sm font-semibold text-[var(--color-teal)]">
              {saved.rating == null
                ? "Rating cleared."
                : `Saved ${saved.rating} out of 10.`}
              {saved.previous !== saved.rating && (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => change(saved.previous, true)}
                  className="ml-3 min-h-11 underline underline-offset-2"
                >
                  Undo
                </button>
              )}
            </p>
          )}
          {value != null && (
            <button
              type="button"
              disabled={pending}
              onClick={() => change(null)}
              className="min-h-11 text-sm font-semibold text-[var(--color-muted)] underline underline-offset-2 hover:text-[var(--color-ink)]"
            >
              Clear rating
            </button>
          )}
        </div>
      )}
    </div>
  );
}

"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { RatingChips, overallLine } from "@/components/ratings/rating-picker";
import { attempt } from "@/lib/attempt";
import { ratePlayWithTokenAction } from "@/lib/rating-actions";
import { FormError } from "@/components/ui/form-message";
import { ArrowRight } from "@/components/ui/icons";

/** Reads the result out: the form it came from is gone. */
const focusOnArrival = (el: HTMLElement | null) => el?.focus();

/**
 * Email-link rating. The number tapped in the email arrives pre-selected, and
 * nothing is saved until the player taps Save: mail scanners open links on
 * their own, so a page visit alone must never record a rating.
 */
export function RateByLinkForm({
  sessionId,
  memberId,
  token,
  gameName,
  initial,
  alreadySaved,
  initialOverall,
}: {
  sessionId: string;
  memberId: string;
  token: string;
  gameName: string;
  /** Picked to start with: the number tapped in the email, or the last rating. */
  initial: number | null;
  /** The rating Jogo already has, if any. */
  alreadySaved: number | null;
  initialOverall: { average: number; count: number } | null;
}) {
  const [value, setValue] = useState<number | null>(initial);
  const [stored, setStored] = useState(alreadySaved);
  const [saved, setSaved] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function save() {
    if (value == null) return;
    setError(null);
    startTransition(async () => {
      const result = await attempt(() =>
        ratePlayWithTokenAction(sessionId, memberId, token, value),
      );
      if ("error" in result) setError(result.error);
      else {
        setStored(value);
        setSaved(overallLine(gameName, result.overall));
      }
    });
  }

  if (saved) {
    return (
      <div className="space-y-4">
        <p
          ref={focusOnArrival}
          tabIndex={-1}
          className="font-[family-name:var(--font-display)] text-2xl text-[var(--color-teal)] outline-none"
        >
          Saved: {value}/10
        </p>
        <p className="text-[var(--color-muted)]">{saved}</p>
        <div className="flex flex-wrap gap-3">
          <Button type="button" variant="secondary" onClick={() => setSaved(null)}>
            Change it
          </Button>
          <Link
            href={`/history/${sessionId}`}
            className="inline-flex h-11 items-center text-sm font-semibold text-[var(--color-teal)]"
          >
            Open in Jogo<ArrowRight />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <RatingChips value={value} onPick={setValue} disabled={pending} />
      {error ? (
        <FormError>{error}</FormError>
      ) : (
        <p className="text-sm text-[var(--color-muted)]">
          {overallLine(gameName, initialOverall)}
        </p>
      )}
      <p role="status" className="font-semibold empty:sr-only">
        {value != null && value !== stored && !pending
          ? `${value}/10 isn’t saved yet. Tap Save to keep it.`
          : null}
      </p>
      <Button
        type="button"
        size="lg"
        className="w-full"
        disabled={value == null || pending}
        onClick={save}
      >
        {pending ? "Saving…" : value == null ? "Pick a number" : `Save ${value}/10`}
      </Button>
    </div>
  );
}

"use client";

import { useState, useTransition } from "react";
import { reportPlayerCardAction } from "@/lib/card-report-actions";
import { CARD_REPORT_REASONS, type CardReportReason } from "@/lib/card-report";
import { attempt } from "@/lib/attempt";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/form-message";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

/** Quiet link at the foot of a public card. Opens a short form. */
export function ReportCardForm({ username }: { username: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<CardReportReason | "">("");
  const [details, setDetails] = useState("");
  const [website, setWebsite] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [pending, startTransition] = useTransition();

  if (sent) {
    return (
      <p role="status" className="text-center text-sm text-[var(--color-muted)]">
        Thanks. The group’s owners will look at this card.
      </p>
    );
  }

  if (!open) {
    return (
      <p className="text-center text-sm">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex min-h-11 items-center px-2 text-[var(--color-muted)] underline underline-offset-4 hover:text-[var(--color-ink)]"
        >
          Report this card
        </button>
      </p>
    );
  }

  return (
    <form
      className="space-y-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-panel)] p-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (!reason) {
          setError("Choose the reason for your report.");
          return;
        }
        setError(null);
        startTransition(async () => {
          const result = await attempt(
            () => reportPlayerCardAction({ username, reason, details, website }),
            "Couldn’t send your report. Check your connection and try again.",
          );
          if ("error" in result) setError(result.error);
          else setSent(true);
        });
      }}
    >
      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-semibold">Why are you reporting this card?</legend>
        {(Object.keys(CARD_REPORT_REASONS) as CardReportReason[]).map((key) => (
          <label key={key} className="flex min-h-11 items-center gap-3 text-sm">
            <input
              type="radio"
              name="reason"
              value={key}
              checked={reason === key}
              onChange={() => setReason(key)}
            />
            {CARD_REPORT_REASONS[key]}
          </label>
        ))}
      </fieldset>
      <div>
        <Label htmlFor="report-details">Anything else? (optional)</Label>
        <Textarea
          id="report-details"
          maxLength={500}
          value={details}
          onChange={(event) => setDetails(event.target.value)}
        />
      </div>
      {/* Hidden from people; bots tend to fill it in. */}
      <div aria-hidden className="absolute -left-[9999px] h-0 overflow-hidden">
        <label>
          Website
          <input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
        </label>
      </div>
      <FormError>{error}</FormError>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="secondary" disabled={pending}>
          {pending ? "Sending…" : "Send report"}
        </Button>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

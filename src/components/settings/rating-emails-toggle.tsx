"use client";

import { useState, useTransition } from "react";
import { setRatingEmailsAction } from "@/lib/rating-actions";
import { FormError } from "@/components/ui/form-message";

export function RatingEmailsToggle({ initialEnabled }: { initialEnabled: boolean }) {
  const [enabled, setEnabled] = useState(initialEnabled);
  const [pending, startTransition] = useTransition();
  const [status, setStatus] = useState<"saved" | "failed" | null>(null);

  return (
    <div className="space-y-2">
      <label className="flex min-h-11 items-start gap-3 py-1.5 cursor-pointer">
        <input
          type="checkbox"
          className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--color-teal)]"
          checked={enabled}
          disabled={pending}
          onChange={(e) => {
            const next = e.target.checked;
            setEnabled(next);
            setStatus(null);
            startTransition(async () => {
              try {
                const result = await setRatingEmailsAction(next);
                if (!result?.ok) throw new Error("not saved");
                setStatus("saved");
              } catch {
                // Show the setting as it really is.
                setEnabled(!next);
                setStatus("failed");
              }
            });
          }}
        />
        <span>
          <span className="font-medium">Email me to rate games I played</span>
          <span className="block text-sm text-[var(--color-muted)]">
            When someone else records a game you were in, get an email
            asking for a quick 1–10 rating. Applies to all your groups.
          </span>
        </span>
      </label>
      <p role="status" className="pl-8 text-sm empty:sr-only">
        {pending ? (
          <span className="text-[var(--color-muted)]">Saving…</span>
        ) : status === "saved" ? (
          <span className="text-[var(--color-teal)]">Saved.</span>
        ) : null}
      </p>
      {status === "failed" && (
        <FormError>Couldn’t save that change. Check your connection and try again.</FormError>
      )}
    </div>
  );
}

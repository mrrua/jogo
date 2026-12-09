"use client";

import { useState, useTransition } from "react";
import { setRatingEmailsAction } from "@/lib/rating-actions";

export function RatingEmailsToggle({ initialEnabled }: { initialEnabled: boolean }) {
  const [enabled, setEnabled] = useState(initialEnabled);
  const [pending, startTransition] = useTransition();

  return (
    <label className="flex items-start gap-3 cursor-pointer">
      <input
        type="checkbox"
        className="mt-1 h-5 w-5 accent-[var(--color-teal)]"
        checked={enabled}
        disabled={pending}
        onChange={(e) => {
          const next = e.target.checked;
          setEnabled(next);
          startTransition(async () => {
            await setRatingEmailsAction(next);
          });
        }}
      />
      <span>
        <span className="font-medium">Email me to rate games I played</span>
        <span className="block text-sm text-[var(--color-muted)]">
          When someone else records a game you were in, get a one-tap 1–10
          rating email. Applies to all your groups.
        </span>
      </span>
    </label>
  );
}

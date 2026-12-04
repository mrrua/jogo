"use client";

import { useTransition } from "react";
import { setIncludeGuestsAction } from "@/lib/actions";

export function GuestStatsToggle({ includeGuests }: { includeGuests: boolean }) {
  const [pending, startTransition] = useTransition();

  return (
    <label className="inline-flex items-center gap-2 text-sm text-[var(--color-ink-soft)]">
      <input
        type="checkbox"
        className="rounded border-[var(--color-border)]"
        checked={includeGuests}
        disabled={pending}
        onChange={(e) => {
          startTransition(async () => {
            await setIncludeGuestsAction(e.target.checked);
          });
        }}
      />
      Include guests in stats
    </label>
  );
}

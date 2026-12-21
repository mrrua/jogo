"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { attempt } from "@/lib/attempt";
import { unsubscribeRatingEmailsAction } from "@/lib/rating-actions";
import { FormError } from "@/components/ui/form-message";

export function UnsubscribeRatingsButton({
  memberId,
  token,
}: {
  memberId: string;
  token: string;
}) {
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (done) {
    return (
      <p role="status" className="text-[var(--color-teal)]">
        Done. No more rating emails. You can turn them back on in Settings.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <Button
        type="button"
        size="lg"
        className="w-full"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            setError(null);
            const result = await attempt(() =>
              unsubscribeRatingEmailsAction(memberId, token),
            );
            if ("error" in result) setError(result.error ?? "Something went wrong.");
            else setDone(true);
          })
        }
      >
        {pending ? "Saving…" : "Stop rating emails"}
      </Button>
      <FormError>{error}</FormError>
    </div>
  );
}

"use client";

import { useState, useTransition } from "react";
import { acceptJoinInviteAction } from "@/lib/actions";
import { LOAD_FAILED, attempt } from "@/lib/attempt";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/form-message";

export function JoinGroupButton({
  token,
  groupName,
}: {
  token: string;
  groupName: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <div className="space-y-3">
      <Button
        type="button"
        className="w-full"
        size="lg"
        disabled={pending}
        onClick={() => {
          setError(null);
          startTransition(async () => {
            const result = await attempt(() => acceptJoinInviteAction(token), LOAD_FAILED);
            if (result?.error) setError(result.error);
          });
        }}
      >
        {pending ? "Joining…" : `Join ${groupName}`}
      </Button>
      <FormError>{error}</FormError>
    </div>
  );
}

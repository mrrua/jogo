"use client";

import { useState, useTransition } from "react";
import { deleteGroupAction } from "@/lib/actions";
import { LOAD_FAILED, attempt } from "@/lib/attempt";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/form-message";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function DeleteGroupForm({
  groupName,
  games,
  otherLogins,
}: {
  groupName: string;
  games: number;
  /** Other people who sign in to this group. */
  otherLogins: number;
}) {
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        startTransition(async () => {
          // Deleting redirects, so any answer is an error.
          const result = await attempt(() => deleteGroupAction(typed), LOAD_FAILED);
          if (result?.error) setError(result.error);
        });
      }}
    >
      <p className="text-sm text-[var(--color-muted)]">
        This permanently removes {games} game{games === 1 ? "" : "s"}, every
        player, and their stats and photos.
        {otherLogins > 0 &&
          ` ${otherLogins} other ${otherLogins === 1 ? "person loses" : "people lose"} access.`}{" "}
        It can’t be undone.
      </p>
      <div>
        <Label htmlFor="delete-group-name">
          Type <strong>{groupName}</strong> to confirm
        </Label>
        <Input
          id="delete-group-name"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          autoComplete="off"
        />
      </div>
      <Button
        type="submit"
        variant="danger"
        size="sm"
        disabled={pending || typed.trim() !== groupName.trim()}
      >
        {pending ? "Deleting…" : "Delete group"}
      </Button>
      <FormError>{error}</FormError>
    </form>
  );
}

"use client";

import { createGameFormAction } from "@/lib/actions";
import { GAME_CATEGORIES } from "@/lib/validations";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormError } from "@/components/ui/form-message";
import { useFormAction } from "@/components/ui/use-form-action";

/** Add a game by hand, then open its page. */
export function AddGameForm({ className }: { className?: string }) {
  const { onSubmit, pending, errorFor } = useFormAction(createGameFormAction);
  return (
    <form onSubmit={onSubmit} className={className}>
      <div>
        <Label htmlFor="name">Name</Label>
        <Input
          id="name"
          name="name"
          maxLength={120}
          aria-invalid={errorFor("name") ? true : undefined}
          required
        />
        <FormError className="mt-2">{errorFor("name")}</FormError>
      </div>
      <div>
        <Label htmlFor="category">Category</Label>
        <select
          id="category"
          name="category"
          className="w-full h-11 rounded-xl border border-[var(--color-field-border)] px-3 bg-[var(--color-panel)]"
          defaultValue="Board game"
        >
          {GAME_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>
      <div>
        <Label htmlFor="description">Description</Label>
        <Input id="description" name="description" maxLength={5000} />
      </div>
      <div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="minPlayers">Min players</Label>
            <Input id="minPlayers" name="minPlayers" type="number" min={1} />
          </div>
          <div>
            <Label htmlFor="maxPlayers">Max players</Label>
            <Input
              id="maxPlayers"
              name="maxPlayers"
              type="number"
              min={1}
              aria-invalid={errorFor("maxPlayers") ? true : undefined}
            />
          </div>
        </div>
        <FormError className="mt-2">
          {errorFor("minPlayers") ?? errorFor("maxPlayers")}
        </FormError>
      </div>
      <FormError>{errorFor() ?? errorFor("description") ?? errorFor("category")}</FormError>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save game"}
      </Button>
    </form>
  );
}

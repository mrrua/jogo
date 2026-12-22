"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  deleteGameAction,
  mergeGameAction,
  unlinkGameFromBggAction,
  updateGameAction,
} from "@/lib/game-actions";
import { attempt } from "@/lib/attempt";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormError, FormSuccess } from "@/components/ui/form-message";
import { ArrowRight } from "@/components/ui/icons";
import { useConfirm } from "@/components/ui/confirm";

type GameFields = {
  id: string;
  name: string;
  category: string;
  description: string | null;
  minPlayers: number | null;
  maxPlayers: number | null;
};

const selectClass =
  "w-full h-11 rounded-xl border border-[var(--color-border)] px-3 bg-[var(--color-panel)]";

function Status({ error, success }: { error: string | null; success: string | null }) {
  return (
    <>
      <FormError>{error}</FormError>
      <FormSuccess>{success}</FormSuccess>
    </>
  );
}

export function EditGameForm({
  game,
  categories,
}: {
  game: GameFields;
  categories: readonly string[];
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [existingId, setExistingId] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setError(null);
    setSuccess(null);
    setExistingId(null);
    startTransition(async () => {
      const result = await attempt<Awaited<ReturnType<typeof updateGameAction>>>(() =>
        updateGameAction(game.id, fd),
      );
      if ("error" in result) {
        setError(result.error);
        setExistingId("existingId" in result ? (result.existingId ?? null) : null);
      } else {
        setSuccess(result.success);
        router.refresh();
      }
    });
  }

  const options = categories.includes(game.category)
    ? categories
    : [game.category, ...categories];

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <div>
        <Label htmlFor="edit-name">Name</Label>
        <Input id="edit-name" name="name" defaultValue={game.name} required maxLength={120} />
      </div>
      <div>
        <Label htmlFor="edit-category">Category</Label>
        <select
          id="edit-category"
          name="category"
          className={selectClass}
          defaultValue={game.category}
        >
          {options.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>
      <div>
        <Label htmlFor="edit-description">Description</Label>
        <textarea
          id="edit-description"
          name="description"
          defaultValue={game.description ?? ""}
          maxLength={5000}
          rows={4}
          className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-sand-deep)] px-3 py-2 text-[var(--color-ink)] outline-none focus:border-[var(--color-teal)]"
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label htmlFor="edit-min">Min players</Label>
          <Input
            id="edit-min"
            name="minPlayers"
            type="number"
            min={1}
            defaultValue={game.minPlayers ?? ""}
          />
        </div>
        <div>
          <Label htmlFor="edit-max">Max players</Label>
          <Input
            id="edit-max"
            name="maxPlayers"
            type="number"
            min={1}
            defaultValue={game.maxPlayers ?? ""}
          />
        </div>
      </div>
      <p className="text-xs text-[var(--color-muted)]">
        Renaming updates every past game too, so History shows the new name.
      </p>
      <Button type="submit" size="sm" disabled={pending}>
        {pending ? "Saving…" : "Save changes"}
      </Button>
      <Status error={error} success={success} />
      {existingId && (
        <p className="text-sm">
          <Link
            href={`/games/${game.id}?merge=${existingId}#merge`}
            className="inline-flex min-h-11 items-center text-sm font-semibold text-[var(--color-teal)]"
          >
            Merge into it instead<ArrowRight />
          </Link>
        </p>
      )}
    </form>
  );
}

export function MergeGameForm({
  game,
  groupPlays,
  suggested,
  others,
  initialTargetId,
}: {
  game: { id: string; name: string };
  groupPlays: number;
  suggested: { id: string; name: string }[];
  others: { id: string; name: string }[];
  initialTargetId?: string;
}) {
  const all = [...suggested, ...others];
  const [targetId, setTargetId] = useState(
    initialTargetId && all.some((g) => g.id === initialTargetId)
      ? initialTargetId
      : (suggested[0]?.id ?? ""),
  );
  const [confirm, confirmDialog] = useConfirm();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const target = all.find((g) => g.id === targetId);

  async function merge() {
    if (!target) return;
    const ok = await confirm(
      `This moves your group’s ${groupPlays} game${groupPlays === 1 ? "" : "s"} of ${game.name}, with their ratings, to ${target.name}. Stats and records will count them as ${target.name}. It can’t be undone.`,
      {
        title: `Merge into ${target.name}?`,
        confirmLabel: "Merge games",
        danger: true,
      },
    );
    if (!ok) return;
    setError(null);
    startTransition(async () => {
      const result = await attempt(() => mergeGameAction(game.id, target.id));
      if (result && "error" in result) setError(result.error);
    });
  }

  if (all.length === 0) {
    return (
      <p className="text-sm text-[var(--color-muted)]">
        No other games to merge into yet.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <div>
        <Label htmlFor="merge-target">Merge {game.name} into</Label>
        <select
          id="merge-target"
          className={selectClass}
          value={targetId}
          onChange={(e) => setTargetId(e.target.value)}
        >
          <option value="">Choose a game…</option>
          {suggested.length > 0 && (
            <optgroup label="Looks like the same game">
              {suggested.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </optgroup>
          )}
          {others.length > 0 && (
            <optgroup label="Games this group has played">
              {others.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </optgroup>
          )}
        </select>
      </div>
      <Button
        type="button"
        size="sm"
        variant="secondary"
        disabled={!target || pending}
        onClick={merge}
      >
        {pending ? "Merging…" : "Merge…"}
      </Button>
      {confirmDialog}
      <Status error={error} success={null} />
    </div>
  );
}

export function DeleteGameButton({ gameId, name }: { gameId: string; name: string }) {
  const [confirm, confirmDialog] = useConfirm();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  async function remove() {
    const ok = await confirm(
      `Nobody has played ${name}. This takes it out of the catalog, and it can’t be undone.`,
      { title: `Delete ${name}?`, confirmLabel: "Delete game", danger: true },
    );
    if (!ok) return;
    setError(null);
    startTransition(async () => {
      const result = await attempt(() => deleteGameAction(gameId));
      if (result && "error" in result) setError(result.error);
    });
  }

  return (
    <div className="space-y-2">
      {confirmDialog}
      <Button type="button" size="sm" variant="quiet-danger" disabled={pending} onClick={remove}>
        {pending ? "Deleting…" : `Delete ${name}…`}
      </Button>
      <Status error={error} success={null} />
    </div>
  );
}

export function UnlinkBggButton({ gameId }: { gameId: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <div className="space-y-1">
      <Button
        type="button"
        size="sm"
        variant="ghost"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            setError(null);
            const result = await attempt(() => unlinkGameFromBggAction(gameId));
            if ("error" in result) setError(result.error);
            else router.refresh();
          })
        }
      >
        {pending ? "Unlinking…" : "Unlink from BoardGameGeek"}
      </Button>
      <Status error={error} success={null} />
    </div>
  );
}

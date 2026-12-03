"use client";

import { useMemo, useState, useTransition } from "react";
import {
  createGameAction,
  recordSessionAction,
  updateSessionAction,
} from "@/lib/actions";
import { GAME_CATEGORIES } from "@/lib/validations";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

type GameOption = {
  id: string;
  name: string;
  category: string;
};

type MemberOption = {
  id: string;
  displayName: string;
  avatarColor: string;
};

type InitialSession = {
  id: string;
  gameId: string;
  playedAt: string;
  notes: string;
  winnerId: string;
  participants: { familyMemberId: string; score: number | null }[];
};

function toLocalInputValue(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function RecordGameForm({
  games: initialGames,
  quickPickGames = [],
  members,
  initial,
}: {
  games: GameOption[];
  quickPickGames?: GameOption[];
  members: MemberOption[];
  initial?: InitialSession;
}) {
  const [games, setGames] = useState(initialGames);
  const [query, setQuery] = useState("");
  const [gameId, setGameId] = useState(initial?.gameId ?? "");
  const [showAddGame, setShowAddGame] = useState(false);
  const [selected, setSelected] = useState<string[]>(
    initial?.participants.map((p) => p.familyMemberId) ??
      members.map((m) => m.id),
  );
  const [scores, setScores] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    for (const p of initial?.participants ?? []) {
      map[p.familyMemberId] = p.score == null ? "" : String(p.score);
    }
    return map;
  });
  const [winnerId, setWinnerId] = useState(initial?.winnerId ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [addGameError, setAddGameError] = useState<string | null>(null);

  const filteredGames = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      if (quickPickGames.length > 0) return quickPickGames;
      return [...games]
        .sort((a, b) => a.name.localeCompare(b.name))
        .slice(0, 12);
    }
    return games
      .filter(
        (g) =>
          g.name.toLowerCase().includes(q) ||
          g.category.toLowerCase().includes(q),
      )
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [games, query, quickPickGames]);

  const selectedMembers = members.filter((m) => selected.includes(m.id));

  function toggleMember(id: string) {
    setSelected((prev) => {
      const next = prev.includes(id)
        ? prev.filter((x) => x !== id)
        : [...prev, id];
      if (!next.includes(winnerId)) setWinnerId("");
      return next;
    });
  }

  async function onAddGame(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setAddGameError(null);
    const formData = new FormData(e.currentTarget);
    const result = await createGameAction(formData);
    if (result?.error) {
      setAddGameError(result.error);
      if (result.existingId) {
        setGameId(result.existingId);
        setShowAddGame(false);
      }
      return;
    }
    if (result?.gameId) {
      const name = String(formData.get("name"));
      const category = String(formData.get("category"));
      setGames((prev) =>
        [...prev, { id: result.gameId!, name, category }].sort((a, b) =>
          a.name.localeCompare(b.name),
        ),
      );
      setGameId(result.gameId);
      setQuery(name);
      setShowAddGame(false);
    }
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (!gameId) {
      setError("Select a game.");
      return;
    }
    if (selected.length < 2) {
      setError("Select at least two players.");
      return;
    }
    if (!winnerId) {
      setError("Pick a winner.");
      return;
    }

    const formData = new FormData(e.currentTarget);
    formData.set("gameId", gameId);
    formData.set("winnerId", winnerId);
    for (const id of selected) {
      formData.append("participantIds", id);
      formData.set(`score_${id}`, scores[id] ?? "");
    }

    startTransition(async () => {
      const result = initial
        ? await updateSessionAction(initial.id, formData)
        : await recordSessionAction(formData);
      if (result?.error) setError(result.error);
    });
  }

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <div>
          <Label htmlFor="game-search">Game</Label>
          <Input
            id="game-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search the catalog…"
          />
        </div>
        {!query.trim() && quickPickGames.length > 0 && (
          <p className="text-xs text-[var(--color-muted)]">
            Quick picks — recent + most played
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          {filteredGames.map((game) => (
            <button
              key={game.id}
              type="button"
              onClick={() => {
                setGameId(game.id);
                setQuery(game.name);
                setShowAddGame(false);
              }}
              className={cn(
                "rounded-full border px-3 py-1.5 text-sm transition",
                gameId === game.id
                  ? "border-[var(--color-teal)] bg-[var(--color-teal)] text-[var(--color-on-primary)] font-bold shadow-[var(--glow-lime)]"
                  : "border-[var(--color-border)] bg-[var(--color-panel)] hover:border-[var(--color-teal)]/50",
              )}
            >
              {game.name}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="text-sm font-medium text-[var(--color-teal)]"
          onClick={() => setShowAddGame((v) => !v)}
        >
          {showAddGame ? "Cancel new game" : "Can’t find it? Add a game"}
        </button>

        {showAddGame && (
          <form
            onSubmit={onAddGame}
            className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-panel)] p-4 space-y-3"
          >
            <div>
              <Label htmlFor="new-name">Game name</Label>
              <Input
                id="new-name"
                name="name"
                required
                defaultValue={query}
              />
            </div>
            <div>
              <Label htmlFor="category">Category</Label>
              <select
                id="category"
                name="category"
                className="w-full h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-panel)] px-3"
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
              <Label htmlFor="description">Description (optional)</Label>
              <Input id="description" name="description" />
            </div>
            {addGameError && (
              <p className="text-sm text-red-700">{addGameError}</p>
            )}
            <Button type="submit" size="sm">
              Add to catalog
            </Button>
          </form>
        )}
      </section>

      <form onSubmit={onSubmit} className="space-y-8">
        <div>
          <Label htmlFor="playedAt">When</Label>
          <Input
            id="playedAt"
            name="playedAt"
            type="datetime-local"
            required
            defaultValue={
              initial?.playedAt ?? toLocalInputValue(new Date())
            }
          />
        </div>

        <section className="space-y-3">
          <Label>Who played?</Label>
          <div className="grid gap-2 sm:grid-cols-2">
            {members.map((member) => {
              const active = selected.includes(member.id);
              return (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => toggleMember(member.id)}
                  className={cn(
                    "flex items-center gap-3 rounded-2xl border px-3 py-3 text-left transition",
                    active
                      ? "border-[var(--color-teal)] bg-[var(--color-teal)]/10 shadow-[var(--glow-lime)]"
                      : "border-[var(--color-border)] bg-[var(--color-panel)]",
                  )}
                >
                  <Avatar name={member.displayName} color={member.avatarColor} />
                  <span className="font-medium">{member.displayName}</span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="space-y-3">
          <Label>Winner</Label>
          <div className="flex flex-wrap gap-2">
            {selectedMembers.map((member) => (
              <button
                key={member.id}
                type="button"
                onClick={() => setWinnerId(member.id)}
                className={cn(
                  "rounded-full px-3 py-1.5 text-sm border transition",
                  winnerId === member.id
                    ? "bg-[var(--color-amber)] border-[var(--color-amber)] text-white font-bold shadow-[var(--glow-pink)]"
                    : "bg-[var(--color-panel)] border-[var(--color-border)]",
                )}
              >
                {member.displayName}
              </button>
            ))}
          </div>
        </section>

        <section className="space-y-3">
          <Label>Scores (optional)</Label>
          <div className="space-y-2">
            {selectedMembers.map((member) => (
              <div
                key={member.id}
                className="flex items-center justify-between gap-3"
              >
                <span className="text-sm">{member.displayName}</span>
                <Input
                  className="max-w-28"
                  inputMode="decimal"
                  placeholder="—"
                  value={scores[member.id] ?? ""}
                  onChange={(e) =>
                    setScores((prev) => ({
                      ...prev,
                      [member.id]: e.target.value,
                    }))
                  }
                />
              </div>
            ))}
          </div>
        </section>

        <div>
          <Label htmlFor="notes">Notes (optional)</Label>
          <Textarea
            id="notes"
            name="notes"
            placeholder="Epic comeback, house rules, etc."
            defaultValue={initial?.notes ?? ""}
          />
        </div>

        {error && (
          <p className="text-sm text-red-700 bg-red-50 rounded-lg px-3 py-2">
            {error}
          </p>
        )}

        <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={pending}>
          {pending
            ? "Saving…"
            : initial
              ? "Save changes"
              : "Save game"}
        </Button>
      </form>
    </div>
  );
}

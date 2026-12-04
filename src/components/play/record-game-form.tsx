"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import {
  createGameAction,
  recordSessionAction,
  updateSessionAction,
} from "@/lib/actions";
import {
  OUTCOME_MODES,
  outcomeModeLabel,
  type OutcomeMode,
} from "@/lib/outcome";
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
  isGuest?: boolean;
};

type InitialSession = {
  id: string;
  gameId: string;
  playedAt: string;
  notes: string;
  outcomeMode?: OutcomeMode;
  highlightNote?: string;
  winnerIds: string[];
  participants: {
    familyMemberId: string;
    score: number | null;
    placement: number | null;
  }[];
};

function toLocalInputValue(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function RecordGameForm({
  games: initialGames,
  quickPickGames = [],
  members,
  lastOutcomeByGame = {},
  initial,
}: {
  games: GameOption[];
  quickPickGames?: GameOption[];
  members: MemberOption[];
  lastOutcomeByGame?: Record<string, OutcomeMode>;
  initial?: InitialSession;
}) {
  const rosterMembers = members.filter((m) => !m.isGuest);
  const guestMembers = members.filter((m) => m.isGuest);

  const [games, setGames] = useState(initialGames);
  const [query, setQuery] = useState("");
  const [gameId, setGameId] = useState(initial?.gameId ?? "");
  const [showAddGame, setShowAddGame] = useState(false);
  const [selected, setSelected] = useState<string[]>(
    initial?.participants.map((p) => p.familyMemberId) ??
      rosterMembers.map((m) => m.id),
  );
  const [scores, setScores] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    for (const p of initial?.participants ?? []) {
      map[p.familyMemberId] = p.score == null ? "" : String(p.score);
    }
    return map;
  });
  const [placements, setPlacements] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    for (const p of initial?.participants ?? []) {
      map[p.familyMemberId] =
        p.placement == null ? "" : String(p.placement);
    }
    return map;
  });
  const [winnerIds, setWinnerIds] = useState<string[]>(
    initial?.winnerIds ?? [],
  );
  const [outcomeMode, setOutcomeMode] = useState<OutcomeMode>(
    initial?.outcomeMode ?? "winner",
  );
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [addGameError, setAddGameError] = useState<string | null>(null);

  useEffect(() => {
    if (initial || !gameId) return;
    const remembered = lastOutcomeByGame[gameId];
    if (remembered) setOutcomeMode(remembered);
  }, [gameId, initial, lastOutcomeByGame]);

  const filteredGames = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      if (quickPickGames.length > 0) return quickPickGames;
      return [...games]
        .sort((a, b) => a.name.localeCompare(b.name))
        .slice(0, 12);
    }
    return games
      .filter((g) => g.name.toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name))
      .slice(0, 20);
  }, [games, query, quickPickGames]);

  const selectedMembers = members.filter((m) => selected.includes(m.id));

  function toggleMember(id: string) {
    setSelected((prev) => {
      const next = prev.includes(id)
        ? prev.filter((x) => x !== id)
        : [...prev, id];
      setWinnerIds((w) => w.filter((wid) => next.includes(wid)));
      return next;
    });
  }

  function toggleWinner(id: string) {
    setWinnerIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  async function onAddGame(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setAddGameError(null);
    const formData = new FormData(e.currentTarget);
    const result = await createGameAction(formData);
    if (result?.error) {
      setAddGameError(result.error);
      return;
    }
    if (result?.game) {
      setGames((prev) =>
        [...prev, result.game!].sort((a, b) => a.name.localeCompare(b.name)),
      );
      setGameId(result.game.id);
      setQuery("");
      setShowAddGame(false);
    }
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    if (!gameId) {
      setError("Pick a game.");
      return;
    }
    if (selected.length < 2) {
      setError("Select at least 2 players.");
      return;
    }

    const formData = new FormData(e.currentTarget);
    formData.set("gameId", gameId);
    formData.set("outcomeMode", outcomeMode);
    for (const id of selected) {
      formData.append("participantIds", id);
      formData.set(`score_${id}`, scores[id] ?? "");
      formData.set(`placement_${id}`, placements[id] ?? "");
    }
    for (const id of winnerIds) {
      formData.append("winnerIds", id);
    }

    startTransition(async () => {
      const result = initial
        ? await updateSessionAction(initial.id, formData)
        : await recordSessionAction(formData);
      if (result?.error) setError(result.error);
    });
  }

  // Auto-suggest winners from scores
  useEffect(() => {
    if (outcomeMode !== "score" || initial) return;
    const numeric = selected
      .map((id) => ({ id, score: Number(scores[id]) }))
      .filter((s) => scores[s.id]?.trim() && Number.isFinite(s.score));
    if (numeric.length === 0) return;
    const best = Math.max(...numeric.map((s) => s.score));
    setWinnerIds(numeric.filter((s) => s.score === best).map((s) => s.id));
  }, [outcomeMode, scores, selected, initial]);

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <Label htmlFor="game-search">Game</Label>
        <Input
          id="game-search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search catalog…"
        />
        <div className="flex flex-wrap gap-2">
          {filteredGames.map((game) => (
            <button
              key={game.id}
              type="button"
              onClick={() => setGameId(game.id)}
              className={cn(
                "rounded-full px-3 py-1.5 text-sm border transition",
                gameId === game.id
                  ? "bg-[var(--color-teal)] border-[var(--color-teal)] text-[var(--color-on-primary)] font-bold shadow-[var(--glow-lime)]"
                  : "bg-[var(--color-panel)] border-[var(--color-border)]",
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

      <form onSubmit={onSubmit} className="space-y-8" encType="multipart/form-data">
        <div>
          <Label htmlFor="playedAt">When did you play?</Label>
          <Input
            id="playedAt"
            name="playedAt"
            type="datetime-local"
            required
            defaultValue={
              initial?.playedAt ?? toLocalInputValue(new Date())
            }
          />
          <p className="mt-1 text-xs text-[var(--color-muted)]">
            Defaults to now — change this to log a past game night.
          </p>
        </div>

        <section className="space-y-3">
          <Label>How was the winner decided?</Label>
          <div className="flex flex-wrap gap-2">
            {OUTCOME_MODES.map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setOutcomeMode(mode)}
                className={cn(
                  "rounded-full px-3 py-1.5 text-sm border transition",
                  outcomeMode === mode
                    ? "bg-[var(--color-cyan)]/20 border-[var(--color-cyan)] text-[var(--color-cyan)] font-bold"
                    : "bg-[var(--color-panel)] border-[var(--color-border)]",
                )}
              >
                {outcomeModeLabel(mode)}
              </button>
            ))}
          </div>
          <p className="text-xs text-[var(--color-muted)]">
            Remembers the last mode you used for this game.
          </p>
        </section>

        <section className="space-y-3">
          <Label>Who played?</Label>
          <div className="grid gap-2 sm:grid-cols-2">
            {rosterMembers.map((member) => {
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
          {guestMembers.length > 0 && (
            <div className="pt-2">
              <p className="text-sm text-[var(--color-muted)] mb-2">
                Guests (optional — not selected by default)
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {guestMembers.map((member) => {
                  const active = selected.includes(member.id);
                  return (
                    <button
                      key={member.id}
                      type="button"
                      onClick={() => toggleMember(member.id)}
                      className={cn(
                        "flex items-center gap-3 rounded-2xl border px-3 py-3 text-left transition",
                        active
                          ? "border-[var(--color-amber)] bg-[var(--color-amber)]/10"
                          : "border-dashed border-[var(--color-border)] bg-[var(--color-panel)]",
                      )}
                    >
                      <Avatar
                        name={member.displayName}
                        color={member.avatarColor}
                      />
                      <span className="font-medium">
                        {member.displayName}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {(outcomeMode === "winner" || outcomeMode === "score") && (
          <section className="space-y-3">
            <Label>
              {outcomeMode === "score" ? "Winner (from scores)" : "Winner"}
            </Label>
            <div className="flex flex-wrap gap-2">
              {selectedMembers.map((member) => (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => toggleWinner(member.id)}
                  className={cn(
                    "rounded-full px-3 py-1.5 text-sm border transition",
                    winnerIds.includes(member.id)
                      ? "bg-[var(--color-amber)] border-[var(--color-amber)] text-white font-bold shadow-[var(--glow-pink)]"
                      : "bg-[var(--color-panel)] border-[var(--color-border)]",
                  )}
                >
                  {member.displayName}
                </button>
              ))}
            </div>
            {outcomeMode === "winner" && (
              <p className="text-xs text-[var(--color-muted)]">
                Tap more than one for a tie.
              </p>
            )}
          </section>
        )}

        {outcomeMode === "score" && (
          <section className="space-y-3">
            <Label>Scores</Label>
            <div className="space-y-2">
              {selectedMembers.map((member) => (
                <div
                  key={member.id}
                  className="flex items-center justify-between gap-3"
                >
                  <span className="text-sm font-medium">
                    {member.displayName}
                  </span>
                  <Input
                    className="max-w-28"
                    inputMode="decimal"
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
        )}

        {outcomeMode === "place" && (
          <section className="space-y-3">
            <Label>Places (1 = best)</Label>
            <div className="space-y-2">
              {selectedMembers.map((member) => (
                <div
                  key={member.id}
                  className="flex items-center justify-between gap-3"
                >
                  <span className="text-sm font-medium">
                    {member.displayName}
                  </span>
                  <Input
                    className="max-w-28"
                    inputMode="numeric"
                    placeholder="1"
                    value={placements[member.id] ?? ""}
                    onChange={(e) =>
                      setPlacements((prev) => ({
                        ...prev,
                        [member.id]: e.target.value,
                      }))
                    }
                  />
                </div>
              ))}
            </div>
            <p className="text-xs text-[var(--color-muted)]">
              Same place number = tie. Lowest place wins the crown.
            </p>
          </section>
        )}

        <div>
          <Label htmlFor="notes">Notes (optional)</Label>
          <Textarea id="notes" name="notes" defaultValue={initial?.notes} />
        </div>

        <section className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] p-4 space-y-3">
          <div>
            <h3 className="font-[family-name:var(--font-display)] text-xl">
              Highlight
            </h3>
            <p className="text-sm text-[var(--color-muted)]">
              Optional note + photo for the night — shows at the bottom of the
              session.
            </p>
          </div>
          <div>
            <Label htmlFor="highlightNote">Highlight note</Label>
            <Textarea
              id="highlightNote"
              name="highlightNote"
              defaultValue={initial?.highlightNote ?? ""}
              placeholder="Best comeback of the night…"
            />
          </div>
          <div>
            <Label htmlFor="highlightImage">Photo</Label>
            <Input
              id="highlightImage"
              name="highlightImage"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
            />
          </div>
        </section>

        {error && (
          <p className="text-sm text-red-700 bg-red-50 rounded-lg px-3 py-2">
            {error}
          </p>
        )}

        <Button type="submit" disabled={pending} className="w-full sm:w-auto">
          {pending
            ? "Saving…"
            : initial
              ? "Save changes"
              : "Log this game"}
        </Button>
      </form>
    </div>
  );
}

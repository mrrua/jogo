"use client";

import { useMemo, useState, useTransition } from "react";
import {
  createGameAction,
  recordSessionAction,
  updateSessionAction,
} from "@/lib/actions";
import {
  MAX_TEAMS,
  OUTCOME_MODES,
  bestScorers,
  isScoreMode,
  outcomeModeLabel,
  teamLabel,
  type OutcomeMode,
} from "@/lib/outcome";
import { GAME_CATEGORIES } from "@/lib/validations";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PickGameFromBgg } from "@/components/games/bgg-search";
import { FormError } from "@/components/ui/form-message";

type GameOption = {
  id: string;
  name: string;
  category: string;
  minPlayers?: number | null;
  maxPlayers?: number | null;
  isCooperative?: boolean | null;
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
    memberId: string;
    score: number | null;
    placement: number | null;
    team?: number | null;
  }[];
};

const OUTCOME_HELP: Record<OutcomeMode, string> = {
  winner: "Tap the winner (or several for a tie).",
  score: "Enter scores; the highest score wins.",
  low_score: "Enter scores; the lowest score wins.",
  place: "Give everyone a finishing place.",
  team: "Split players into teams and pick the team that won.",
  coop: "Everyone plays together against the game. Doesn’t count toward head-to-head stats.",
};

function toLocalInputValue(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function RecordGameForm({
  games: initialGames,
  quickPickGames = [],
  bggEnabled = false,
  members,
  lastOutcomeByGame = {},
  initial,
  preset,
}: {
  games: GameOption[];
  quickPickGames?: GameOption[];
  bggEnabled?: boolean;
  members: MemberOption[];
  lastOutcomeByGame?: Record<string, OutcomeMode>;
  initial?: InitialSession;
  /** Starting point for a new game ("Play again"); ignored when editing. */
  preset?: {
    gameId?: string;
    memberIds: string[];
    outcomeMode?: OutcomeMode;
    teams: Record<string, number>;
  };
}) {
  const rosterMembers = members.filter((m) => !m.isGuest);
  const guestMembers = members.filter((m) => m.isGuest);

  const [games, setGames] = useState(initialGames);
  const [query, setQuery] = useState("");
  const [gameId, setGameId] = useState(
    initial?.gameId ?? preset?.gameId ?? "",
  );
  const [showAddGame, setShowAddGame] = useState(false);
  const [selected, setSelected] = useState<string[]>(
    initial?.participants.map((p) => p.memberId) ??
      (preset && preset.memberIds.length > 0 ? preset.memberIds : undefined) ??
      rosterMembers.map((m) => m.id),
  );
  const [scores, setScores] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    for (const p of initial?.participants ?? []) {
      map[p.memberId] = p.score == null ? "" : String(p.score);
    }
    return map;
  });
  const [placements, setPlacements] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    for (const p of initial?.participants ?? []) {
      map[p.memberId] =
        p.placement == null ? "" : String(p.placement);
    }
    return map;
  });
  const [winnerIds, setWinnerIds] = useState<string[]>(() => {
    if (!initial) return [];
    const mode = initial.outcomeMode ?? "winner";
    if (!isScoreMode(mode)) return initial.winnerIds;
    // Older games may have saved the wrong scorer; show what the scores say.
    const best = bestScorers(
      initial.participants.map((p) => p.memberId),
      Object.fromEntries(initial.participants.map((p) => [p.memberId, p.score])),
      mode,
    );
    const kept = initial.winnerIds.filter((id) => best.includes(id));
    return kept.length > 0 ? kept : best;
  });
  const [outcomeMode, setOutcomeMode] = useState<OutcomeMode>(
    initial?.outcomeMode ??
      preset?.outcomeMode ??
      (preset?.gameId ? lastOutcomeByGame[preset.gameId] : undefined) ??
      (preset?.gameId &&
      initialGames.find((g) => g.id === preset.gameId)?.isCooperative
        ? "coop"
        : undefined) ??
      "winner",
  );
  const [teams, setTeams] = useState<Record<string, number>>(() => {
    const map: Record<string, number> = {};
    for (const p of initial?.participants ?? []) {
      if (p.team != null) map[p.memberId] = p.team;
    }
    if (!initial && preset) Object.assign(map, preset.teams);
    return map;
  });
  const [teamCount, setTeamCount] = useState(() =>
    Math.max(2, ...Object.values(teams)),
  );
  const [winningTeam, setWinningTeam] = useState<number | null>(() => {
    if (initial?.outcomeMode !== "team") return null;
    const winner = initial.participants.find((p) =>
      initial.winnerIds.includes(p.memberId),
    );
    return winner?.team ?? null;
  });
  const [coopResult, setCoopResult] = useState<"won" | "lost" | null>(() => {
    if (initial?.outcomeMode !== "coop") return null;
    return initial.winnerIds.length > 0 ? "won" : "lost";
  });
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [addGameError, setAddGameError] = useState<string | null>(null);

  function selectGame(id: string, picked?: GameOption) {
    setGameId(id);
    if (initial) return;
    const remembered = lastOutcomeByGame[id];
    if (remembered) changeMode(remembered);
    // First time with a game BGG calls cooperative: start in co-op mode.
    else if ((picked ?? games.find((g) => g.id === id))?.isCooperative) {
      changeMode("coop");
    }
  }

  function onBggPicked(game: GameOption) {
    setGames((prev) =>
      prev.some((g) => g.id === game.id)
        ? prev
        : [...prev, game].sort((a, b) => a.name.localeCompare(b.name)),
    );
    selectGame(game.id, game);
    setQuery("");
    setShowAddGame(false);
  }

  function changeMode(mode: OutcomeMode) {
    setOutcomeMode(mode);
    // Switching between high and low score flips who's winning.
    suggestWinners(scores, mode);
    if (mode === "team") {
      // Deal unassigned players onto teams alternately so there's a starting split.
      setTeams((prev) => {
        const next = { ...prev };
        let i = 0;
        for (const id of selected) {
          if (next[id] == null) next[id] = (i % teamCount) + 1;
          i += 1;
        }
        return next;
      });
    }
  }

  /** Pick the best scorer(s) for the given mode: highest or lowest. */
  function suggestWinners(
    nextScores: Record<string, string>,
    mode: OutcomeMode,
    ids: string[] = selected,
  ) {
    if (!isScoreMode(mode)) return;
    const numeric: Record<string, number | null> = {};
    for (const sid of ids) {
      const raw = nextScores[sid]?.trim();
      numeric[sid] = raw ? Number(raw) : null;
    }
    setWinnerIds(bestScorers(ids, numeric, mode));
  }

  function setScore(id: string, value: string) {
    const nextScores = { ...scores, [id]: value };
    setScores(nextScores);
    suggestWinners(nextScores, outcomeMode);
  }

  const filteredGames = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      const base =
        quickPickGames.length > 0
          ? quickPickGames
          : [...games].sort((a, b) => a.name.localeCompare(b.name)).slice(0, 12);
      // Keep the picked game visible even when it isn't a quick pick
      // (e.g. arriving from a game's Play button).
      const picked = games.find((g) => g.id === gameId);
      return picked && !base.some((g) => g.id === picked.id) ? [picked, ...base] : base;
    }
    return games
      .filter((g) => g.name.toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name))
      .slice(0, 20);
  }, [games, query, quickPickGames, gameId]);

  const selectedMembers = members.filter((m) => selected.includes(m.id));

  function toggleMember(id: string) {
    const next = selected.includes(id)
      ? selected.filter((x) => x !== id)
      : [...selected, id];
    setSelected(next);
    if (isScoreMode(outcomeMode)) suggestWinners(scores, outcomeMode, next);
    else setWinnerIds((w) => w.filter((wid) => next.includes(wid)));
    if (outcomeMode === "team" && !selected.includes(id) && teams[id] == null) {
      // New player joins the smallest team.
      const sizes = Array.from({ length: teamCount }, (_, i) => ({
        team: i + 1,
        size: next.filter((x) => teams[x] === i + 1).length,
      })).sort((a, b) => a.size - b.size || a.team - b.team);
      setTeams((prev) => ({ ...prev, [id]: sizes[0]!.team }));
    }
  }

  // In score modes the scores choose the winner; ties can be broken by tapping.
  const tiedBest = isScoreMode(outcomeMode)
    ? bestScorers(
        selected,
        Object.fromEntries(
          selected.map((id) => {
            const raw = scores[id]?.trim();
            return [id, raw ? Number(raw) : null];
          }),
        ),
        outcomeMode,
      )
    : [];

  function toggleWinner(id: string) {
    if (isScoreMode(outcomeMode)) {
      if (tiedBest.length < 2 || !tiedBest.includes(id)) return;
      setWinnerIds((prev) => {
        const next = prev.includes(id)
          ? prev.filter((x) => x !== id)
          : [...prev, id];
        return next.length > 0 ? next : tiedBest;
      });
      return;
    }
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
        prev.some((g) => g.id === result.game!.id)
          ? prev
          : [...prev, result.game!].sort((a, b) => a.name.localeCompare(b.name)),
      );
      selectGame(result.game.id);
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
    const minPlayers = outcomeMode === "coop" ? 1 : 2;
    if (selected.length < minPlayers) {
      setError(
        minPlayers === 1 ? "Select at least 1 player." : "Select at least 2 players.",
      );
      return;
    }

    const formData = new FormData(e.currentTarget);
    formData.set("gameId", gameId);
    formData.set("outcomeMode", outcomeMode);
    for (const id of selected) {
      formData.append("participantIds", id);
      formData.set(`score_${id}`, scores[id] ?? "");
      formData.set(`placement_${id}`, placements[id] ?? "");
      if (outcomeMode === "team" && teams[id] != null) {
        formData.set(`team_${id}`, String(teams[id]));
      }
    }
    if (outcomeMode === "team" && winningTeam != null) {
      formData.set("winningTeam", String(winningTeam));
    }
    if (outcomeMode === "coop" && coopResult) {
      formData.set("coopResult", coopResult);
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

  const teamsInUse = Array.from({ length: teamCount }, (_, i) => i + 1);

  const currentGame = games.find((g) => g.id === gameId);
  const playerCountWarning = (() => {
    if (!currentGame || selected.length === 0) return null;
    const { minPlayers: min, maxPlayers: max } = currentGame;
    const n = selected.length;
    const span = min && max ? (min === max ? `${min}` : `${min}–${max}`) : null;
    if (max && n > max) {
      return `${currentGame.name} is for ${span ?? `up to ${max}`} players; you've picked ${n}.`;
    }
    if (min && n < min && n >= 1) {
      return `${currentGame.name} needs at least ${min} players; you've picked ${n}.`;
    }
    return null;
  })();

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
              onClick={() => selectGame(game.id)}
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

        {showAddGame && bggEnabled && (
          <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-panel)] p-4 space-y-3">
            <p className="text-sm text-[var(--color-muted)]">
              Find it on BoardGameGeek, or add it by hand below.
            </p>
            <PickGameFromBgg initialQuery={query} onPicked={onBggPicked} />
          </div>
        )}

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
            <FormError>{addGameError}</FormError>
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
                onClick={() => changeMode(mode)}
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
            {OUTCOME_HELP[outcomeMode]} Remembers the last mode you used for
            this game.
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
          {playerCountWarning && (
            <p className="rounded-xl border border-[var(--color-amber)]/40 px-3 py-2 text-sm text-[var(--color-amber)]">
              {playerCountWarning}
            </p>
          )}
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

        {(outcomeMode === "winner" ||
          outcomeMode === "score" ||
          outcomeMode === "low_score") && (
          <section className="space-y-3">
            <Label>
              {outcomeMode === "winner" ? "Winner" : "Winner (from scores)"}
            </Label>
            <div className="flex flex-wrap gap-2">
              {selectedMembers.map((member) => (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => toggleWinner(member.id)}
                  disabled={
                    isScoreMode(outcomeMode) &&
                    !(tiedBest.length > 1 && tiedBest.includes(member.id))
                  }
                  className={cn(
                    "rounded-full px-3 py-1.5 text-sm border transition disabled:cursor-default",
                    winnerIds.includes(member.id)
                      ? "bg-[var(--color-amber)] border-[var(--color-amber)] text-white font-bold shadow-[var(--glow-pink)]"
                      : "bg-[var(--color-panel)] border-[var(--color-border)]",
                  )}
                >
                  {member.displayName}
                </button>
              ))}
            </div>
            <p className="text-xs text-[var(--color-muted)]">
              {outcomeMode === "winner"
                ? "Tap more than one for a tie."
                : tiedBest.length > 1
                  ? "Tied for the best score: keep everyone for a shared win, or tap to break the tie."
                  : outcomeMode === "low_score"
                    ? "The lowest score wins."
                    : "The highest score wins."}
            </p>
          </section>
        )}

        {(outcomeMode === "score" || outcomeMode === "low_score") && (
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
                    onChange={(e) => setScore(member.id, e.target.value)}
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

        {outcomeMode === "team" && (
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <Label>Teams</Label>
              <div className="flex items-center gap-2 text-sm">
                <button
                  type="button"
                  disabled={teamCount <= 2}
                  onClick={() => {
                    const removed = teamCount;
                    setTeamCount(teamCount - 1);
                    setTeams((prev) => {
                      const next = { ...prev };
                      for (const [id, t] of Object.entries(next)) {
                        if (t === removed) next[id] = 1;
                      }
                      return next;
                    });
                    if (winningTeam === removed) setWinningTeam(null);
                  }}
                  className="rounded-full border border-[var(--color-border)] px-3 py-1 disabled:opacity-40"
                >
                  − Team
                </button>
                <button
                  type="button"
                  disabled={teamCount >= MAX_TEAMS}
                  onClick={() => setTeamCount(teamCount + 1)}
                  className="rounded-full border border-[var(--color-border)] px-3 py-1 disabled:opacity-40"
                >
                  + Team
                </button>
              </div>
            </div>
            <div className="space-y-2">
              {selectedMembers.map((member) => (
                <div
                  key={member.id}
                  className="flex flex-wrap items-center justify-between gap-2"
                >
                  <span className="flex items-center gap-2 text-sm font-medium">
                    <Avatar
                      name={member.displayName}
                      color={member.avatarColor}
                      size="sm"
                    />
                    {member.displayName}
                  </span>
                  <div className="flex gap-1" role="radiogroup" aria-label={`${member.displayName}'s team`}>
                    {teamsInUse.map((t) => (
                      <button
                        key={t}
                        type="button"
                        role="radio"
                        aria-checked={teams[member.id] === t}
                        onClick={() =>
                          setTeams((prev) => ({ ...prev, [member.id]: t }))
                        }
                        className={cn(
                          "h-9 w-9 rounded-full border text-sm font-bold transition",
                          teams[member.id] === t
                            ? "bg-[var(--color-cyan)]/20 border-[var(--color-cyan)] text-[var(--color-cyan)]"
                            : "bg-[var(--color-panel)] border-[var(--color-border)] text-[var(--color-muted)]",
                        )}
                      >
                        {String.fromCharCode(64 + t)}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div className="space-y-2">
              <Label>Winning team</Label>
              <div className="flex flex-wrap gap-2">
                {teamsInUse.map((t) => {
                  const names = selectedMembers
                    .filter((m) => teams[m.id] === t)
                    .map((m) => m.displayName);
                  if (names.length === 0) return null;
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setWinningTeam(t)}
                      className={cn(
                        "rounded-2xl px-3 py-2 text-left text-sm border transition",
                        winningTeam === t
                          ? "bg-[var(--color-amber)] border-[var(--color-amber)] text-white font-bold shadow-[var(--glow-pink)]"
                          : "bg-[var(--color-panel)] border-[var(--color-border)]",
                      )}
                    >
                      <span className="block font-bold">{teamLabel(t)}</span>
                      <span className="block text-xs opacity-80">
                        {names.join(", ")}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {outcomeMode === "coop" && (
          <section className="space-y-3">
            <Label>How did the group do?</Label>
            <div className="flex flex-wrap gap-2">
              {(["won", "lost"] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setCoopResult(r)}
                  className={cn(
                    "rounded-full px-4 py-2 text-sm border transition",
                    coopResult === r
                      ? r === "won"
                        ? "bg-[var(--color-teal)] border-[var(--color-teal)] text-[var(--color-on-primary)] font-bold shadow-[var(--glow-lime)]"
                        : "bg-[var(--color-ink-soft)]/20 border-[var(--color-ink-soft)] font-bold"
                      : "bg-[var(--color-panel)] border-[var(--color-border)]",
                  )}
                >
                  {r === "won" ? "We won" : "The game won"}
                </button>
              ))}
            </div>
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

        <FormError>{error}</FormError>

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

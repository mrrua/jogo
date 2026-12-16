export const OUTCOME_MODES = [
  "winner",
  "score",
  "low_score",
  "place",
  "team",
  "coop",
] as const;
export type OutcomeMode = (typeof OUTCOME_MODES)[number];

export function isOutcomeMode(value: unknown): value is OutcomeMode {
  return (
    typeof value === "string" &&
    (OUTCOME_MODES as readonly string[]).includes(value)
  );
}

export function outcomeModeLabel(mode: OutcomeMode) {
  if (mode === "score") return "High score wins";
  if (mode === "low_score") return "Low score wins";
  if (mode === "place") return "By place";
  if (mode === "team") return "Teams";
  if (mode === "coop") return "Co-op";
  return "Winner only";
}

/** Co-op games are everyone vs. the game: they don't count in head-to-head stats. */
export function isCompetitiveMode(mode: string) {
  return mode !== "coop";
}

export function asOutcomeMode(value: unknown): OutcomeMode {
  return isOutcomeMode(value) ? value : "winner";
}

export const MAX_TEAMS = 6;

export function teamLabel(team: number) {
  return `Team ${String.fromCharCode(64 + team)}`;
}

export function isScoreMode(mode: string): mode is "score" | "low_score" {
  return mode === "score" || mode === "low_score";
}

/**
 * A typed number: null when empty, NaN when it can't be read. Accepts a comma
 * as the decimal ("3,5") and commas between thousands ("1,250").
 */
export function parseTypedNumber(raw: string | null | undefined): number | null {
  const text = (raw ?? "").trim().replace(/^[−–]/, "-");
  if (!text) return null;
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(text)) {
    return Number(text.replace(/,/g, ""));
  }
  if (/^-?(\d+([.,]\d*)?|[.,]\d+)$/.test(text)) {
    return Number(text.replace(",", "."));
  }
  return Number.NaN;
}

/** Players with the best score: highest for "score", lowest for "low_score". */
export function bestScorers(
  ids: string[],
  scores: Record<string, number | null | undefined>,
  mode: "score" | "low_score",
): string[] {
  const numeric = ids
    .map((id) => ({ id, score: scores[id] }))
    .filter((s): s is { id: string; score: number } =>
      typeof s.score === "number" && Number.isFinite(s.score),
    );
  if (numeric.length === 0) return [];
  const values = numeric.map((s) => s.score);
  const best = mode === "low_score" ? Math.min(...values) : Math.max(...values);
  return numeric.filter((s) => s.score === best).map((s) => s.id);
}

/** Derive winners + placements from mode inputs. */
export function resolveOutcomes(input: {
  mode: OutcomeMode;
  participantIds: string[];
  winnerIds: string[];
  scores: Record<string, number | null>;
  placements: Record<string, number | null>;
  teams?: Record<string, number | null>;
  winningTeam?: number | null;
  coopWon?: boolean | null;
}): {
  winners: Set<string>;
  placementById: Record<string, number | null>;
  error?: string;
} {
  const { mode, participantIds, winnerIds, scores, placements } = input;

  if (mode === "coop") {
    if (participantIds.length < 1) {
      return { winners: new Set(), placementById: {}, error: "Select at least 1 player" };
    }
    if (input.coopWon == null) {
      return {
        winners: new Set(),
        placementById: {},
        error: "Did the group win or lose?",
      };
    }
    const placementById: Record<string, number | null> = {};
    for (const id of participantIds) placementById[id] = null;
    return {
      winners: new Set(input.coopWon ? participantIds : []),
      placementById,
    };
  }

  if (participantIds.length < 2) {
    return {
      winners: new Set(),
      placementById: {},
      error: "Select at least 2 players",
    };
  }

  if (mode === "winner") {
    const winners = winnerIds.filter((id) => participantIds.includes(id));
    if (winners.length === 0) {
      return {
        winners: new Set(),
        placementById: {},
        error: "Pick at least one winner",
      };
    }
    const placementById: Record<string, number | null> = {};
    for (const id of participantIds) {
      placementById[id] = winners.includes(id) ? 1 : null;
    }
    return { winners: new Set(winners), placementById };
  }

  if (mode === "score" || mode === "low_score") {
    // "score": highest wins. "low_score": lowest wins.
    const lowWins = mode === "low_score";
    const numeric = participantIds
      .map((id) => ({ id, score: scores[id] ?? null }))
      .filter((s): s is { id: string; score: number } => s.score != null);
    if (numeric.length === 0) {
      return {
        winners: new Set(),
        placementById: {},
        error: "Enter at least one score",
      };
    }
    const autoWinners = bestScorers(participantIds, scores, mode);
    // The scores decide the winner. A hand-picked winner only counts as a
    // tie-break among players tied for the best score.
    const picked = winnerIds.filter((id) => autoWinners.includes(id));
    const winners = picked.length > 0 ? picked : autoWinners;

    // Rank best first; unscored last
    const ordered = [...participantIds].sort((a, b) => {
      const sa = scores[a];
      const sb = scores[b];
      if (sa == null && sb == null) return 0;
      if (sa == null) return 1;
      if (sb == null) return -1;
      return lowWins ? sa - sb : sb - sa;
    });
    const placementById: Record<string, number | null> = {};
    let place = 1;
    for (let i = 0; i < ordered.length; i += 1) {
      const id = ordered[i]!;
      const score = scores[id];
      if (score == null) {
        placementById[id] = null;
        continue;
      }
      if (i > 0) {
        const prevScore = scores[ordered[i - 1]!];
        if (prevScore != null && (lowWins ? score > prevScore : score < prevScore)) {
          place = i + 1;
        }
      }
      placementById[id] = place;
    }
    // A tie-break pick drops the other tied players to 2nd.
    for (const id of autoWinners) {
      if (!winners.includes(id)) placementById[id] = 2;
    }
    return { winners: new Set(winners), placementById };
  }

  if (mode === "team") {
    const teams = input.teams ?? {};
    const missing = participantIds.filter((id) => teams[id] == null);
    if (missing.length > 0) {
      return {
        winners: new Set(),
        placementById: {},
        error: "Put every player on a team",
      };
    }
    const distinct = new Set(participantIds.map((id) => teams[id]!));
    if (distinct.size < 2) {
      return {
        winners: new Set(),
        placementById: {},
        error: "Use at least 2 teams",
      };
    }
    const winningTeam = input.winningTeam ?? null;
    if (winningTeam == null || !distinct.has(winningTeam)) {
      return {
        winners: new Set(),
        placementById: {},
        error: "Pick the winning team",
      };
    }
    const placementById: Record<string, number | null> = {};
    const winners = new Set<string>();
    for (const id of participantIds) {
      const won = teams[id] === winningTeam;
      placementById[id] = won ? 1 : 2;
      if (won) winners.add(id);
    }
    return { winners, placementById };
  }

  // place mode
  const placementById: Record<string, number | null> = {};
  for (const id of participantIds) {
    const p = placements[id];
    placementById[id] = p != null && p >= 1 ? Math.floor(p) : null;
  }
  const placed = participantIds.filter((id) => placementById[id] != null);
  if (placed.length === 0) {
    return {
      winners: new Set(),
      placementById,
      error: "Assign at least one place",
    };
  }
  const bestPlace = Math.min(
    ...placed.map((id) => placementById[id] as number),
  );
  const winners = placed.filter((id) => placementById[id] === bestPlace);
  return { winners: new Set(winners), placementById };
}

/** One-line result for lists, e.g. "Ana won", "Team A won", "Won together". */
export function describeResult(
  mode: string,
  players: { memberNameSnapshot: string; isWinner: boolean; team?: number | null }[],
): string | null {
  const winners = players.filter((p) => p.isWinner);
  if (mode === "coop") {
    return winners.length > 0 ? "Won together" : "Lost to the game";
  }
  if (winners.length === 0) return null;
  const names = winners.map((p) => p.memberNameSnapshot);
  const joined =
    names.length <= 2
      ? names.join(" & ")
      : `${names.slice(0, -1).join(", ")} & ${names[names.length - 1]}`;
  if (mode === "team" && winners[0]?.team != null) {
    return `${teamLabel(winners[0].team)} won · ${joined}`;
  }
  return `${joined} won`;
}

/** "Team 2" for a team game's winning team, else null. */
export function winningTeamLabel(session: {
  outcomeMode: string;
  players: { isWinner: boolean; team?: number | null }[];
}) {
  if (session.outcomeMode !== "team") return null;
  const team = session.players.find((p) => p.isWinner)?.team;
  return team != null ? teamLabel(team) : null;
}

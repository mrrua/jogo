export const OUTCOME_MODES = ["winner", "score", "place"] as const;
export type OutcomeMode = (typeof OUTCOME_MODES)[number];

export function isOutcomeMode(value: unknown): value is OutcomeMode {
  return (
    typeof value === "string" &&
    (OUTCOME_MODES as readonly string[]).includes(value)
  );
}

export function outcomeModeLabel(mode: OutcomeMode) {
  if (mode === "score") return "By score";
  if (mode === "place") return "By place";
  return "Winner only";
}

/** Derive winners + placements from mode inputs. */
export function resolveOutcomes(input: {
  mode: OutcomeMode;
  participantIds: string[];
  winnerIds: string[];
  scores: Record<string, number | null>;
  placements: Record<string, number | null>;
}): {
  winners: Set<string>;
  placementById: Record<string, number | null>;
  error?: string;
} {
  const { mode, participantIds, winnerIds, scores, placements } = input;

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

  if (mode === "score") {
    const scored = participantIds.map((id) => ({
      id,
      score: scores[id] ?? null,
    }));
    const numeric = scored.filter((s) => s.score != null) as {
      id: string;
      score: number;
    }[];
    if (numeric.length === 0) {
      return {
        winners: new Set(),
        placementById: {},
        error: "Enter at least one score",
      };
    }
    const best = Math.max(...numeric.map((s) => s.score));
    const autoWinners = numeric.filter((s) => s.score === best).map((s) => s.id);
    const winners =
      winnerIds.filter((id) => participantIds.includes(id)).length > 0
        ? winnerIds.filter((id) => participantIds.includes(id))
        : autoWinners;

    // Rank by score desc; unscored last
    const ordered = [...participantIds].sort((a, b) => {
      const sa = scores[a];
      const sb = scores[b];
      if (sa == null && sb == null) return 0;
      if (sa == null) return 1;
      if (sb == null) return -1;
      return sb - sa;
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
        const prev = ordered[i - 1]!;
        const prevScore = scores[prev];
        if (prevScore != null && score < prevScore) place = i + 1;
      }
      placementById[id] = place;
    }
    return { winners: new Set(winners), placementById };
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

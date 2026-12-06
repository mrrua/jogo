import { bestScorers, resolveOutcomes } from "@/lib/outcome";

/**
 * Finds score games saved with the wrong winner (the Play form used to
 * pre-select the highest score even in low-score games) and works out the fix.
 */

export type RepairSessionInput = {
  id: string;
  outcomeMode: string;
  players: {
    id: string;
    memberId: string;
    score: number | null;
    placement: number | null;
    isWinner: boolean;
  }[];
};

export type RepairPlan = {
  sessionId: string;
  reason: "low_score_wrong_winner" | "score_game_won_by_lowest" | "score_stale_placement";
  newMode: "score" | "low_score";
  players: { id: string; isWinner: boolean; placement: number | null }[];
};

function plan(
  session: RepairSessionInput,
  mode: "score" | "low_score",
  winnerIds: string[],
  reason: RepairPlan["reason"],
): RepairPlan | null {
  const ids = session.players.map((p) => p.memberId);
  const scores = Object.fromEntries(session.players.map((p) => [p.memberId, p.score]));
  const result = resolveOutcomes({
    mode,
    participantIds: ids,
    winnerIds,
    scores,
    placements: {},
  });
  if (result.error) return null;
  const players = session.players.map((p) => ({
    id: p.id,
    isWinner: result.winners.has(p.memberId),
    placement: result.placementById[p.memberId] ?? null,
  }));
  const changed =
    mode !== session.outcomeMode ||
    players.some((np, i) => {
      const old = session.players[i]!;
      return np.isWinner !== old.isWinner || np.placement !== old.placement;
    });
  return changed ? { sessionId: session.id, reason, newMode: mode, players } : null;
}

export function planScoreRepairs(sessions: RepairSessionInput[]): {
  repairs: RepairPlan[];
  needsReview: string[];
} {
  const repairs: RepairPlan[] = [];
  const needsReview: string[] = [];

  for (const s of sessions) {
    const ids = s.players.map((p) => p.memberId);
    const scores = Object.fromEntries(s.players.map((p) => [p.memberId, p.score]));
    const winners = s.players.filter((p) => p.isWinner).map((p) => p.memberId);
    const scored = s.players.filter((p) => p.score != null);
    if (scored.length < 2) continue;

    if (s.outcomeMode === "low_score") {
      const fix = plan(s, "low_score", winners, "low_score_wrong_winner");
      if (fix) repairs.push(fix);
      continue;
    }
    if (s.outcomeMode !== "score") continue;

    const highest = bestScorers(ids, scores, "score");
    const lowest = bestScorers(ids, scores, "low_score");
    const allTied = highest.length === scored.length;
    const winnersAreHighest =
      winners.length > 0 && winners.every((w) => highest.includes(w));
    const winnersAreLowest =
      winners.length > 0 && winners.every((w) => lowest.includes(w));

    if (allTied || winnersAreHighest) {
      // Correct winner; only placements could be stale (tie-breaks).
      const fix = plan(s, "score", winners, "score_stale_placement");
      if (fix) repairs.push(fix);
    } else if (winnersAreLowest) {
      // Someone picked the lowest scorer by hand: this was a low-score game.
      const fix = plan(s, "low_score", winners, "score_game_won_by_lowest");
      if (fix) repairs.push(fix);
    } else {
      // Winner is neither the best nor the worst score: leave for a person.
      needsReview.push(s.id);
    }
  }
  return { repairs, needsReview };
}

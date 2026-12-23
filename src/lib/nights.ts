import { isCompetitiveMode } from "@/lib/outcome";

type NightSession = {
  outcomeMode: string;
  players: { memberId: string; isWinner: boolean }[];
};

/**
 * Who did best on a night. Co-op games are shared by the whole table, so they
 * are counted apart and never decide who won the most.
 */
export function summarizeNight(sessions: NightSession[]) {
  const wins = new Map<string, number>();
  const played = new Set<string>();
  let coopPlayed = 0;
  let coopWon = 0;
  for (const session of sessions) {
    const competitive = isCompetitiveMode(session.outcomeMode);
    if (!competitive) {
      coopPlayed += 1;
      if (session.players.some((p) => p.isWinner)) coopWon += 1;
    }
    for (const p of session.players) {
      played.add(p.memberId);
      if (competitive && p.isWinner) {
        wins.set(p.memberId, (wins.get(p.memberId) ?? 0) + 1);
      }
    }
  }
  const mostWins = Math.max(0, ...wins.values());
  return {
    playerCount: played.size,
    mostWins,
    /** Everyone sharing the most wins. */
    leaderIds: [...wins].filter(([, n]) => n === mostWins).map(([id]) => id),
    coopPlayed,
    coopWon,
  };
}

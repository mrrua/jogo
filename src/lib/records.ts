import { localDateKey } from "@/lib/calendar";
import { isCompetitiveMode } from "@/lib/outcome";
import { computeRatings, computeTeamAndCoopStats } from "@/lib/ratings";

/**
 * The group's all-time record book, computed from full history (oldest first).
 * Per-player records skip excluded members (guests, unless included); ties
 * share a record.
 */

export type RecordSessionInput = {
  id: string;
  gameId: string;
  gameNameSnapshot: string;
  playedAt: Date;
  outcomeMode: string;
  players: {
    memberId: string;
    score: number | null;
    placement: number | null;
    isWinner: boolean;
    team: number | null;
  }[];
};

export type RecordEntry = {
  id: string;
  title: string;
  value: string;
  /** Members who hold it (empty for group records). */
  holderIds: string[];
  detail: string;
  href?: string;
};

export type ScoreRecord = {
  gameId: string;
  gameName: string;
  direction: "high" | "low";
  score: number;
  holderIds: string[];
  sessionId: string;
  playedAt: Date;
  timesScored: number;
};

export type RecordBook = {
  records: RecordEntry[];
  scoreRecords: ScoreRecord[];
};

const fmtDate = (d: Date) =>
  d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

function fmtNumber(n: number) {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

/** Keep every key tied for the maximum value. */
function topOf<T>(entries: [T, number][]): { keys: T[]; value: number } | null {
  if (entries.length === 0) return null;
  const value = Math.max(...entries.map(([, v]) => v));
  return { keys: entries.filter(([, v]) => v === value).map(([k]) => k), value };
}

export function computeRecordBook(
  sessionsOldestFirst: RecordSessionInput[],
  options?: { excludeMemberIds?: Set<string> },
): RecordBook {
  const exclude = options?.excludeMemberIds ?? new Set<string>();
  const counts = (id: string) => !exclude.has(id);
  const records: RecordEntry[] = [];
  const competitive = sessionsOldestFirst.filter((s) =>
    isCompetitiveMode(s.outcomeMode),
  );
  const sessionById = new Map(sessionsOldestFirst.map((s) => [s.id, s]));

  /** A streak that hasn't been broken says so, rather than "ended". */
  const streakNote = (running: boolean, end: Date) =>
    running ? `Still going · last win ${fmtDate(end)}` : `Ended ${fmtDate(end)}`;

  // ── Longest win streak (overall), and in a single game ──
  const run = new Map<string, number>();
  const best = new Map<string, { len: number; endSessionId: string }>();
  const gameRun = new Map<string, number>();
  const gameBest = new Map<string, { len: number; endSessionId: string }>();
  for (const s of competitive) {
    for (const p of s.players) {
      if (!counts(p.memberId)) continue;
      const len = p.isWinner ? (run.get(p.memberId) ?? 0) + 1 : 0;
      run.set(p.memberId, len);
      if (len > (best.get(p.memberId)?.len ?? 0)) {
        best.set(p.memberId, { len, endSessionId: s.id });
      }
      const key = `${p.memberId}::${s.gameId}`;
      const glen = p.isWinner ? (gameRun.get(key) ?? 0) + 1 : 0;
      gameRun.set(key, glen);
      if (glen > (gameBest.get(key)?.len ?? 0)) {
        gameBest.set(key, { len: glen, endSessionId: s.id });
      }
    }
  }
  const streak = topOf([...best.entries()].map(([id, v]) => [id, v.len]));
  if (streak && streak.value >= 2) {
    const end = sessionById.get(best.get(streak.keys[0]!)!.endSessionId)!;
    records.push({
      id: "longest_streak",
      title: "Longest winning streak",
      value: `${streak.value} in a row`,
      holderIds: streak.keys,
      detail: streakNote(
        streak.keys.some((id) => run.get(id) === streak.value),
        end.playedAt,
      ),
    });
  }
  const gStreak = topOf([...gameBest.entries()].map(([k, v]) => [k, v.len]));
  if (gStreak && gStreak.value >= 2) {
    const [memberId, gameId] = gStreak.keys[0]!.split("::");
    const end = sessionById.get(gameBest.get(gStreak.keys[0]!)!.endSessionId)!;
    const holders = gStreak.keys.map((k) => k.split("::")[0]!);
    const games = new Set(gStreak.keys.map((k) => k.split("::")[1]));
    records.push({
      id: "longest_game_streak",
      title: "Longest streak in one game",
      value: `${gStreak.value} in a row`,
      holderIds: [...new Set(holders)],
      detail:
        games.size === 1
          ? `${end.gameNameSnapshot} · ${streakNote(gameRun.get(gStreak.keys[0]!) === gStreak.value, end.playedAt)}`
          : `${games.size} games share this record`,
      href: games.size === 1 && memberId && gameId ? `/games/${gameId}` : undefined,
    });
  }

  // ── Ratings: peak and biggest single-game gain ──
  const ratings = computeRatings(sessionsOldestFirst);
  const peak = topOf(
    [...ratings.byMember.values()]
      .filter((r) => counts(r.memberId))
      .map((r) => [r.memberId, Math.round(r.peak)] as [string, number]),
  );
  if (peak && peak.value > 1000) {
    records.push({
      id: "peak_rating",
      title: "Highest skill ever",
      value: String(peak.value),
      holderIds: peak.keys,
      detail: "Peak all-time skill score",
    });
  }
  let upset: { memberIds: string[]; delta: number; sessionId: string } | null = null;
  for (const [sessionId, deltas] of ratings.deltasBySession) {
    for (const [memberId, delta] of deltas) {
      if (!counts(memberId)) continue;
      const rounded = Math.round(delta);
      if (!upset || rounded > upset.delta) {
        upset = { memberIds: [memberId], delta: rounded, sessionId };
      } else if (rounded === upset.delta && upset.sessionId === sessionId) {
        upset.memberIds.push(memberId);
      }
    }
  }
  if (upset && upset.delta > 0) {
    const s = sessionById.get(upset.sessionId)!;
    records.push({
      id: "biggest_upset",
      title: "Biggest upset",
      value: `+${upset.delta} skill`,
      holderIds: upset.memberIds,
      detail: `${s.gameNameSnapshot} · ${fmtDate(s.playedAt)}`,
      href: `/history/${s.id}`,
    });
  }

  // ── Nights: most games, most wins by one player ──
  const nightGames = new Map<string, number>();
  const nightWins = new Map<string, number>();
  for (const s of sessionsOldestFirst) {
    const night = localDateKey(s.playedAt);
    nightGames.set(night, (nightGames.get(night) ?? 0) + 1);
    if (!isCompetitiveMode(s.outcomeMode)) continue;
    for (const p of s.players) {
      if (!p.isWinner || !counts(p.memberId)) continue;
      const key = `${p.memberId}::${night}`;
      nightWins.set(key, (nightWins.get(key) ?? 0) + 1);
    }
  }
  const bigNight = topOf([...nightGames.entries()]);
  if (bigNight && bigNight.value >= 2) {
    const latest = bigNight.keys[bigNight.keys.length - 1]!;
    records.push({
      id: "biggest_night",
      title: "Most games in one night",
      value: `${bigNight.value} games`,
      holderIds: [],
      detail:
        bigNight.keys.length === 1
          ? fmtDate(new Date(`${latest}T12:00:00`))
          : `${bigNight.keys.length} nights, most recently ${fmtDate(new Date(`${latest}T12:00:00`))}`,
      href: `/nights/${latest}`,
    });
  }
  const winNight = topOf([...nightWins.entries()]);
  if (winNight && winNight.value >= 2) {
    const night = winNight.keys[0]!.split("::")[1]!;
    records.push({
      id: "most_wins_night",
      title: "Most wins in one night",
      value: `${winNight.value} wins`,
      holderIds: [...new Set(winNight.keys.map((k) => k.split("::")[0]!))],
      detail: fmtDate(new Date(`${night}T12:00:00`)),
      href: `/nights/${night}`,
    });
  }

  // ── Scores: per-game records and biggest winning margin ──
  const scoreBest = new Map<string, ScoreRecord>();
  let margin: { value: number; sessionId: string; holderIds: string[] } | null = null;
  for (const s of sessionsOldestFirst) {
    if (s.outcomeMode !== "score" && s.outcomeMode !== "low_score") continue;
    const direction = s.outcomeMode === "low_score" ? "low" : "high";
    const better = (a: number, b: number) => (direction === "high" ? a > b : a < b);
    const scored = s.players.filter(
      (p): p is typeof p & { score: number } => p.score != null,
    );
    const key = `${s.gameId}::${direction}`;
    for (const p of scored) {
      if (!counts(p.memberId)) continue;
      const rec = scoreBest.get(key);
      if (!rec || better(p.score, rec.score)) {
        scoreBest.set(key, {
          gameId: s.gameId,
          gameName: s.gameNameSnapshot,
          direction,
          score: p.score,
          holderIds: [p.memberId],
          sessionId: s.id,
          playedAt: s.playedAt,
          timesScored: (rec?.timesScored ?? 0) + 1,
        });
      } else {
        rec.timesScored += 1;
        if (p.score === rec.score && !rec.holderIds.includes(p.memberId)) {
          rec.holderIds.push(p.memberId);
        }
      }
    }
    if (scored.length >= 2) {
      const sorted = [...scored].sort((a, b) =>
        direction === "high" ? b.score - a.score : a.score - b.score,
      );
      const gap = Math.abs(sorted[0]!.score - sorted[1]!.score);
      const winners = sorted
        .filter((p) => p.score === sorted[0]!.score)
        .map((p) => p.memberId);
      if (
        gap > 0 &&
        winners.every(counts) &&
        (!margin || gap > margin.value)
      ) {
        margin = { value: gap, sessionId: s.id, holderIds: winners };
      }
    }
  }
  if (margin) {
    const s = sessionById.get(margin.sessionId)!;
    records.push({
      id: "biggest_margin",
      title: "Biggest winning margin",
      value: `${fmtNumber(margin.value)} ${margin.value === 1 ? "point" : "points"}`,
      holderIds: margin.holderIds,
      detail: `${s.gameNameSnapshot} · ${fmtDate(s.playedAt)}`,
      href: `/history/${s.id}`,
    });
  }

  // ── Most different games won ──
  const gamesWon = new Map<string, Set<string>>();
  for (const s of competitive) {
    for (const p of s.players) {
      if (!p.isWinner || !counts(p.memberId)) continue;
      const set = gamesWon.get(p.memberId) ?? new Set();
      set.add(s.gameId);
      gamesWon.set(p.memberId, set);
    }
  }
  const variety = topOf([...gamesWon.entries()].map(([id, set]) => [id, set.size]));
  if (variety && variety.value >= 3) {
    records.push({
      id: "most_games_won",
      title: "Jack of all trades",
      value: `${variety.value} different games won`,
      holderIds: variety.keys,
      detail: "Most distinct games with at least one win",
    });
  }

  // ── Co-op streak and best partnership ──
  let coopRun = 0;
  let coopBest = 0;
  let coopEnd: RecordSessionInput | null = null;
  for (const s of sessionsOldestFirst) {
    if (s.outcomeMode !== "coop") continue;
    coopRun = s.players.some((p) => p.isWinner) ? coopRun + 1 : 0;
    if (coopRun > coopBest) {
      coopBest = coopRun;
      coopEnd = s;
    }
  }
  if (coopBest >= 2 && coopEnd) {
    records.push({
      id: "coop_streak",
      title: "Longest co-op win streak",
      value: `${coopBest} in a row`,
      holderIds: [],
      detail: `The whole group · ${streakNote(coopRun === coopBest, coopEnd.playedAt)}`,
      href: `/history/${coopEnd.id}`,
    });
  }
  const partners = computeTeamAndCoopStats(sessionsOldestFirst, {
    excludeMemberIds: exclude,
  }).partners.filter((p) => p.played >= 3);
  const bestPair = [...partners].sort(
    (a, b) =>
      b.wins / b.played - a.wins / a.played || b.wins - a.wins || b.played - a.played,
  )[0];
  if (bestPair && bestPair.wins > 0) {
    records.push({
      id: "best_partnership",
      title: "Best partnership",
      value: `${Math.round((bestPair.wins / bestPair.played) * 100)}% wins`,
      holderIds: bestPair.memberIds,
      detail: `${bestPair.wins} of ${bestPair.played} team games together`,
    });
  }

  return {
    records,
    scoreRecords: [...scoreBest.values()].sort(
      (a, b) => a.gameName.localeCompare(b.gameName) || a.direction.localeCompare(b.direction),
    ),
  };
}

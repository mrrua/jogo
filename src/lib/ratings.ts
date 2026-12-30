import { isCompetitiveMode } from "@/lib/outcome";

/**
 * Elo-style ratings, replayed from a group's full history (oldest first) every
 * time they're needed, so edits and deletes are always reflected.
 *
 * Every pair of sides in a game is treated as a head-to-head result: a better
 * finish counts as a win, an equal finish as a draw. In "winner only" games the
 * non-winners' order is unknown, so pairs of non-winners are skipped. Team
 * games use each team's average rating and every teammate gets the team's
 * change. Co-op games don't affect ratings.
 */

export const START_RATING = 1000;
export const PROVISIONAL_GAMES = 5;

/** One plain sentence for what Skill is, shown wherever a player's Skill is. */
export const SKILL_EXPLAINER =
  "Skill rises when you win, and more when you beat stronger players.";
/** Only for people it's true of, or where Skill is explained in general. */
export const SKILL_SETTLING = `It’s still settling until ${PROVISIONAL_GAMES} rated games.`;
const K = 32;

export type RatingSessionInput = {
  id: string;
  outcomeMode: string;
  players: {
    memberId: string;
    isWinner: boolean;
    placement: number | null;
    team: number | null;
  }[];
};

export type MemberRating = {
  memberId: string;
  rating: number;
  peak: number;
  games: number;
  lastDelta: number;
  provisional: boolean;
};

export type RatingsResult = {
  byMember: Map<string, MemberRating>;
  /** Rating change for each player in each rated game. */
  deltasBySession: Map<string, Map<string, number>>;
  /** Rating after each rated game, per member (oldest first). */
  historyByMember: Map<string, number[]>;
};

type Side = { memberIds: string[]; rank: number; unranked: boolean };

function sidesFor(session: RatingSessionInput): Side[] {
  const { players, outcomeMode } = session;
  if (outcomeMode === "team") {
    const byTeam = new Map<number, Side>();
    for (const p of players) {
      if (p.team == null) continue;
      const side = byTeam.get(p.team) ?? {
        memberIds: [],
        rank: p.isWinner ? 1 : 2,
        unranked: false,
      };
      side.memberIds.push(p.memberId);
      byTeam.set(p.team, side);
    }
    return [...byTeam.values()];
  }

  if (outcomeMode === "winner") {
    return players.map((p) => ({
      memberIds: [p.memberId],
      rank: p.isWinner ? 1 : 2,
      unranked: !p.isWinner,
    }));
  }

  // score / place: use placements (already direction-aware: high or low score
  // wins); anyone without one finishes last. isWinner isn't used here, so a
  // stored winner flag can't create a second 1st-place side.
  const placed = players
    .map((p) => p.placement)
    .filter((n): n is number => n != null);
  const last = (placed.length ? Math.max(...placed) : 1) + 1;
  return players.map((p) => ({
    memberIds: [p.memberId],
    rank: p.placement ?? last,
    unranked: false,
  }));
}

export function computeRatings(
  sessionsOldestFirst: RatingSessionInput[],
): RatingsResult {
  const byMember = new Map<string, MemberRating>();
  const deltasBySession = new Map<string, Map<string, number>>();
  const historyByMember = new Map<string, number[]>();

  const get = (memberId: string) => {
    let r = byMember.get(memberId);
    if (!r) {
      r = {
        memberId,
        rating: START_RATING,
        peak: START_RATING,
        games: 0,
        lastDelta: 0,
        provisional: true,
      };
      byMember.set(memberId, r);
    }
    return r;
  };

  for (const session of sessionsOldestFirst) {
    if (!isCompetitiveMode(session.outcomeMode)) continue;
    const sides = sidesFor(session).filter((s) => s.memberIds.length > 0);
    if (sides.length < 2) continue;

    const sideRating = sides.map(
      (s) =>
        s.memberIds.reduce((sum, id) => sum + get(id).rating, 0) /
        s.memberIds.length,
    );
    const sideDelta = sides.map(() => 0);
    const opponents = sides.length - 1;

    for (let i = 0; i < sides.length; i += 1) {
      for (let j = i + 1; j < sides.length; j += 1) {
        const a = sides[i]!;
        const b = sides[j]!;
        if (a.unranked && b.unranked) continue;
        const scoreA = a.rank < b.rank ? 1 : a.rank === b.rank ? 0.5 : 0;
        const expectedA =
          1 / (1 + 10 ** ((sideRating[j]! - sideRating[i]!) / 400));
        const change = (K * (scoreA - expectedA)) / opponents;
        sideDelta[i]! += change;
        sideDelta[j]! -= change;
      }
    }

    const deltas = new Map<string, number>();
    sides.forEach((side, i) => {
      for (const memberId of side.memberIds) {
        const r = get(memberId);
        const d = sideDelta[i]!;
        r.rating += d;
        r.games += 1;
        r.lastDelta = d;
        r.peak = Math.max(r.peak, r.rating);
        r.provisional = r.games < PROVISIONAL_GAMES;
        deltas.set(memberId, d);
        const history = historyByMember.get(memberId) ?? [];
        history.push(r.rating);
        historyByMember.set(memberId, history);
      }
    });
    deltasBySession.set(session.id, deltas);
  }

  return { byMember, deltasBySession, historyByMember };
}

export function formatRatingDelta(delta: number) {
  const rounded = Math.round(delta);
  if (rounded === 0) return "±0";
  return rounded > 0 ? `+${rounded}` : `${rounded}`;
}

// ─── Teams & co-op ─────────────────────────────────────────────

export type TeamSessionInput = RatingSessionInput & {
  gameId: string;
  gameNameSnapshot: string;
};

export type TeamLineupStat = {
  key: string;
  memberIds: string[];
  played: number;
  wins: number;
};

export type CoopGameStat = {
  gameId: string;
  gameName: string;
  played: number;
  wins: number;
};

export type TeamAndCoopStats = {
  teamGames: number;
  /** Exact lineups that played together as a team. */
  lineups: TeamLineupStat[];
  /** Every pair of teammates, across all lineups. */
  partners: TeamLineupStat[];
  coop: {
    played: number;
    wins: number;
    byGame: CoopGameStat[];
  };
};

function bump(
  map: Map<string, TeamLineupStat>,
  memberIds: string[],
  won: boolean,
) {
  const sorted = [...memberIds].sort();
  const key = sorted.join("+");
  const entry = map.get(key) ?? { key, memberIds: sorted, played: 0, wins: 0 };
  entry.played += 1;
  if (won) entry.wins += 1;
  map.set(key, entry);
}

const byWinsThenRate = (a: TeamLineupStat, b: TeamLineupStat) =>
  b.wins - a.wins ||
  b.wins / b.played - a.wins / a.played ||
  b.played - a.played;

export function computeTeamAndCoopStats(
  sessions: TeamSessionInput[],
  options?: { excludeMemberIds?: Set<string> },
): TeamAndCoopStats {
  const exclude = options?.excludeMemberIds ?? new Set<string>();
  const lineups = new Map<string, TeamLineupStat>();
  const partners = new Map<string, TeamLineupStat>();
  const coopByGame = new Map<string, CoopGameStat>();
  let teamGames = 0;
  let coopPlayed = 0;
  let coopWins = 0;

  for (const session of sessions) {
    if (session.outcomeMode === "team") {
      teamGames += 1;
      const teams = new Map<number, { ids: string[]; won: boolean }>();
      for (const p of session.players) {
        if (p.team == null) continue;
        const t = teams.get(p.team) ?? { ids: [], won: p.isWinner };
        t.ids.push(p.memberId);
        teams.set(p.team, t);
      }
      for (const { ids, won } of teams.values()) {
        if (ids.length < 2 || ids.some((id) => exclude.has(id))) continue;
        bump(lineups, ids, won);
        for (let i = 0; i < ids.length; i += 1) {
          for (let j = i + 1; j < ids.length; j += 1) {
            bump(partners, [ids[i]!, ids[j]!], won);
          }
        }
      }
    } else if (session.outcomeMode === "coop") {
      const won = session.players.some((p) => p.isWinner);
      coopPlayed += 1;
      if (won) coopWins += 1;
      const g = coopByGame.get(session.gameId) ?? {
        gameId: session.gameId,
        gameName: session.gameNameSnapshot,
        played: 0,
        wins: 0,
      };
      g.played += 1;
      if (won) g.wins += 1;
      coopByGame.set(session.gameId, g);
    }
  }

  return {
    teamGames,
    lineups: [...lineups.values()].sort(byWinsThenRate),
    partners: [...partners.values()].sort(byWinsThenRate),
    coop: {
      played: coopPlayed,
      wins: coopWins,
      byGame: [...coopByGame.values()].sort(
        (a, b) => b.played - a.played || a.gameName.localeCompare(b.gameName),
      ),
    },
  };
}

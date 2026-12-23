import { buildYearCalendarDays, localDateKey } from "@/lib/calendar";
import { achievementById, newestFirst } from "@/lib/achievements";
import { prisma } from "@/lib/db";
import { computeRecordBook } from "@/lib/records";
import { describeResult, isCompetitiveMode } from "@/lib/outcome";
import {
  computeRatings,
  computeTeamAndCoopStats,
  type MemberRating,
  type TeamAndCoopStats,
} from "@/lib/ratings";

const MIN_GAMES_FOR_WIN_PCT = 3;
/** A streak needs at least two wins in a row; one win isn't a streak. */
export const MIN_STREAK = 2;
/** Nights shown on Home. */
const RECENT_NIGHTS = 3;

export type MemberStats = {
  memberId: string;
  displayName: string;
  avatarColor: string;
  played: number;
  wins: number;
  winPct: number;
  currentStreak: number;
};

export type GameChampion = {
  gameId: string;
  gameName: string;
  timesPlayed: number;
  /** Skill of the champion(s), rounded, as shown on the game page. */
  championSkill: number;
  champions: {
    memberId: string;
    name: string;
    color: string;
  }[];
};

export type GameStreak = {
  memberId: string;
  displayName: string;
  avatarColor: string;
  gameId: string;
  gameName: string;
  streak: number;
};

export type GroupDashboardStats = {
  totalGames: number;
  mostPlayed: { gameId: string; name: string; count: number }[];
  gameChampions: GameChampion[];
  memberStats: MemberStats[];
  hotStreak: MemberStats | null;
  leaderboards: {
    mostWins: MemberStats[];
    highestWinPct: MemberStats[];
    mostPlayedMembers: MemberStats[];
    currentGameStreaks: GameStreak[];
  };
  /** The latest nights, newest first, each with its games. */
  recentNights: {
    dateKey: string;
    games: {
      id: string;
      gameName: string;
      outcomeMode: string;
      coopWon: boolean;
      winners: { id: string; name: string; color: string }[];
      winningTeam: number | null;
    }[];
  }[];
  ratings: (MemberRating & { displayName: string; avatarColor: string })[];
  teamCoop: TeamAndCoopStats;
};

export type RatedMember = GroupDashboardStats["ratings"][number];

function computeCurrentStreak(
  orderedResults: { isWinner: boolean }[],
): number {
  let streak = 0;
  for (const result of orderedResults) {
    if (result.isWinner) streak += 1;
    else break;
  }
  return streak;
}

export async function getGroupDashboardStats(
  groupId: string,
  options?: { includeGuests?: boolean },
): Promise<GroupDashboardStats> {
  const includeGuests = options?.includeGuests ?? false;
  const [sessions, allMembers] = await Promise.all([
    prisma.gameSession.findMany({
      where: { groupId },
      include: { players: true },
      orderBy: [{ playedAt: "desc" }, { createdAt: "desc" }],
    }),
    prisma.member.findMany({
      where: { groupId },
      orderBy: { displayName: "asc" },
    }),
  ]);
  const members = includeGuests
    ? allMembers
    : allMembers.filter((m) => !m.isGuest);

  const gameCounts = new Map<string, { name: string; count: number }>();
  const byMember = new Map<
    string,
    {
      played: number;
      wins: number;
      resultsNewestFirst: { isWinner: boolean }[];
    }
  >();
  const resultsByMemberGame = new Map<
    string,
    { isWinner: boolean; gameId: string; gameName: string }[]
  >();
  const memberColor = new Map(
    members.map((m) => [m.id, m.avatarColor] as const),
  );
  const memberName = new Map(
    members.map((m) => [m.id, m.displayName] as const),
  );

  for (const member of members) {
    byMember.set(member.id, {
      played: 0,
      wins: 0,
      resultsNewestFirst: [],
    });
  }

  for (const session of sessions) {
    const existing = gameCounts.get(session.gameId) ?? {
      name: session.gameNameSnapshot,
      count: 0,
    };
    existing.count += 1;
    gameCounts.set(session.gameId, existing);

    // Co-op games count as played titles but not toward wins or streaks.
    if (!isCompetitiveMode(session.outcomeMode)) continue;

    for (const player of session.players) {
      const stats = byMember.get(player.memberId);
      if (!stats) continue;
      stats.played += 1;
      if (player.isWinner) {
        stats.wins += 1;
      }
      stats.resultsNewestFirst.push({ isWinner: player.isWinner });

      const key = `${player.memberId}::${session.gameId}`;
      const gameResults = resultsByMemberGame.get(key) ?? [];
      gameResults.push({
        isWinner: player.isWinner,
        gameId: session.gameId,
        gameName: session.gameNameSnapshot,
      });
      resultsByMemberGame.set(key, gameResults);
    }
  }

  const memberStats: MemberStats[] = members.map((member) => {
    const raw = byMember.get(member.id)!;
    return {
      memberId: member.id,
      displayName: member.displayName,
      avatarColor: member.avatarColor,
      played: raw.played,
      wins: raw.wins,
      winPct: raw.played === 0 ? 0 : raw.wins / raw.played,
      currentStreak: computeCurrentStreak(raw.resultsNewestFirst),
    };
  });

  const mostPlayed = [...gameCounts.entries()]
    .map(([gameId, value]) => ({
      gameId,
      name: value.name,
      count: value.count,
    }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, 8);

  // Same rule as the game page: Skill within that title, not wins.
  const oldestFirstByGame = new Map<string, typeof sessions>();
  for (const session of [...sessions].reverse()) {
    const list = oldestFirstByGame.get(session.gameId) ?? [];
    list.push(session);
    oldestFirstByGame.set(session.gameId, list);
  }

  const gameChampions: GameChampion[] = mostPlayed
    .map((game) => {
      const titleSessions = oldestFirstByGame.get(game.gameId) ?? [];
      const titleRatings = [...computeRatings(titleSessions).byMember.values()]
        .filter((r) => memberName.has(r.memberId))
        .map((r) => ({ ...r, name: memberName.get(r.memberId)! }));
      const champions = pickGameChampions(titleRatings);
      if (champions.length === 0) return null;
      return {
        gameId: game.gameId,
        gameName: game.name,
        timesPlayed: game.count,
        championSkill: Math.round(champions[0]!.rating),
        champions: champions.map((c) => ({
          memberId: c.memberId,
          name: c.name,
          color: memberColor.get(c.memberId) ?? "#39ff14",
        })),
      };
    })
    .filter((g): g is GameChampion => g != null);

  const mostWins = [...memberStats]
    .filter((m) => m.played > 0)
    .sort((a, b) => b.wins - a.wins || b.winPct - a.winPct)
    .slice(0, 5);

  const highestWinPct = [...memberStats]
    .filter((m) => m.played >= MIN_GAMES_FOR_WIN_PCT)
    .sort((a, b) => b.winPct - a.winPct || b.wins - a.wins)
    .slice(0, 5);

  const mostPlayedMembers = [...memberStats]
    .filter((m) => m.played > 0)
    .sort((a, b) => b.played - a.played || b.wins - a.wins)
    .slice(0, 5);

  const currentGameStreaks: GameStreak[] = [...resultsByMemberGame.entries()]
    .map(([key, results]) => {
      const [memberId, gameId] = key.split("::");
      const streak = computeCurrentStreak(results);
      if (streak < MIN_STREAK || !memberId || !gameId) return null;
      return {
        memberId,
        displayName: memberName.get(memberId) ?? "Player",
        avatarColor: memberColor.get(memberId) ?? "#39ff14",
        gameId,
        gameName: results[0]?.gameName ?? "Game",
        streak,
      };
    })
    .filter((row): row is GameStreak => row != null)
    .sort(
      (a, b) =>
        b.streak - a.streak ||
        a.displayName.localeCompare(b.displayName) ||
        a.gameName.localeCompare(b.gameName),
    )
    .slice(0, 5);

  const hotStreak =
    [...memberStats]
      .filter((m) => m.currentStreak >= MIN_STREAK)
      .sort((a, b) => b.currentStreak - a.currentStreak)[0] ?? null;

  // Nights show everyone who won, guests too, whatever the stats leave out.
  const anyColor = new Map(allMembers.map((m) => [m.id, m.avatarColor] as const));
  const recentNights: GroupDashboardStats["recentNights"] = [];
  for (const session of sessions) {
    const dateKey = localDateKey(session.playedAt);
    let night = recentNights.at(-1);
    if (night?.dateKey !== dateKey) {
      if (recentNights.length === RECENT_NIGHTS) break;
      night = { dateKey, games: [] };
      recentNights.push(night);
    }
    night!.games.push({
      id: session.id,
      gameName: session.gameNameSnapshot,
      outcomeMode: session.outcomeMode,
      coopWon: session.players.some((p) => p.isWinner),
      winners: session.players
        .filter((p) => p.isWinner)
        .map((p) => ({
          id: p.memberId,
          name: p.memberNameSnapshot,
          color: anyColor.get(p.memberId) ?? "#39ff14",
        })),
      winningTeam:
        session.outcomeMode === "team"
          ? (session.players.find((p) => p.isWinner)?.team ?? null)
          : null,
    });
  }

  const oldestFirst = [...sessions].reverse();
  const { byMember: ratingMap } = computeRatings(oldestFirst);
  const ratings = members
    .map((m) => {
      const r = ratingMap.get(m.id);
      if (!r) return null;
      return { ...r, displayName: m.displayName, avatarColor: m.avatarColor };
    })
    .filter((r): r is NonNullable<typeof r> => r != null)
    .sort((a, b) => b.rating - a.rating);

  const guestIds = new Set(
    allMembers.filter((m) => m.isGuest).map((m) => m.id),
  );
  const teamCoop = computeTeamAndCoopStats(sessions, {
    excludeMemberIds: includeGuests ? undefined : guestIds,
  });

  return {
    totalGames: sessions.length,
    mostPlayed,
    gameChampions,
    memberStats,
    hotStreak,
    leaderboards: {
      mostWins,
      highestWinPct,
      mostPlayedMembers,
      currentGameStreaks,
    },
    recentNights,
    ratings,
    teamCoop,
  };
}

/** All-time ratings for a group (replayed from history). */
export async function getGroupRatings(groupId: string) {
  const sessions = await prisma.gameSession.findMany({
    where: { groupId, outcomeMode: { not: "coop" } },
    select: {
      id: true,
      outcomeMode: true,
      players: {
        select: { memberId: true, isWinner: true, placement: true, team: true },
      },
    },
    orderBy: [{ playedAt: "asc" }, { createdAt: "asc" }],
  });
  return computeRatings(sessions);
}

export async function getPlayerStats(memberId: string) {
  const member = await prisma.member.findUnique({
    where: { id: memberId },
  });
  if (!member) return null;

  const [allParticipations, ratings] = await Promise.all([
    prisma.gameSessionPlayer.findMany({
      where: { memberId },
      include: {
        session: {
          select: {
            id: true,
            gameId: true,
            gameNameSnapshot: true,
            playedAt: true,
            outcomeMode: true,
          },
        },
      },
      orderBy: { session: { playedAt: "desc" } },
    }),
    getGroupRatings(member.groupId),
  ]);
  const participations = allParticipations.filter((p) =>
    isCompetitiveMode(p.session.outcomeMode),
  );
  const coopGames = allParticipations.filter(
    (p) => p.session.outcomeMode === "coop",
  );

  const played = participations.length;
  const wins = participations.filter((p) => p.isWinner).length;
  const currentStreak = computeCurrentStreak(
    participations.map((p) => ({ isWinner: p.isWinner })),
  );

  const byGame = new Map<
    string,
    { gameId: string; name: string; played: number; wins: number }
  >();
  for (const p of participations) {
    const key = p.session.gameId;
    const entry = byGame.get(key) ?? {
      gameId: key,
      name: p.session.gameNameSnapshot,
      played: 0,
      wins: 0,
    };
    entry.played += 1;
    if (p.isWinner) entry.wins += 1;
    byGame.set(key, entry);
  }

  const games = [...byGame.values()].sort(
    (a, b) => b.played - a.played || b.wins - a.wins,
  );
  const bestGames = [...games]
    .filter((g) => g.played >= 2)
    .sort((a, b) => b.wins / b.played - a.wins / a.played || b.wins - a.wins)
    .slice(0, 5);
  return {
    member,
    /** Last 10 competitive results, newest first (for form dots). */
    form: participations.slice(0, 10).map((p) => ({
      sessionId: p.session.id,
      gameName: p.session.gameNameSnapshot,
      isWinner: p.isWinner,
    })),
    played,
    wins,
    winPct: played === 0 ? 0 : wins / played,
    currentStreak,
    /** Every competitive title they have played, most played first. */
    games,
    bestGames,
    rating: ratings.byMember.get(memberId) ?? null,
    ratingHistory: ratings.historyByMember.get(memberId) ?? [],
    coop: {
      played: coopGames.length,
      wins: coopGames.filter((p) => p.isWinner).length,
    },
    recent: allParticipations.slice(0, 10).map((p) => ({
      sessionId: p.session.id,
      playedAt: p.session.playedAt,
      gameName: p.session.gameNameSnapshot,
      outcomeMode: p.session.outcomeMode,
      isWinner: p.isWinner,
      score: p.score,
      ratingDelta:
        ratings.deltasBySession.get(p.session.id)?.get(memberId) ?? null,
    })),
  };
}

/** Rated games in one title needed before a player can be its champion. */
export const GAME_CHAMPION_MIN_GAMES = 3;

/**
 * The one rule for a game's champion: highest Skill in that title, with at
 * least GAME_CHAMPION_MIN_GAMES games. Ties at the same rounded Skill share it.
 */
export function pickGameChampions<T extends { games: number; rating: number }>(
  ratings: T[],
): T[] {
  const eligible = ratings
    .filter((r) => r.games >= GAME_CHAMPION_MIN_GAMES)
    .sort((a, b) => b.rating - a.rating);
  if (!eligible[0]) return [];
  const top = Math.round(eligible[0].rating);
  return eligible.filter((r) => Math.round(r.rating) === top);
}

export async function getGameStats(groupId: string, gameId: string) {
  const sessions = await prisma.gameSession.findMany({
    where: { groupId, gameId },
    include: { players: true },
    orderBy: [{ playedAt: "desc" }, { createdAt: "desc" }],
  });

  const winCounts = new Map<
    string,
    { name: string; wins: number; played: number; scores: number[] }
  >();

  const isCoopOnly =
    sessions.length > 0 && sessions.every((s) => s.outcomeMode === "coop");

  for (const session of sessions) {
    const competitive = isCompetitiveMode(session.outcomeMode);
    for (const player of session.players) {
      const entry = winCounts.get(player.memberId) ?? {
        name: player.memberNameSnapshot,
        wins: 0,
        played: 0,
        scores: [],
      };
      entry.played += 1;
      if (player.isWinner && competitive) entry.wins += 1;
      if (player.score != null) entry.scores.push(player.score);
      winCounts.set(player.memberId, entry);
    }
  }

  const breakdown = [...winCounts.entries()]
    .map(([memberId, value]) => ({
      memberId,
      name: value.name,
      wins: value.wins,
      played: value.played,
      avgScore:
        value.scores.length === 0
          ? null
          : value.scores.reduce((a, b) => a + b, 0) / value.scores.length,
    }))
    .sort((a, b) => b.wins - a.wins || b.played - a.played);

  const topWins = breakdown[0]?.wins ?? 0;
  const topWinners =
    topWins === 0
      ? []
      : breakdown.filter((row) => row.wins === topWins);

  const coopSessions = sessions.filter((s) => s.outcomeMode === "coop");

  // Ratings from this game's results only.
  const gameRatingResult = computeRatings([...sessions].reverse());
  const gameRatings = [...gameRatingResult.byMember.values()]
    .map((r) => ({
      ...r,
      name: winCounts.get(r.memberId)?.name ?? "Player",
    }))
    .sort((a, b) => b.rating - a.rating);
  const ratedChampions = pickGameChampions(gameRatings);

  return {
    timesPlayed: sessions.length,
    isCoopOnly,
    gameRatings,
    ratedChampions,
    coop: {
      played: coopSessions.length,
      wins: coopSessions.filter((s) => s.players.some((p) => p.isWinner))
        .length,
    },
    mostFrequentWinner: breakdown[0] ?? null,
    topWinners,
    breakdown,
    recent: sessions.slice(0, 10),
  };
}

export type GameSummary = {
  timesPlayed: number;
  lastPlayedAt: Date | null;
  /** Everyone in the group who has played it, most plays first. */
  players: { memberId: string; name: string; plays: number }[];
  topWinners: { memberId: string; name: string; wins: number }[];
};

/**
 * Play counts and top winners for every game a group has played, in two
 * queries (instead of one stats query per game).
 */
export async function getGroupGameSummaries(
  groupId: string,
): Promise<Map<string, GameSummary>> {
  const [counts, winners, seats] = await Promise.all([
    prisma.gameSession.groupBy({
      by: ["gameId"],
      where: { groupId },
      _count: { _all: true },
      _max: { playedAt: true },
    }),
    prisma.gameSessionPlayer.findMany({
      where: {
        isWinner: true,
        session: { groupId, outcomeMode: { not: "coop" } },
      },
      select: {
        memberId: true,
        memberNameSnapshot: true,
        session: { select: { gameId: true } },
      },
    }),
    prisma.gameSessionPlayer.findMany({
      where: { session: { groupId } },
      select: {
        memberId: true,
        member: { select: { displayName: true } },
        session: { select: { gameId: true } },
      },
    }),
  ]);

  const playersByGame = new Map<string, Map<string, { name: string; plays: number }>>();
  for (const seat of seats) {
    const gameMap = playersByGame.get(seat.session.gameId) ?? new Map();
    const entry = gameMap.get(seat.memberId) ?? { name: seat.member.displayName, plays: 0 };
    entry.plays += 1;
    gameMap.set(seat.memberId, entry);
    playersByGame.set(seat.session.gameId, gameMap);
  }

  const winsByGame = new Map<
    string,
    Map<string, { name: string; wins: number }>
  >();
  for (const w of winners) {
    const gameMap = winsByGame.get(w.session.gameId) ?? new Map();
    const entry = gameMap.get(w.memberId) ?? {
      name: w.memberNameSnapshot,
      wins: 0,
    };
    entry.wins += 1;
    gameMap.set(w.memberId, entry);
    winsByGame.set(w.session.gameId, gameMap);
  }

  const result = new Map<string, GameSummary>();
  for (const row of counts) {
    const ranked = [...(winsByGame.get(row.gameId)?.entries() ?? [])]
      .map(([memberId, v]) => ({ memberId, name: v.name, wins: v.wins }))
      .sort((a, b) => b.wins - a.wins || a.name.localeCompare(b.name));
    const top = ranked[0]?.wins ?? 0;
    result.set(row.gameId, {
      timesPlayed: row._count._all,
      lastPlayedAt: row._max.playedAt ?? null,
      players: [...(playersByGame.get(row.gameId)?.entries() ?? [])]
        .map(([memberId, v]) => ({ memberId, name: v.name, plays: v.plays }))
        .sort((a, b) => b.plays - a.plays || a.name.localeCompare(b.name)),
      topWinners: top === 0 ? [] : ranked.filter((r) => r.wins === top),
    });
  }
  return result;
}

/** Distinct games for quick-select: up to 5 recent + 5 most played, alpha. */
export async function getQuickPickGames(groupId: string) {
  const sessions = await prisma.gameSession.findMany({
    where: { groupId },
    orderBy: { playedAt: "desc" },
    select: {
      gameId: true,
      gameNameSnapshot: true,
      game: { select: { id: true, name: true, category: true } },
    },
  });

  const counts = new Map<
    string,
    { id: string; name: string; category: string; count: number }
  >();
  const recentIds: string[] = [];

  for (const session of sessions) {
    const id = session.gameId;
    const name = session.game?.name ?? session.gameNameSnapshot;
    const category = session.game?.category ?? "Other";
    const entry = counts.get(id) ?? { id, name, category, count: 0 };
    entry.count += 1;
    counts.set(id, entry);
    if (!recentIds.includes(id) && recentIds.length < 5) {
      recentIds.push(id);
    }
  }

  const mostPlayedIds = [...counts.values()]
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, 5)
    .map((g) => g.id);

  const quickIds = [...new Set([...recentIds, ...mostPlayedIds])];
  // Recent first, then most played: tonight's game is usually near the top.
  return quickIds
    .map((id) => counts.get(id)!)
    .map(({ id, name, category }) => ({ id, name, category }));
}

export type ReportNight = {
  dateKey: string;
  label: string;
  sessions: {
    id: string;
    gameName: string;
    outcomeMode: string;
    coopWon: boolean;
    winnerName: string | null;
    playedAt: Date;
  }[];
};

export type ReportStats = {
  totalGames: number;
  memberBreakdown: {
    memberId: string;
    displayName: string;
    avatarColor: string;
    played: number;
    wins: number;
    winPct: number;
  }[];
  gameBreakdown: {
    gameId: string;
    name: string;
    count: number;
  }[];
  nights: ReportNight[];
  topRivalry: {
    aName: string;
    bName: string;
    aWins: number;
    bWins: number;
    meetings: number;
  } | null;
  teamCoop: TeamAndCoopStats;
};

export type HeadToHeadRow = {
  memberId: string;
  displayName: string;
  avatarColor: string;
  meetings: number;
  theirWins: number;
  yourWins: number;
};

export async function getHeadToHead(
  groupId: string,
  viewerMemberId: string,
  options?: {
    includeGuests?: boolean;
    againstMemberId?: string;
    from?: Date | null;
    to?: Date | null;
  },
): Promise<HeadToHeadRow[]> {
  const includeGuests = options?.includeGuests ?? false;
  const from = options?.from ?? null;
  const to = options?.to ?? null;
  const [sessions, members] = await Promise.all([
    prisma.gameSession.findMany({
      where: {
        groupId,
        ...(from || to
          ? {
              playedAt: {
                ...(from ? { gte: from } : {}),
                ...(to ? { lte: to } : {}),
              },
            }
          : {}),
      },
      include: { players: true },
    }),
    prisma.member.findMany({ where: { groupId } }),
  ]);

  const memberMap = new Map(members.map((m) => [m.id, m]));
  const rows = new Map<
    string,
    { meetings: number; theirWins: number; yourWins: number }
  >();

  for (const session of sessions) {
    if (!isCompetitiveMode(session.outcomeMode)) continue;
    const you = session.players.find((p) => p.memberId === viewerMemberId);
    if (!you) continue;
    for (const other of session.players) {
      if (other.memberId === viewerMemberId) continue;
      // Teammates aren't opponents.
      if (you.team != null && other.team === you.team) continue;
      if (
        options?.againstMemberId &&
        other.memberId !== options.againstMemberId
      ) {
        continue;
      }
      const meta = memberMap.get(other.memberId);
      if (!meta) continue;
      if (!includeGuests && meta.isGuest) continue;
      const entry = rows.get(other.memberId) ?? {
        meetings: 0,
        theirWins: 0,
        yourWins: 0,
      };
      entry.meetings += 1;
      if (you.isWinner) entry.yourWins += 1;
      if (other.isWinner) entry.theirWins += 1;
      rows.set(other.memberId, entry);
    }
  }

  return [...rows.entries()]
    .map(([memberId, stats]) => {
      const m = memberMap.get(memberId)!;
      return {
        memberId,
        displayName: m.displayName,
        avatarColor: m.avatarColor,
        ...stats,
      };
    })
    .filter((r) => r.meetings > 0)
    .sort(
      (a, b) =>
        b.meetings - a.meetings ||
        a.displayName.localeCompare(b.displayName),
    );
}

export async function getReportStats(
  groupId: string,
  options?: {
    includeGuests?: boolean;
    from?: Date | null;
    to?: Date | null;
  },
): Promise<ReportStats> {
  const includeGuests = options?.includeGuests ?? false;
  const from = options?.from ?? null;
  const to = options?.to ?? null;

  const dateFilter =
    from || to
      ? {
          playedAt: {
            ...(from ? { gte: from } : {}),
            ...(to ? { lte: to } : {}),
          },
        }
      : {};

  const [members, sessions] = await Promise.all([
    prisma.member.findMany({ where: { groupId } }),
    prisma.gameSession.findMany({
      where: { groupId, ...dateFilter },
      include: { players: true },
      orderBy: { playedAt: "desc" },
    }),
  ]);
  const memberMeta = new Map(members.map((m) => [m.id, m]));
  const guestSet = new Set(
    members.filter((m) => m.isGuest).map((m) => m.id),
  );

  const gameCounts = new Map<string, { gameId: string; name: string; count: number }>();
  const nightsMap = new Map<string, ReportNight>();
  const memberAgg = new Map<string, { played: number; wins: number }>();
  const pairwise = new Map<
    string,
    {
      aId: string;
      bId: string;
      aName: string;
      bName: string;
      aWins: number;
      bWins: number;
      meetings: number;
    }
  >();

  for (const session of sessions) {
    const entry = gameCounts.get(session.gameId) ?? {
      gameId: session.gameId,
      name: session.gameNameSnapshot,
      count: 0,
    };
    entry.count += 1;
    gameCounts.set(session.gameId, entry);

    const dateKey = localDateKey(session.playedAt);

    const night = nightsMap.get(dateKey) ?? {
      dateKey,
      label: dateKey,
      sessions: [],
    };
    night.sessions.push({
      id: session.id,
      gameName: session.gameNameSnapshot,
      outcomeMode: session.outcomeMode,
      coopWon: session.players.some((p) => p.isWinner),
      winnerName: describeResult(session.outcomeMode, session.players),
      playedAt: session.playedAt,
    });
    nightsMap.set(dateKey, night);

    if (!isCompetitiveMode(session.outcomeMode)) continue;

    for (const player of session.players) {
      if (!includeGuests && guestSet.has(player.memberId)) continue;
      const agg = memberAgg.get(player.memberId) ?? {
        played: 0,
        wins: 0,
      };
      agg.played += 1;
      if (player.isWinner) agg.wins += 1;
      memberAgg.set(player.memberId, agg);
    }

    for (let i = 0; i < session.players.length; i += 1) {
      for (let j = i + 1; j < session.players.length; j += 1) {
        const left = session.players[i]!;
        const right = session.players[j]!;
        if (
          !includeGuests &&
          (guestSet.has(left.memberId) ||
            guestSet.has(right.memberId))
        ) {
          continue;
        }
        // Teammates aren't rivals in that game.
        if (left.team != null && left.team === right.team) continue;
        // Only count decisive H2H (exactly one of the pair won)
        const leftWon = left.isWinner;
        const rightWon = right.isWinner;
        if (leftWon === rightWon) continue;

        const ordered =
          left.memberId < right.memberId
            ? [left, right]
            : [right, left];
        const a = ordered[0]!;
        const b = ordered[1]!;
        const key = `${a.memberId}::${b.memberId}`;
        const pair = pairwise.get(key) ?? {
          aId: a.memberId,
          bId: b.memberId,
          aName: a.memberNameSnapshot,
          bName: b.memberNameSnapshot,
          aWins: 0,
          bWins: 0,
          meetings: 0,
        };
        pair.aName = a.memberNameSnapshot;
        pair.bName = b.memberNameSnapshot;
        pair.meetings += 1;
        if (a.isWinner) pair.aWins += 1;
        if (b.isWinner) pair.bWins += 1;
        pairwise.set(key, pair);
      }
    }
  }

  const topRivalryEntry = [...pairwise.values()]
    .filter((p) => p.meetings >= 2)
    .sort(
      (a, b) =>
        b.meetings - a.meetings ||
        Math.abs(b.aWins - b.bWins) - Math.abs(a.aWins - a.bWins),
    )[0];

  const memberBreakdown = [...memberAgg.entries()]
    .map(([memberId, agg]) => {
      const m = memberMeta.get(memberId);
      if (!m) return null;
      return {
        memberId,
        displayName: m.displayName,
        avatarColor: m.avatarColor,
        played: agg.played,
        wins: agg.wins,
        winPct: agg.played === 0 ? 0 : agg.wins / agg.played,
      };
    })
    .filter((m): m is NonNullable<typeof m> => m != null)
    .sort(
      (a, b) =>
        b.wins - a.wins || a.displayName.localeCompare(b.displayName),
    );

  return {
    totalGames: sessions.length,
    memberBreakdown,
    gameBreakdown: [...gameCounts.values()].sort((a, b) =>
      a.name.localeCompare(b.name),
    ),
    nights: [...nightsMap.values()].slice(0, 24),
    topRivalry: topRivalryEntry
      ? {
          aName: topRivalryEntry.aName,
          bName: topRivalryEntry.bName,
          aWins: topRivalryEntry.aWins,
          bWins: topRivalryEntry.bWins,
          meetings: topRivalryEntry.meetings,
        }
      : null,
    teamCoop: computeTeamAndCoopStats(sessions, {
      excludeMemberIds: includeGuests ? undefined : guestSet,
    }),
  };
}

export async function getGroupCalendarYears(groupId: string) {
  const sessions = await prisma.gameSession.findMany({
    where: { groupId },
    select: { playedAt: true },
    orderBy: { playedAt: "asc" },
  });
  const years = new Set<number>();
  const nowYear = new Date().getFullYear();
  years.add(nowYear);
  for (const s of sessions) {
    years.add(s.playedAt.getFullYear());
  }
  return [...years].sort((a, b) => b - a);
}

export async function getGroupYearCalendar(groupId: string, year: number) {
  const start = new Date(year, 0, 1, 0, 0, 0, 0);
  const end = new Date(year, 11, 31, 23, 59, 59, 999);
  const sessions = await prisma.gameSession.findMany({
    where: {
      groupId,
      playedAt: { gte: start, lte: end },
    },
    select: { playedAt: true },
  });
  const counts = new Map<string, number>();
  for (const s of sessions) {
    const key = localDateKey(s.playedAt);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const days = buildYearCalendarDays(year, counts);
  const maxCount = Math.max(0, ...counts.values());
  return { year, days, maxCount, nightsPlayed: counts.size };
}

export async function getNightDetail(groupId: string, dateKey: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return null;
  const [y, m, d] = dateKey.split("-").map(Number);
  // Wide UTC window, then filter by local date key
  const start = new Date(Date.UTC(y!, m! - 1, d! - 1, 0, 0, 0));
  const end = new Date(Date.UTC(y!, m! - 1, d! + 1, 23, 59, 59));

  const sessions = await prisma.gameSession.findMany({
    where: {
      groupId,
      playedAt: { gte: start, lte: end },
    },
    include: {
      players: {
        include: {
          member: {
            select: { displayName: true, avatarColor: true, isGuest: true },
          },
        },
        orderBy: [{ placement: "asc" }, { isWinner: "desc" }, { score: "desc" }],
      },
    },
    orderBy: { playedAt: "asc" },
  });

  const filtered = sessions.filter((s) => localDateKey(s.playedAt) === dateKey);

  return {
    dateKey,
    sessions: filtered,
  };
}

export type PersonalStats = {
  played: number;
  wins: number;
  winPct: number;
  groups: {
    groupId: string;
    groupName: string;
    memberId: string;
    played: number;
    wins: number;
    winPct: number;
  }[];
  achievements: {
    id: string;
    ruleId: string;
    title: string;
    description: string;
    unlockedAt: Date;
    groupName: string;
  }[];
  recent: {
    sessionId: string;
    gameName: string;
    playedAt: Date;
    isWinner: boolean;
    outcomeMode: string;
    groupName: string;
  }[];
};

export async function getPersonalStats(
  userId: string,
  options?: { groupId?: string | null },
): Promise<PersonalStats> {
  const memberships = await prisma.member.findMany({
    where: {
      userId,
      retiredAt: null,
      ...(options?.groupId ? { groupId: options.groupId } : {}),
    },
    include: { group: { select: { id: true, name: true } } },
  });

  if (memberships.length === 0) {
    return {
      played: 0,
      wins: 0,
      winPct: 0,
      groups: [],
      achievements: [],
      recent: [],
    };
  }

  const memberIds = memberships.map((m) => m.id);
  const groupNameByMember = new Map(
    memberships.map((m) => [m.id, m.group.name] as const),
  );
  const groupNameById = new Map(
    memberships.map((m) => [m.groupId, m.group.name] as const),
  );

  const [participations, unlocks] = await Promise.all([
    prisma.gameSessionPlayer.findMany({
      where: { memberId: { in: memberIds } },
      include: {
        session: {
          select: {
            id: true,
            gameNameSnapshot: true,
            playedAt: true,
            groupId: true,
            outcomeMode: true,
          },
        },
      },
      orderBy: { session: { playedAt: "desc" } },
    }),
    prisma.achievementUnlock.findMany({
      where: { memberId: { in: memberIds } },
      include: { session: { select: { playedAt: true } } },
    }),
  ]);

  const byGroup = new Map<string, { played: number; wins: number; memberId: string }>();
  for (const m of memberships) {
    byGroup.set(m.groupId, { played: 0, wins: 0, memberId: m.id });
  }

  let played = 0;
  let wins = 0;
  for (const p of participations) {
    if (!isCompetitiveMode(p.session.outcomeMode)) continue;
    played += 1;
    if (p.isWinner) wins += 1;
    const g = byGroup.get(p.session.groupId);
    if (g) {
      g.played += 1;
      if (p.isWinner) g.wins += 1;
    }
  }

  // When filtering to one group, aggregates already scoped via memberships
  const groups = memberships.map((m) => {
    const g = byGroup.get(m.groupId)!;
    return {
      groupId: m.groupId,
      groupName: m.group.name,
      memberId: m.id,
      played: g.played,
      wins: g.wins,
      winPct: g.played === 0 ? 0 : g.wins / g.played,
    };
  }).sort((a, b) => b.played - a.played || a.groupName.localeCompare(b.groupName));

  return {
    played,
    wins,
    winPct: played === 0 ? 0 : wins / played,
    groups,
    achievements: newestFirst(unlocks).map((u) => {
      const rule = achievementById(u.ruleId);
      return {
        id: u.id,
        ruleId: u.ruleId,
        title: rule?.title ?? u.ruleId,
        description: rule?.description ?? "",
        unlockedAt: u.unlockedAt,
        groupName: groupNameByMember.get(u.memberId) ?? "Group",
      };
    }),
    recent: participations.slice(0, 12).map((p) => ({
      sessionId: p.session.id,
      gameName: p.session.gameNameSnapshot,
      playedAt: p.session.playedAt,
      isWinner: p.isWinner,
      outcomeMode: p.session.outcomeMode,
      groupName:
        groupNameById.get(p.session.groupId) ??
        groupNameByMember.get(p.memberId) ??
        "Group",
    })),
  };
}

export { MIN_GAMES_FOR_WIN_PCT };

/** All-time record book for a group. */
export async function getGroupRecordBook(
  groupId: string,
  options?: { includeGuests?: boolean },
) {
  const [sessions, members] = await Promise.all([
    prisma.gameSession.findMany({
      where: { groupId },
      select: {
        id: true,
        gameId: true,
        gameNameSnapshot: true,
        playedAt: true,
        outcomeMode: true,
        players: {
          select: {
            memberId: true,
            score: true,
            placement: true,
            isWinner: true,
            team: true,
          },
        },
      },
      orderBy: [{ playedAt: "asc" }, { createdAt: "asc" }],
    }),
    prisma.member.findMany({
      where: { groupId },
      select: { id: true, displayName: true, avatarColor: true, isGuest: true },
    }),
  ]);
  const excludeMemberIds = options?.includeGuests
    ? undefined
    : new Set(members.filter((m) => m.isGuest).map((m) => m.id));
  return {
    ...computeRecordBook(sessions, { excludeMemberIds }),
    people: new Map(
      members.map((m) => [m.id, { name: m.displayName, color: m.avatarColor }]),
    ),
    totalGames: sessions.length,
  };
}

export type MemberCardStats = {
  played: number;
  /** Competitive games (co-op excluded), for win rate. */
  competitive: number;
  wins: number;
  winPct: number | null;
  lastPlayedAt: Date | null;
  mostPlayed: { gameId: string; name: string; plays: number } | null;
  skill: number | null;
  provisional: boolean;
};

/** At-a-glance numbers for every member of a group, from one query. */
export async function getMemberCardStats(
  groupId: string,
): Promise<Map<string, MemberCardStats>> {
  const sessions = await prisma.gameSession.findMany({
    where: { groupId },
    select: {
      id: true,
      gameId: true,
      gameNameSnapshot: true,
      outcomeMode: true,
      playedAt: true,
      players: {
        select: { memberId: true, isWinner: true, placement: true, team: true },
      },
    },
    orderBy: [{ playedAt: "asc" }, { createdAt: "asc" }],
  });

  const { byMember: skill } = computeRatings(
    sessions.filter((s) => s.outcomeMode !== "coop"),
  );

  const out = new Map<string, MemberCardStats>();
  const games = new Map<string, Map<string, { name: string; plays: number }>>();
  for (const s of sessions) {
    for (const p of s.players) {
      const m = out.get(p.memberId) ?? {
        played: 0,
        competitive: 0,
        wins: 0,
        winPct: null,
        lastPlayedAt: null,
        mostPlayed: null,
        skill: null,
        provisional: true,
      };
      m.played += 1;
      if (s.outcomeMode !== "coop") {
        m.competitive += 1;
        if (p.isWinner) m.wins += 1;
      }
      if (!m.lastPlayedAt || s.playedAt > m.lastPlayedAt) m.lastPlayedAt = s.playedAt;
      out.set(p.memberId, m);

      const g = games.get(p.memberId) ?? new Map();
      const entry = g.get(s.gameId) ?? { name: s.gameNameSnapshot, plays: 0 };
      entry.plays += 1;
      entry.name = s.gameNameSnapshot;
      g.set(s.gameId, entry);
      games.set(p.memberId, g);
    }
  }
  for (const [memberId, m] of out) {
    m.winPct = m.competitive > 0 ? m.wins / m.competitive : null;
    const top = [...(games.get(memberId)?.entries() ?? [])].sort(
      (a, b) => b[1].plays - a[1].plays || a[1].name.localeCompare(b[1].name),
    )[0];
    m.mostPlayed = top ? { gameId: top[0], name: top[1].name, plays: top[1].plays } : null;
    const r = skill.get(memberId);
    m.skill = r ? r.rating : null;
    m.provisional = r ? r.provisional : true;
  }
  return out;
}

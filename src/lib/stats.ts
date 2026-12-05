import { buildYearCalendarDays, localDateKey } from "@/lib/calendar";
import { achievementById } from "@/lib/achievements";
import { prisma } from "@/lib/db";

const MIN_GAMES_FOR_WIN_PCT = 3;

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
  championWins: number;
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

export type FamilyDashboardStats = {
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
  recentSessions: {
    id: string;
    playedAt: Date;
    gameName: string;
    winnerName: string | null;
  }[];
};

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

export async function getFamilyDashboardStats(
  familyId: string,
  options?: { includeGuests?: boolean },
): Promise<FamilyDashboardStats> {
  const includeGuests = options?.includeGuests ?? false;
  const [sessions, allMembers] = await Promise.all([
    prisma.gameSession.findMany({
      where: { familyId },
      include: {
        players: true,
        game: true,
      },
      orderBy: { playedAt: "desc" },
    }),
    prisma.familyMember.findMany({
      where: { familyId },
      orderBy: { displayName: "asc" },
    }),
  ]);
  const members = includeGuests
    ? allMembers
    : allMembers.filter((m) => !m.isGuest);

  const gameCounts = new Map<string, { name: string; count: number }>();
  const winsByGame = new Map<
    string,
    Map<string, { name: string; wins: number }>
  >();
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

    if (!winsByGame.has(session.gameId)) {
      winsByGame.set(session.gameId, new Map());
    }
    const gameWins = winsByGame.get(session.gameId)!;

    for (const player of session.players) {
      const stats = byMember.get(player.familyMemberId);
      if (!stats) continue;
      stats.played += 1;
      if (player.isWinner) {
        stats.wins += 1;
        const entry = gameWins.get(player.familyMemberId) ?? {
          name: player.memberNameSnapshot,
          wins: 0,
        };
        entry.wins += 1;
        gameWins.set(player.familyMemberId, entry);
      }
      stats.resultsNewestFirst.push({ isWinner: player.isWinner });

      const key = `${player.familyMemberId}::${session.gameId}`;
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

  const gameChampions: GameChampion[] = mostPlayed
    .map((game) => {
      const winners = winsByGame.get(game.gameId);
      if (!winners || winners.size === 0) return null;
      const ranked = [...winners.entries()].sort(
        (a, b) => b[1].wins - a[1].wins || a[1].name.localeCompare(b[1].name),
      );
      const topWins = ranked[0]![1].wins;
      const tied = ranked.filter(([, value]) => value.wins === topWins);
      return {
        gameId: game.gameId,
        gameName: game.name,
        timesPlayed: game.count,
        championWins: topWins,
        champions: tied.map(([memberId, value]) => ({
          memberId,
          name: value.name,
          color: memberColor.get(memberId) ?? "#39ff14",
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
      if (streak <= 0 || !memberId || !gameId) return null;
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
      .filter((m) => m.currentStreak > 0)
      .sort((a, b) => b.currentStreak - a.currentStreak)[0] ?? null;

  const recentSessions = sessions.slice(0, 8).map((session) => {
    const winner = session.players.find((p) => p.isWinner);
    return {
      id: session.id,
      playedAt: session.playedAt,
      gameName: session.gameNameSnapshot,
      winnerName: winner?.memberNameSnapshot ?? null,
    };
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
    recentSessions,
  };
}

export async function getPlayerStats(familyMemberId: string) {
  const member = await prisma.familyMember.findUnique({
    where: { id: familyMemberId },
  });
  if (!member) return null;

  const participations = await prisma.gameSessionPlayer.findMany({
    where: { familyMemberId },
    include: {
      session: {
        include: {
          game: true,
          players: true,
        },
      },
    },
    orderBy: { session: { playedAt: "desc" } },
  });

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
    played,
    wins,
    winPct: played === 0 ? 0 : wins / played,
    currentStreak,
    mostFrequent: games.slice(0, 5),
    bestGames,
    recent: participations.slice(0, 10).map((p) => ({
      sessionId: p.session.id,
      playedAt: p.session.playedAt,
      gameName: p.session.gameNameSnapshot,
      isWinner: p.isWinner,
      score: p.score,
    })),
  };
}

export async function getGameStats(familyId: string, gameId: string) {
  const sessions = await prisma.gameSession.findMany({
    where: { familyId, gameId },
    include: { players: true },
    orderBy: { playedAt: "desc" },
  });

  const winCounts = new Map<
    string,
    { name: string; wins: number; played: number; scores: number[] }
  >();

  for (const session of sessions) {
    for (const player of session.players) {
      const entry = winCounts.get(player.familyMemberId) ?? {
        name: player.memberNameSnapshot,
        wins: 0,
        played: 0,
        scores: [],
      };
      entry.played += 1;
      if (player.isWinner) entry.wins += 1;
      if (player.score != null) entry.scores.push(player.score);
      winCounts.set(player.familyMemberId, entry);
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

  return {
    timesPlayed: sessions.length,
    mostFrequentWinner: breakdown[0] ?? null,
    topWinners,
    breakdown,
    recent: sessions.slice(0, 10),
  };
}

/** Distinct games for quick-select: up to 5 recent + 5 most played, alpha. */
export async function getQuickPickGames(familyId: string) {
  const sessions = await prisma.gameSession.findMany({
    where: { familyId },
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
  return quickIds
    .map((id) => counts.get(id)!)
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(({ id, name, category }) => ({ id, name, category }));
}

export type ReportNight = {
  dateKey: string;
  label: string;
  sessions: {
    id: string;
    gameName: string;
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
  familyId: string,
  viewerMemberId: string,
  options?: { includeGuests?: boolean; againstMemberId?: string },
): Promise<HeadToHeadRow[]> {
  const includeGuests = options?.includeGuests ?? false;
  const [sessions, members] = await Promise.all([
    prisma.gameSession.findMany({
      where: { familyId },
      include: { players: true },
    }),
    prisma.familyMember.findMany({ where: { familyId } }),
  ]);

  const memberMap = new Map(members.map((m) => [m.id, m]));
  const rows = new Map<
    string,
    { meetings: number; theirWins: number; yourWins: number }
  >();

  for (const session of sessions) {
    const you = session.players.find((p) => p.familyMemberId === viewerMemberId);
    if (!you) continue;
    for (const other of session.players) {
      if (other.familyMemberId === viewerMemberId) continue;
      if (
        options?.againstMemberId &&
        other.familyMemberId !== options.againstMemberId
      ) {
        continue;
      }
      const meta = memberMap.get(other.familyMemberId);
      if (!meta) continue;
      if (!includeGuests && meta.isGuest) continue;
      const entry = rows.get(other.familyMemberId) ?? {
        meetings: 0,
        theirWins: 0,
        yourWins: 0,
      };
      entry.meetings += 1;
      if (you.isWinner) entry.yourWins += 1;
      if (other.isWinner) entry.theirWins += 1;
      rows.set(other.familyMemberId, entry);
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
  familyId: string,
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
    prisma.familyMember.findMany({ where: { familyId } }),
    prisma.gameSession.findMany({
      where: { familyId, ...dateFilter },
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
    const winner = session.players.find((p) => p.isWinner);
    night.sessions.push({
      id: session.id,
      gameName: session.gameNameSnapshot,
      winnerName: winner?.memberNameSnapshot ?? null,
      playedAt: session.playedAt,
    });
    nightsMap.set(dateKey, night);

    for (const player of session.players) {
      if (!includeGuests && guestSet.has(player.familyMemberId)) continue;
      const agg = memberAgg.get(player.familyMemberId) ?? {
        played: 0,
        wins: 0,
      };
      agg.played += 1;
      if (player.isWinner) agg.wins += 1;
      memberAgg.set(player.familyMemberId, agg);
    }

    const winnerId = winner?.familyMemberId;
    for (let i = 0; i < session.players.length; i += 1) {
      for (let j = i + 1; j < session.players.length; j += 1) {
        const left = session.players[i]!;
        const right = session.players[j]!;
        if (
          !includeGuests &&
          (guestSet.has(left.familyMemberId) ||
            guestSet.has(right.familyMemberId))
        ) {
          continue;
        }
        // Only count decisive H2H (one of the pair won)
        const leftWon = left.familyMemberId === winnerId;
        const rightWon = right.familyMemberId === winnerId;
        if (!leftWon && !rightWon) continue;

        const ordered =
          left.familyMemberId < right.familyMemberId
            ? [left, right]
            : [right, left];
        const a = ordered[0]!;
        const b = ordered[1]!;
        const key = `${a.familyMemberId}::${b.familyMemberId}`;
        const pair = pairwise.get(key) ?? {
          aId: a.familyMemberId,
          bId: b.familyMemberId,
          aName: a.memberNameSnapshot,
          bName: b.memberNameSnapshot,
          aWins: 0,
          bWins: 0,
          meetings: 0,
        };
        pair.aName = a.memberNameSnapshot;
        pair.bName = b.memberNameSnapshot;
        pair.meetings += 1;
        if (winnerId === a.familyMemberId) pair.aWins += 1;
        if (winnerId === b.familyMemberId) pair.bWins += 1;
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
  };
}

export async function getFamilyCalendarYears(familyId: string) {
  const sessions = await prisma.gameSession.findMany({
    where: { familyId },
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

export async function getFamilyYearCalendar(familyId: string, year: number) {
  const start = new Date(year, 0, 1, 0, 0, 0, 0);
  const end = new Date(year, 11, 31, 23, 59, 59, 999);
  const sessions = await prisma.gameSession.findMany({
    where: {
      familyId,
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

export async function getNightDetail(familyId: string, dateKey: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return null;
  const [y, m, d] = dateKey.split("-").map(Number);
  // Wide UTC window, then filter by local date key
  const start = new Date(Date.UTC(y!, m! - 1, d! - 1, 0, 0, 0));
  const end = new Date(Date.UTC(y!, m! - 1, d! + 1, 23, 59, 59));

  const sessions = await prisma.gameSession.findMany({
    where: {
      familyId,
      playedAt: { gte: start, lte: end },
    },
    include: {
      players: {
        include: {
          familyMember: {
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
    familyId: string;
    familyName: string;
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
    familyName: string;
  }[];
  recent: {
    sessionId: string;
    gameName: string;
    playedAt: Date;
    isWinner: boolean;
    familyName: string;
  }[];
};

export async function getPersonalStats(
  userId: string,
  options?: { familyId?: string | null },
): Promise<PersonalStats> {
  const memberships = await prisma.familyMember.findMany({
    where: {
      userId,
      retiredAt: null,
      ...(options?.familyId ? { familyId: options.familyId } : {}),
    },
    include: { family: { select: { id: true, name: true } } },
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
  const familyNameByMember = new Map(
    memberships.map((m) => [m.id, m.family.name] as const),
  );
  const familyNameById = new Map(
    memberships.map((m) => [m.familyId, m.family.name] as const),
  );

  const [participations, unlocks] = await Promise.all([
    prisma.gameSessionPlayer.findMany({
      where: { familyMemberId: { in: memberIds } },
      include: {
        session: {
          select: {
            id: true,
            gameNameSnapshot: true,
            playedAt: true,
            familyId: true,
          },
        },
      },
      orderBy: { session: { playedAt: "desc" } },
    }),
    prisma.achievementUnlock.findMany({
      where: { familyMemberId: { in: memberIds } },
      orderBy: { unlockedAt: "desc" },
    }),
  ]);

  const byGroup = new Map<string, { played: number; wins: number; memberId: string }>();
  for (const m of memberships) {
    byGroup.set(m.familyId, { played: 0, wins: 0, memberId: m.id });
  }

  let played = 0;
  let wins = 0;
  for (const p of participations) {
    played += 1;
    if (p.isWinner) wins += 1;
    const g = byGroup.get(p.session.familyId);
    if (g) {
      g.played += 1;
      if (p.isWinner) g.wins += 1;
    }
  }

  // When filtering to one group, aggregates already scoped via memberships
  const groups = memberships.map((m) => {
    const g = byGroup.get(m.familyId)!;
    return {
      familyId: m.familyId,
      familyName: m.family.name,
      memberId: m.id,
      played: g.played,
      wins: g.wins,
      winPct: g.played === 0 ? 0 : g.wins / g.played,
    };
  }).sort((a, b) => b.played - a.played || a.familyName.localeCompare(b.familyName));

  return {
    played,
    wins,
    winPct: played === 0 ? 0 : wins / played,
    groups,
    achievements: unlocks.map((u) => {
      const rule = achievementById(u.ruleId);
      return {
        id: u.id,
        ruleId: u.ruleId,
        title: rule?.title ?? u.ruleId,
        description: rule?.description ?? "",
        unlockedAt: u.unlockedAt,
        familyName: familyNameByMember.get(u.familyMemberId) ?? "Group",
      };
    }),
    recent: participations.slice(0, 12).map((p) => ({
      sessionId: p.session.id,
      gameName: p.session.gameNameSnapshot,
      playedAt: p.session.playedAt,
      isWinner: p.isWinner,
      familyName:
        familyNameById.get(p.session.familyId) ??
        familyNameByMember.get(p.familyMemberId) ??
        "Group",
    })),
  };
}

export { MIN_GAMES_FOR_WIN_PCT };

import { prisma } from "@/lib/db";

const MIN_GAMES_FOR_WIN_PCT = 3;

function localDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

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
): Promise<FamilyDashboardStats> {
  const [sessions, members] = await Promise.all([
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
  calendarDays: {
    dateKey: string;
    count: number;
  }[];
  topRivalry: {
    aName: string;
    bName: string;
    aWins: number;
    bWins: number;
    meetings: number;
  } | null;
};

export async function getReportStats(familyId: string): Promise<ReportStats> {
  const [stats, sessions] = await Promise.all([
    getFamilyDashboardStats(familyId),
    prisma.gameSession.findMany({
      where: { familyId },
      include: { players: true },
      orderBy: { playedAt: "desc" },
    }),
  ]);

  const gameCounts = new Map<string, { gameId: string; name: string; count: number }>();
  const nightsMap = new Map<string, ReportNight>();
  const calendarMap = new Map<string, number>();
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
    calendarMap.set(dateKey, (calendarMap.get(dateKey) ?? 0) + 1);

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

    const winnerId = winner?.familyMemberId;
    for (let i = 0; i < session.players.length; i += 1) {
      for (let j = i + 1; j < session.players.length; j += 1) {
        const left = session.players[i]!;
        const right = session.players[j]!;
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

  // Build calendar for last 12 weeks (local dates)
  const calendarDays: { dateKey: string; count: number }[] = [];
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  for (let i = 83; i >= 0; i -= 1) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const dateKey = localDateKey(d);
    calendarDays.push({ dateKey, count: calendarMap.get(dateKey) ?? 0 });
  }

  const topRivalryEntry = [...pairwise.values()]
    .filter((p) => p.meetings >= 2)
    .sort(
      (a, b) =>
        b.meetings - a.meetings ||
        Math.abs(b.aWins - b.bWins) - Math.abs(a.aWins - a.bWins),
    )[0];

  return {
    totalGames: stats.totalGames,
    memberBreakdown: stats.memberStats
      .filter((m) => m.played > 0)
      .sort(
        (a, b) =>
          b.wins - a.wins || a.displayName.localeCompare(b.displayName),
      )
      .map((m) => ({
        memberId: m.memberId,
        displayName: m.displayName,
        avatarColor: m.avatarColor,
        played: m.played,
        wins: m.wins,
        winPct: m.winPct,
      })),
    gameBreakdown: [...gameCounts.values()].sort((a, b) =>
      a.name.localeCompare(b.name),
    ),
    nights: [...nightsMap.values()].slice(0, 24),
    calendarDays,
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

export { MIN_GAMES_FOR_WIN_PCT };

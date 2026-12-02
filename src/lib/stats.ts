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
  championId: string;
  championName: string;
  championColor: string;
  championWins: number;
};

export type FamilyDashboardStats = {
  totalGames: number;
  mostPlayed: { gameId: string; name: string; count: number }[];
  gameChampions: GameChampion[];
  memberStats: MemberStats[];
  leaderboards: {
    mostWins: MemberStats[];
    highestWinPct: MemberStats[];
    mostPlayedMembers: MemberStats[];
    currentStreaks: MemberStats[];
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
  const memberColor = new Map(
    members.map((m) => [m.id, m.avatarColor] as const),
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
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  const gameChampions: GameChampion[] = mostPlayed
    .map((game) => {
      const winners = winsByGame.get(game.gameId);
      if (!winners || winners.size === 0) return null;
      const top = [...winners.entries()].sort(
        (a, b) => b[1].wins - a[1].wins,
      )[0];
      if (!top) return null;
      return {
        gameId: game.gameId,
        gameName: game.name,
        timesPlayed: game.count,
        championId: top[0],
        championName: top[1].name,
        championColor: memberColor.get(top[0]) ?? "#39ff14",
        championWins: top[1].wins,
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

  const currentStreaks = [...memberStats]
    .filter((m) => m.currentStreak > 0)
    .sort((a, b) => b.currentStreak - a.currentStreak)
    .slice(0, 5);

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
    leaderboards: {
      mostWins,
      highestWinPct,
      mostPlayedMembers,
      currentStreaks,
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

  return {
    timesPlayed: sessions.length,
    mostFrequentWinner: breakdown[0] ?? null,
    breakdown,
    recent: sessions.slice(0, 10),
  };
}

export { MIN_GAMES_FOR_WIN_PCT };

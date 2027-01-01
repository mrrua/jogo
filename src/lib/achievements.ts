import type { Prisma } from "@/generated/prisma/client";
import { localDateKey } from "@/lib/calendar";
import { prisma } from "@/lib/db";
import { isCompetitiveMode } from "@/lib/outcome";

export type AchievementRule = {
  id: string;
  title: string;
  description: string;
};

export const ACHIEVEMENT_RULES: AchievementRule[] = [
  {
    id: "first_win",
    title: "First blood",
    description: "Recorded your first win in this group.",
  },
  {
    id: "streak_3",
    title: "On a roll",
    description: "Won 3 games in a row.",
  },
  {
    id: "streak_5",
    title: "Hot hand",
    description: "Won 5 games in a row.",
  },
  {
    id: "night_sweep",
    title: "Night sweep",
    description: "Won every game on a night with 2+ games.",
  },
  {
    id: "crown_steal",
    title: "Crown steal",
    description: "Beat the reigning champ of a game.",
  },
  {
    id: "underdog",
    title: "Underdog",
    description: "Beat someone with more all-time wins than you.",
  },
  {
    id: "social_butterfly",
    title: "Full table",
    description: "Played in a game with 5+ people.",
  },
  {
    id: "ten_games",
    title: "Regular",
    description: "Played 10 games in this group.",
  },
  {
    id: "twenty_wins",
    title: "Champion material",
    description: "Reached 20 all-time wins.",
  },
  {
    id: "team_player",
    title: "Team player",
    description: "Won 3 team games.",
  },
  {
    id: "coop_hero",
    title: "Saved the world",
    description: "Won 5 co-op games together.",
  },
];

export function achievementById(id: string) {
  return ACHIEVEMENT_RULES.find((r) => r.id === id) ?? null;
}

type PlayedGame = Pick<
  Prisma.GameSessionGetPayload<{ include: { players: true } }>,
  "id" | "gameId" | "playedAt" | "outcomeMode"
> & {
  players: { memberId: string; isWinner: boolean; team: number | null }[];
};

type Unlock = { memberId: string; ruleId: string; sessionId: string };

/** The player with the most wins; the first to get there keeps a tie. */
function mostWins(wins: Map<string, number>) {
  let best: string | null = null;
  for (const [id, count] of wins) {
    if (best == null || count > wins.get(best)!) best = id;
  }
  return best;
}

/**
 * Everything a group's history earns, each against the game that earned it.
 * Games go oldest first, so each is judged only on those before it.
 */
export function unlocksFromHistory(games: PlayedGame[]): Unlock[] {
  const unlocks = new Map<string, Unlock>();
  const newTally = () => ({ played: 0, wins: 0, streak: 0, teamWins: 0, coopWins: 0 });
  const tallies = new Map<string, ReturnType<typeof newTally>>();
  const winsByGame = new Map<string, Map<string, number>>();
  let night = { key: "", players: new Map<string, { played: number; won: number }>() };

  for (const game of games) {
    const mark = (memberId: string, ruleId: string) => {
      const key = `${memberId}::${ruleId}`;
      if (!unlocks.has(key)) unlocks.set(key, { memberId, ruleId, sessionId: game.id });
    };
    // Co-op wins are shared with the game, so they don't feed win-based rules.
    const competitive = isCompetitiveMode(game.outcomeMode);

    if (competitive) {
      // Judged on the wins before this game.
      const champion = mostWins(winsByGame.get(game.gameId) ?? new Map());
      const winsOf = (id: string) => tallies.get(id)?.wins ?? 0;
      const championLost = game.players.some((p) => p.memberId === champion && !p.isWinner);
      for (const winner of game.players.filter((p) => p.isWinner)) {
        if (championLost) mark(winner.memberId, "crown_steal");
        const beatStronger = game.players.some(
          (p) =>
            !p.isWinner &&
            (winner.team == null || p.team !== winner.team) &&
            winsOf(p.memberId) > winsOf(winner.memberId),
        );
        if (beatStronger) mark(winner.memberId, "underdog");
      }

      const key = localDateKey(game.playedAt);
      if (key !== night.key) night = { key, players: new Map() };
    }

    for (const { memberId, isWinner } of game.players) {
      const tally = tallies.get(memberId) ?? newTally();
      tallies.set(memberId, tally);
      tally.played += 1;
      if (competitive) {
        tally.streak = isWinner ? tally.streak + 1 : 0;
        const tonight = night.players.get(memberId) ?? { played: 0, won: 0 };
        night.players.set(memberId, tonight);
        tonight.played += 1;
        if (isWinner) {
          tally.wins += 1;
          tonight.won += 1;
          if (game.outcomeMode === "team") tally.teamWins += 1;
          const wins = winsByGame.get(game.gameId) ?? new Map<string, number>();
          winsByGame.set(game.gameId, wins.set(memberId, (wins.get(memberId) ?? 0) + 1));
        }
        if (tonight.played >= 2 && tonight.won === tonight.played) mark(memberId, "night_sweep");
      } else if (isWinner && game.outcomeMode === "coop") {
        tally.coopWins += 1;
      }

      if (tally.wins >= 1) mark(memberId, "first_win");
      if (tally.streak >= 3) mark(memberId, "streak_3");
      if (tally.streak >= 5) mark(memberId, "streak_5");
      if (tally.played >= 10) mark(memberId, "ten_games");
      if (tally.wins >= 20) mark(memberId, "twenty_wins");
      if (game.players.length >= 5) mark(memberId, "social_butterfly");
      if (tally.teamWins >= 3) mark(memberId, "team_player");
      if (tally.coopWins >= 5) mark(memberId, "coop_hero");
    }
  }
  return [...unlocks.values()];
}

/**
 * Make a group's achievements match its history. Run after any game is added,
 * changed or removed: new ones appear, and ones no longer earned go.
 */
export async function syncAchievements(groupId: string) {
  // Read before the games: a row added meanwhile, for a game not seen here, is
  // then left alone.
  const saved = await prisma.achievementUnlock.findMany({
    where: { groupId },
    select: { id: true, memberId: true, ruleId: true, sessionId: true },
  });
  const games = await prisma.gameSession.findMany({
    where: { groupId },
    select: {
      id: true,
      gameId: true,
      playedAt: true,
      outcomeMode: true,
      players: { select: { memberId: true, isWinner: true, team: true } },
    },
    orderBy: [{ playedAt: "asc" }, { createdAt: "asc" }, { id: "asc" }],
  });

  const keyOf = (u: { memberId: string; ruleId: string }) => `${u.memberId}::${u.ruleId}`;
  const earned = new Map(unlocksFromHistory(games).map((u) => [keyOf(u), u]));
  const gone = saved.filter((row) => !earned.has(keyOf(row)));
  const moved = saved.filter((row) => {
    const now = earned.get(keyOf(row));
    return now && now.sessionId !== row.sessionId;
  });
  const have = new Set(saved.map(keyOf));
  const added = [...earned.values()].filter((u) => !have.has(keyOf(u)));

  await prisma.$transaction([
    prisma.achievementUnlock.deleteMany({ where: { id: { in: gone.map((r) => r.id) } } }),
    ...moved.map((row) =>
      prisma.achievementUnlock.updateMany({
        where: { id: row.id },
        data: { sessionId: earned.get(keyOf(row))!.sessionId },
      }),
    ),
    prisma.achievementUnlock.createMany({
      data: added.map((u) => ({ ...u, groupId })),
      skipDuplicates: true,
    }),
  ]);
}

/** As above, for after a save: a problem here mustn't make the save look failed. */
export async function trySyncAchievements(groupId: string) {
  try {
    await syncAchievements(groupId);
  } catch (error) {
    console.error("[achievements]", error);
  }
}

/**
 * Achievements count from when the game was played, not when it was typed in
 * or imported. Without its game (deleted since), the saved date is all there is.
 */
export function newestFirst<
  T extends { unlockedAt: Date; session: { playedAt: Date } | null },
>(rows: T[]): T[] {
  return rows
    .map((r) => ({ ...r, unlockedAt: r.session?.playedAt ?? r.unlockedAt }))
    .sort((a, b) => b.unlockedAt.getTime() - a.unlockedAt.getTime());
}

export async function getMemberAchievements(memberId: string) {
  const rows = await prisma.achievementUnlock.findMany({
    where: { memberId },
    include: { session: { select: { playedAt: true } } },
  });
  return newestFirst(rows).map((r) => ({
    ...r,
    rule: achievementById(r.ruleId),
  }));
}

export async function getRecentGroupAchievements(groupId: string, take = 8) {
  const rows = await prisma.achievementUnlock.findMany({
    where: { groupId },
    include: {
      member: { select: { displayName: true, avatarColor: true } },
      session: { select: { playedAt: true } },
    },
  });
  return newestFirst(rows).slice(0, take).map((r) => ({
    id: r.id,
    ruleId: r.ruleId,
    rule: achievementById(r.ruleId),
    unlockedAt: r.unlockedAt,
    memberName: r.member.displayName,
    memberColor: r.member.avatarColor,
    memberId: r.memberId,
  }));
}

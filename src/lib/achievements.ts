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

type SessionWithPlayers = Prisma.GameSessionGetPayload<{ include: { players: true } }>;

/**
 * What one game unlocks, given the games up to it (oldest first). `have` holds
 * "member::rule" keys already unlocked, and gains the new ones.
 */
function unlocksFor(
  session: SessionWithPlayers,
  allSessions: SessionWithPlayers[],
  have: Set<string>,
) {
  const groupId = session.groupId;
  const competitiveSession = isCompetitiveMode(session.outcomeMode);
  const playerIds = session.players.map((p) => p.memberId);
  const winnerIds = new Set(
    session.players.filter((p) => p.isWinner).map((p) => p.memberId),
  );

  const sessionId = session.id;
  const toCreate: {
    groupId: string;
    memberId: string;
    ruleId: string;
    sessionId: string;
  }[] = [];

  const mark = (memberId: string, ruleId: string) => {
    const key = `${memberId}::${ruleId}`;
    if (have.has(key)) return;
    have.add(key);
    toCreate.push({ groupId, memberId: memberId, ruleId, sessionId });
  };

  // Co-op wins are shared with the game, so they don't feed win-based rules.
  const competitive = allSessions.filter((s) =>
    isCompetitiveMode(s.outcomeMode),
  );
  const wonBy = (s: (typeof allSessions)[number], memberId: string) =>
    s.players.some((p) => p.memberId === memberId && p.isWinner);

  // Per-member aggregates up to and including this session
  for (const memberId of playerIds) {
    const played = allSessions.filter((s) =>
      s.players.some((p) => p.memberId === memberId),
    ).length;
    const theirSessions = competitive.filter((s) =>
      s.players.some((p) => p.memberId === memberId),
    );
    const wins = theirSessions.filter((s) =>
      s.players.some((p) => p.memberId === memberId && p.isWinner),
    ).length;

    // current overall streak ending at latest session for this member
    let streak = 0;
    for (let i = theirSessions.length - 1; i >= 0; i -= 1) {
      const s = theirSessions[i]!;
      const won = s.players.some(
        (p) => p.memberId === memberId && p.isWinner,
      );
      if (!won) break;
      streak += 1;
    }

    if (wins >= 1) mark(memberId, "first_win");
    if (streak >= 3) mark(memberId, "streak_3");
    if (streak >= 5) mark(memberId, "streak_5");
    if (played >= 10) mark(memberId, "ten_games");
    if (wins >= 20) mark(memberId, "twenty_wins");
    if (session.players.length >= 5) mark(memberId, "social_butterfly");

    const teamWins = theirSessions.filter(
      (s) => s.outcomeMode === "team" && wonBy(s, memberId),
    ).length;
    if (teamWins >= 3) mark(memberId, "team_player");
    const coopWins = allSessions.filter(
      (s) => s.outcomeMode === "coop" && wonBy(s, memberId),
    ).length;
    if (coopWins >= 5) mark(memberId, "coop_hero");
  }

  if (!competitiveSession) return toCreate;

  // Night sweep
  const nightKey = localDateKey(session.playedAt);
  const nightSessions = competitive.filter(
    (s) => localDateKey(s.playedAt) === nightKey,
  );
  if (nightSessions.length >= 2) {
    for (const memberId of playerIds) {
      const playedNight = nightSessions.filter((s) =>
        s.players.some((p) => p.memberId === memberId),
      );
      if (playedNight.length < 2) continue;
      const swept = playedNight.every((s) =>
        s.players.some((p) => p.memberId === memberId && p.isWinner),
      );
      if (swept) mark(memberId, "night_sweep");
    }
  }

  // Crown steal + underdog (need prior wins in this game / overall)
  const priorSameGame = competitive.filter(
    (s) => s.gameId === session.gameId && s.id !== session.id,
  );
  const champWins = new Map<string, number>();
  for (const s of priorSameGame) {
    for (const p of s.players) {
      if (!p.isWinner) continue;
      champWins.set(p.memberId, (champWins.get(p.memberId) ?? 0) + 1);
    }
  }
  let reigning: string | null = null;
  let reigningWins = 0;
  for (const [id, w] of champWins) {
    if (w > reigningWins) {
      reigning = id;
      reigningWins = w;
    }
  }

  const overallWins = new Map<string, number>();
  for (const s of competitive) {
    if (s.id === session.id) continue;
    for (const p of s.players) {
      if (!p.isWinner) continue;
      overallWins.set(
        p.memberId,
        (overallWins.get(p.memberId) ?? 0) + 1,
      );
    }
  }

  for (const winnerId of winnerIds) {
    if (reigning && !winnerIds.has(reigning) && champWins.has(reigning)) {
      // Beat reigning champ if they also played
      if (playerIds.includes(reigning)) mark(winnerId, "crown_steal");
    }
    const myWins = overallWins.get(winnerId) ?? 0;
    const myTeam = session.players.find((p) => p.memberId === winnerId)?.team;
    for (const other of session.players) {
      if (other.memberId === winnerId) continue;
      if (other.isWinner) continue;
      if (myTeam != null && other.team === myTeam) continue;
      const theirWins = overallWins.get(other.memberId) ?? 0;
      if (theirWins > myWins) {
        mark(winnerId, "underdog");
        break;
      }
    }
  }

  return toCreate;
}

async function loadGroupGames(groupId: string) {
  const [games, existing] = await Promise.all([
    prisma.gameSession.findMany({
      where: { groupId },
      include: { players: true },
      orderBy: { playedAt: "asc" },
    }),
    prisma.achievementUnlock.findMany({
      where: { member: { groupId } },
      select: { memberId: true, ruleId: true },
    }),
  ]);
  return { games, have: new Set(existing.map((e) => `${e.memberId}::${e.ruleId}`)) };
}

/** Evaluate and persist new unlocks for a session. Returns newly unlocked rows. */
export async function evaluateAchievementsForSession(sessionId: string) {
  const session = await prisma.gameSession.findUnique({
    where: { id: sessionId },
    include: { players: true },
  });
  if (!session) return [];

  const { games, have } = await loadGroupGames(session.groupId);
  const unlocked = unlocksFor(session, games, have);
  if (unlocked.length > 0) {
    await prisma.achievementUnlock.createMany({ data: unlocked, skipDuplicates: true });
  }
  return unlocked;
}

/**
 * Replay a group's history and record what it had already earned, each against
 * the game that earned it. Run after an import, so the next game recorded by
 * hand doesn't appear to unlock it all at once.
 */
export async function backfillAchievements(groupId: string) {
  const { games, have } = await loadGroupGames(groupId);
  const unlocked = games.flatMap((game, i) => unlocksFor(game, games.slice(0, i + 1), have));
  if (unlocked.length > 0) {
    await prisma.achievementUnlock.createMany({ data: unlocked, skipDuplicates: true });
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

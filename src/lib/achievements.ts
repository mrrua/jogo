import { prisma } from "@/lib/db";

export type AchievementRule = {
  id: string;
  title: string;
  description: string;
};

export const ACHIEVEMENT_RULES: AchievementRule[] = [
  {
    id: "first_win",
    title: "First blood",
    description: "Logged your first win in this group.",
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
];

export function achievementById(id: string) {
  return ACHIEVEMENT_RULES.find((r) => r.id === id) ?? null;
}

function localDateKey(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Evaluate and persist new unlocks for a session. Returns newly unlocked rows. */
export async function evaluateAchievementsForSession(sessionId: string) {
  const session = await prisma.gameSession.findUnique({
    where: { id: sessionId },
    include: { players: true },
  });
  if (!session) return [];

  const familyId = session.familyId;
  const playerIds = session.players.map((p) => p.familyMemberId);
  const winnerIds = new Set(
    session.players.filter((p) => p.isWinner).map((p) => p.familyMemberId),
  );

  const [allSessions, existing] = await Promise.all([
    prisma.gameSession.findMany({
      where: { familyId },
      include: { players: true },
      orderBy: { playedAt: "asc" },
    }),
    prisma.achievementUnlock.findMany({
      where: { familyMemberId: { in: playerIds } },
      select: { familyMemberId: true, ruleId: true },
    }),
  ]);

  const have = new Set(existing.map((e) => `${e.familyMemberId}::${e.ruleId}`));
  const toCreate: {
    familyId: string;
    familyMemberId: string;
    ruleId: string;
    sessionId: string;
  }[] = [];

  const mark = (memberId: string, ruleId: string) => {
    const key = `${memberId}::${ruleId}`;
    if (have.has(key)) return;
    have.add(key);
    toCreate.push({ familyId, familyMemberId: memberId, ruleId, sessionId });
  };

  // Per-member aggregates up to and including this session
  for (const memberId of playerIds) {
    const theirSessions = allSessions.filter((s) =>
      s.players.some((p) => p.familyMemberId === memberId),
    );
    const played = theirSessions.length;
    const wins = theirSessions.filter((s) =>
      s.players.some((p) => p.familyMemberId === memberId && p.isWinner),
    ).length;

    // current overall streak ending at latest session for this member
    let streak = 0;
    for (let i = theirSessions.length - 1; i >= 0; i -= 1) {
      const s = theirSessions[i]!;
      const won = s.players.some(
        (p) => p.familyMemberId === memberId && p.isWinner,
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
  }

  // Night sweep
  const nightKey = localDateKey(session.playedAt);
  const nightSessions = allSessions.filter(
    (s) => localDateKey(s.playedAt) === nightKey,
  );
  if (nightSessions.length >= 2) {
    for (const memberId of playerIds) {
      const playedNight = nightSessions.filter((s) =>
        s.players.some((p) => p.familyMemberId === memberId),
      );
      if (playedNight.length < 2) continue;
      const swept = playedNight.every((s) =>
        s.players.some((p) => p.familyMemberId === memberId && p.isWinner),
      );
      if (swept) mark(memberId, "night_sweep");
    }
  }

  // Crown steal + underdog (need prior wins in this game / overall)
  const priorSameGame = allSessions.filter(
    (s) => s.gameId === session.gameId && s.id !== session.id,
  );
  const champWins = new Map<string, number>();
  for (const s of priorSameGame) {
    for (const p of s.players) {
      if (!p.isWinner) continue;
      champWins.set(p.familyMemberId, (champWins.get(p.familyMemberId) ?? 0) + 1);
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
  for (const s of allSessions) {
    if (s.id === session.id) continue;
    for (const p of s.players) {
      if (!p.isWinner) continue;
      overallWins.set(
        p.familyMemberId,
        (overallWins.get(p.familyMemberId) ?? 0) + 1,
      );
    }
  }

  for (const winnerId of winnerIds) {
    if (reigning && reigning !== winnerId && champWins.has(reigning)) {
      // Beat reigning champ if they also played
      if (playerIds.includes(reigning)) mark(winnerId, "crown_steal");
    }
    const myWins = overallWins.get(winnerId) ?? 0;
    for (const other of session.players) {
      if (other.familyMemberId === winnerId) continue;
      const theirWins = overallWins.get(other.familyMemberId) ?? 0;
      if (theirWins > myWins) {
        mark(winnerId, "underdog");
        break;
      }
    }
  }

  if (toCreate.length === 0) return [];

  await prisma.achievementUnlock.createMany({
    data: toCreate,
    skipDuplicates: true,
  });

  return toCreate;
}

export async function getMemberAchievements(familyMemberId: string) {
  const rows = await prisma.achievementUnlock.findMany({
    where: { familyMemberId },
    orderBy: { unlockedAt: "desc" },
  });
  return rows.map((r) => ({
    ...r,
    rule: achievementById(r.ruleId),
  }));
}

export async function getRecentFamilyAchievements(familyId: string, take = 8) {
  const rows = await prisma.achievementUnlock.findMany({
    where: { familyId },
    include: {
      member: { select: { displayName: true, avatarColor: true } },
    },
    orderBy: { unlockedAt: "desc" },
    take,
  });
  return rows.map((r) => ({
    id: r.id,
    ruleId: r.ruleId,
    rule: achievementById(r.ruleId),
    unlockedAt: r.unlockedAt,
    memberName: r.member.displayName,
    memberColor: r.member.avatarColor,
    memberId: r.familyMemberId,
  }));
}

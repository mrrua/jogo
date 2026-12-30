import { achievementById, newestFirst } from "@/lib/achievements";
import { prisma } from "@/lib/db";
import { computeYearRecap } from "@/lib/year-recap";

/** A year from the address, or null if it can't be one. */
export function parseYear(raw: string): number | null {
  return /^(19|20|21)\d{2}$/.test(raw) ? Number(raw) : null;
}

const yearRange = (year: number) => ({
  gte: new Date(year, 0, 1),
  lt: new Date(year + 1, 0, 1),
});

export function countGamesInYear(groupId: string, year: number) {
  return prisma.gameSession.count({ where: { groupId, playedAt: yearRange(year) } });
}

export async function getYearRecap(
  groupId: string,
  memberId: string,
  year: number,
  options: { includeGuests: boolean },
) {
  const [history, members, ratings, unlocks] = await Promise.all([
    prisma.gameSession.findMany({
      where: { groupId, playedAt: { lt: yearRange(year).lt } },
      select: {
        id: true,
        gameId: true,
        gameNameSnapshot: true,
        playedAt: true,
        outcomeMode: true,
        highlightNote: true,
        highlightImageKey: true,
        players: {
          select: { memberId: true, isWinner: true, placement: true, team: true },
        },
      },
      orderBy: [{ playedAt: "asc" }, { createdAt: "asc" }],
    }),
    prisma.member.findMany({
      where: { groupId },
      select: { id: true, displayName: true, avatarColor: true, isGuest: true },
    }),
    prisma.gameRating.findMany({
      where: { memberId, session: { playedAt: yearRange(year) } },
      select: { gameId: true, rating: true },
    }),
    prisma.achievementUnlock.findMany({
      where: { memberId },
      include: { session: { select: { playedAt: true } } },
    }),
  ]);

  return {
    ...computeYearRecap(
      history,
      members.map((m) => ({
        id: m.id,
        name: m.displayName,
        color: m.avatarColor,
        isGuest: m.isGuest,
      })),
      { year, memberId, includeGuests: options.includeGuests, ratings },
    ),
    achievements: newestFirst(unlocks)
      .filter((u) => u.unlockedAt.getFullYear() === year)
      .map((u) => {
        const rule = achievementById(u.ruleId);
        return {
          id: u.id,
          title: rule?.title ?? u.ruleId,
          description: rule?.description,
          date: u.unlockedAt,
        };
      }),
  };
}

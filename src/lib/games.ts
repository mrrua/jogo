import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { findDuplicatePairs, isLikelyDuplicate } from "@/lib/game-similarity";

/** Shown when canEditGame says no. */
export const GAME_LOCKED =
  "Only a Jogo admin can change this game, because your group didn’t add it or other groups play it too.";

/**
 * Games are one shared catalog. The owners of the group that added a game can
 * change it while nobody else plays it. After that, and for games no group
 * added, only site admins can: a change would show up in other groups.
 */
export async function canEditGame(
  game: { id: string; ownerGroupId: string | null },
  groupId: string,
  isOwner: boolean,
  db: Prisma.TransactionClient = prisma,
): Promise<boolean> {
  if (!isOwner || game.ownerGroupId !== groupId) return false;
  const elsewhere = await db.gameSession.findFirst({
    where: { gameId: game.id, groupId: { not: groupId } },
    select: { id: true },
  });
  return !elsewhere;
}

/** Everything the game page's "Manage game" panel needs. */
export async function getGameManageInfo(groupId: string, gameId: string) {
  const [totalPlays, groupPlays, groupGames, catalog] = await Promise.all([
    prisma.gameSession.count({ where: { gameId } }),
    prisma.gameSession.count({ where: { gameId, groupId } }),
    prisma.game.findMany({
      where: { id: { not: gameId }, sessions: { some: { groupId } } },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.game.findMany({
      where: { id: { not: gameId } },
      select: { id: true, name: true },
    }),
  ]);
  const self = await prisma.game.findUnique({
    where: { id: gameId },
    select: { name: true },
  });
  const suggested = self
    ? catalog
        .filter((g) => isLikelyDuplicate(self.name, g.name))
        .sort((a, b) => a.name.localeCompare(b.name))
    : [];
  const suggestedIds = new Set(suggested.map((g) => g.id));
  return {
    totalPlays,
    groupPlays,
    mergeTargets: {
      suggested,
      others: groupGames.filter((g) => !suggestedIds.has(g.id)),
    },
  };
}

/** Likely duplicate pairs among the games this group has played. */
export async function getGroupDuplicateSuggestions(groupId: string) {
  const games = await prisma.game.findMany({
    where: { sessions: { some: { groupId } } },
    select: {
      id: true,
      name: true,
      _count: { select: { sessions: { where: { groupId } } } },
    },
  });
  return findDuplicatePairs(
    games.map((g) => ({ id: g.id, name: g.name, plays: g._count.sessions })),
  ).map(([a, b]) =>
    // Suggest folding the less-played entry into the more-played one.
    a.plays >= b.plays ? { keep: a, merge: b } : { keep: b, merge: a },
  );
}

/**
 * Which catalog games a group sees when browsing or picking: BoardGameGeek
 * games, games the group added, and games it has played. Other groups' own
 * made-up entries (and their typos) stay out of the way.
 */
export function visibleGamesWhere(groupId: string) {
  return {
    OR: [
      { bggId: { not: null } },
      { ownerGroupId: groupId },
      { sessions: { some: { groupId } } },
    ],
  };
}

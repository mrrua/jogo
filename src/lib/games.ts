import "server-only";

import { prisma } from "@/lib/db";
import { findDuplicatePairs, isLikelyDuplicate } from "@/lib/game-similarity";

/**
 * Games are one shared catalog. The group that added a game owns it: that
 * group's owners can rename, edit, or delete it. Unowned games (nobody had
 * played them when ownership started) can be claimed by any group's owners.
 */
export function canEditGame(
  game: { ownerGroupId: string | null },
  groupId: string,
  isOwner: boolean,
) {
  return isOwner && (game.ownerGroupId === groupId || game.ownerGroupId === null);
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
    otherGroupPlays: totalPlays - groupPlays,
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

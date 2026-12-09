import "server-only";

import type { Game } from "@/generated/prisma/client";
import {
  type BggGame,
  bggGameColumns,
  cacheBoxArt,
  getBggGame,
  jogoCategoryFor,
} from "@/lib/bgg";
import { prisma } from "@/lib/db";
import { normalizeGameName } from "@/lib/utils";

/** Re-sync BGG data (ratings drift) at most this often. */
export const BGG_REFRESH_MS = 30 * 24 * 60 * 60 * 1000;

async function bggData(
  bgg: BggGame,
  existing: Parameters<typeof bggGameColumns>[1],
) {
  return bggGameColumns(bgg, existing, await cacheBoxArt(bgg));
}

export async function linkGameToBgg(gameId: string, bggId: number) {
  const game = await prisma.game.findUnique({ where: { id: gameId } });
  if (!game) return { error: "Game not found." } as const;
  const taken = await prisma.game.findUnique({ where: { bggId } });
  if (taken && taken.id !== game.id) {
    return {
      error: `“${taken.name}” is already linked to that BoardGameGeek game. If they're the same game, merge into it instead.`,
      existingId: taken.id,
    } as const;
  }
  const bgg = await getBggGame(bggId);
  if (!bgg) return { error: "BoardGameGeek doesn't have that game." } as const;
  const updated = await prisma.game.update({
    where: { id: game.id },
    data: await bggData(bgg, game),
  });
  return { game: updated } as const;
}

/** Remove the BGG link and its BGG-only facts; details the group has keep. */
export async function unlinkGameFromBgg(gameId: string) {
  await prisma.game.update({
    where: { id: gameId },
    data: {
      bggId: null,
      yearPublished: null,
      minPlaytime: null,
      maxPlaytime: null,
      minAge: null,
      bggRating: null,
      bggWeight: null,
      isCooperative: null,
      imageUrl: null,
      thumbnailUrl: null,
      bggSyncedAt: null,
    },
  });
}

/**
 * Find or create the catalog game for a BGG game. Reuses a game already linked
 * to it; links an unlinked game with the same name; otherwise adds a new game
 * owned by this group (with the year added if the plain name is taken).
 */
export async function findOrCreateGameFromBgg(bggId: number, groupId: string) {
  const linked = await prisma.game.findUnique({ where: { bggId } });
  if (linked) return { game: linked, created: false } as const;

  const bgg = await getBggGame(bggId);
  if (!bgg) return { error: "BoardGameGeek doesn't have that game." } as const;

  const sameName = await prisma.game.findUnique({
    where: { nameNormalized: normalizeGameName(bgg.name) },
  });
  if (sameName && sameName.bggId == null) {
    const game = await prisma.game.update({
      where: { id: sameName.id },
      data: {
        ...(await bggData(bgg, sameName)),
        ownerGroupId: sameName.ownerGroupId ?? groupId,
      },
    });
    return { game, created: false } as const;
  }

  let name = bgg.name.slice(0, 120);
  if (sameName) {
    name = `${bgg.name.slice(0, 110)}${bgg.year ? ` (${bgg.year})` : ` #${bgg.bggId}`}`;
    const clash = await prisma.game.findUnique({
      where: { nameNormalized: normalizeGameName(name) },
    });
    if (clash) return { error: `“${name}” is already in the catalog.` } as const;
  }

  const game = await prisma.game.create({
    data: {
      name,
      nameNormalized: normalizeGameName(name),
      category: jogoCategoryFor(bgg),
      ownerGroupId: groupId,
      ...(await bggData(bgg, null)),
    },
  });
  return { game, created: true } as const;
}

/** Refresh a linked game's BGG data if it's more than a month old. */
export async function refreshBggIfStale(game: Pick<Game, "id" | "bggId" | "bggSyncedAt">) {
  if (!game.bggId) return;
  if (game.bggSyncedAt && Date.now() - game.bggSyncedAt.getTime() < BGG_REFRESH_MS) {
    return;
  }
  try {
    const current = await prisma.game.findUnique({ where: { id: game.id } });
    const bgg = await getBggGame(game.bggId);
    if (!current || !bgg) return;
    await prisma.game.update({ where: { id: game.id }, data: await bggData(bgg, current) });
  } catch (error) {
    console.error("[bgg-refresh]", error);
  }
}

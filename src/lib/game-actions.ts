"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isBggConfigured, searchBggRanked } from "@/lib/bgg";
import { prisma } from "@/lib/db";
import {
  findOrCreateGameFromBgg,
  linkGameToBgg,
  unlinkGameFromBgg,
} from "@/lib/game-bgg";
import { canEditGame } from "@/lib/games";
import { requireGroupAccess, requireUser } from "@/lib/session";
import { normalizeGameName } from "@/lib/utils";
import { createGameSchema } from "@/lib/validations";

type Result = { error: string; existingId?: string } | { success: string };

function revalidateGamePages(...gameIds: string[]) {
  revalidatePath("/games");
  revalidatePath("/play");
  revalidatePath("/history");
  revalidatePath("/dashboard");
  revalidatePath("/reports");
  for (const id of gameIds) revalidatePath(`/games/${id}`);
}

/** Rename or edit a game's details. Owners of the group that owns it only. */
export async function updateGameAction(
  gameId: string,
  formData: FormData,
): Promise<Result> {
  const { group, isOwner } = await requireGroupAccess();
  const game = await prisma.game.findUnique({ where: { id: gameId } });
  if (!game) return { error: "Game not found." };
  if (!canEditGame(game, group.id, isOwner)) {
    return { error: "Only owners of the group that added this game can edit it." };
  }

  const parsed = createGameSchema.safeParse({
    name: formData.get("name"),
    category: formData.get("category"),
    description: formData.get("description") ?? "",
    minPlayers: formData.get("minPlayers") || null,
    maxPlayers: formData.get("maxPlayers") || null,
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }
  const { minPlayers, maxPlayers } = parsed.data;
  if (minPlayers && maxPlayers && minPlayers > maxPlayers) {
    return { error: "Min players can't be more than max players." };
  }

  const name = parsed.data.name.trim();
  const nameNormalized = normalizeGameName(name);
  if (nameNormalized !== game.nameNormalized) {
    const clash = await prisma.game.findUnique({ where: { nameNormalized } });
    if (clash && clash.id !== game.id) {
      return {
        error: `“${clash.name}” is already in the catalog. If it's the same game, merge into it instead.`,
        existingId: clash.id,
      };
    }
  }

  await prisma.$transaction([
    prisma.game.update({
      where: { id: game.id },
      data: {
        name,
        nameNormalized,
        category: parsed.data.category,
        description: parsed.data.description || null,
        minPlayers: minPlayers ?? null,
        maxPlayers: maxPlayers ?? null,
        // Editing an unowned game claims it for this group.
        ownerGroupId: game.ownerGroupId ?? group.id,
      },
    }),
    // A rename is a correction: past games show the new name too.
    ...(name !== game.name
      ? [
          prisma.gameSession.updateMany({
            where: { gameId: game.id },
            data: { gameNameSnapshot: name },
          }),
        ]
      : []),
  ]);

  revalidateGamePages(game.id);
  return { success: "Saved." };
}

/** Delete a game nobody has ever played. */
export async function deleteGameAction(gameId: string): Promise<Result> {
  const { group, isOwner } = await requireGroupAccess();
  const game = await prisma.game.findUnique({ where: { id: gameId } });
  if (!game) return { error: "Game not found." };
  if (!canEditGame(game, group.id, isOwner)) {
    return { error: "Only owners of the group that added this game can delete it." };
  }
  const plays = await prisma.gameSession.count({ where: { gameId } });
  if (plays > 0) {
    return { error: "This game has recorded plays. Merge it into another game instead." };
  }
  await prisma.game.delete({ where: { id: gameId } });
  revalidateGamePages();
  redirect("/games?deleted=1");
}

/**
 * Merge: move this group's plays of one game (and their ratings) onto another.
 * Other groups' plays are untouched. The emptied game is deleted if nobody
 * else uses it and this group may edit it. Group owners only.
 */
export async function mergeGameAction(
  sourceId: string,
  targetId: string,
): Promise<Result> {
  const { group, isOwner } = await requireGroupAccess();
  if (!isOwner) return { error: "Only group owners can merge games." };
  if (!targetId || sourceId === targetId) {
    return { error: "Pick a different game to merge into." };
  }

  const [source, target] = await Promise.all([
    prisma.game.findUnique({ where: { id: sourceId } }),
    prisma.game.findUnique({ where: { id: targetId } }),
  ]);
  if (!source || !target) return { error: "Game not found." };

  const sessions = await prisma.gameSession.findMany({
    where: { groupId: group.id, gameId: source.id },
    select: { id: true },
  });
  const sessionIds = sessions.map((s) => s.id);
  if (sessionIds.length === 0) {
    return { error: `This group hasn't played ${source.name}, so there's nothing to merge.` };
  }

  const targetEditable = canEditGame(target, group.id, isOwner);
  const fill = targetEditable
    ? {
        description: target.description ?? source.description,
        imageUrl: target.imageUrl ?? source.imageUrl,
        minPlayers: target.minPlayers ?? source.minPlayers,
        maxPlayers: target.maxPlayers ?? source.maxPlayers,
        ownerGroupId: target.ownerGroupId ?? group.id,
      }
    : {};

  await prisma.$transaction(async (tx) => {
    await tx.gameSession.updateMany({
      where: { id: { in: sessionIds } },
      data: { gameId: target.id, gameNameSnapshot: target.name },
    });
    await tx.gameRating.updateMany({
      where: { sessionId: { in: sessionIds } },
      data: { gameId: target.id },
    });
    if (targetEditable) {
      await tx.game.update({ where: { id: target.id }, data: fill });
    }
    const remaining = await tx.gameSession.count({ where: { gameId: source.id } });
    if (remaining === 0 && canEditGame(source, group.id, isOwner)) {
      await tx.game.delete({ where: { id: source.id } });
    }
  });

  revalidateGamePages(source.id, target.id);
  redirect(`/games/${target.id}?merged=${sessionIds.length}`);
}

// --- BoardGameGeek ----------------------------------------------------------

export type BggPick = {
  bggId: number;
  name: string;
  year: number | null;
  isExpansion: boolean;
  thumbnail: string | null;
  players: string | null;
  playtime: string | null;
  /** The Jogo game already linked to this BGG game, if any. */
  jogoGameId: string | null;
};

function range(min: number | null, max: number | null, unit = "") {
  if (!min && !max) return null;
  if (!min || !max || min === max) return `${min ?? max}${unit}`;
  return `${min}–${max}${unit}`;
}

export async function searchBggAction(
  query: string,
): Promise<{ results: BggPick[] } | { error: string }> {
  await requireUser();
  if (!isBggConfigured()) return { error: "BoardGameGeek search isn't set up." };
  try {
    const games = await searchBggRanked(query, 8);
    const linked = await prisma.game.findMany({
      where: { bggId: { in: games.map((g) => g.bggId) } },
      select: { id: true, bggId: true },
    });
    const byBgg = new Map(linked.map((g) => [g.bggId, g.id]));
    return {
      results: games.map((g) => ({
        bggId: g.bggId,
        name: g.name,
        year: g.year,
        isExpansion: g.type === "boardgameexpansion",
        thumbnail: g.thumbnail,
        players: range(g.minPlayers, g.maxPlayers),
        playtime: range(g.minPlaytime, g.maxPlaytime, " min"),
        jogoGameId: byBgg.get(g.bggId) ?? null,
      })),
    };
  } catch (error) {
    console.error("[bgg-search]", error);
    return { error: "BoardGameGeek didn't answer. Try again in a moment." };
  }
}

export type PickedGame = {
  id: string;
  name: string;
  category: string;
  minPlayers: number | null;
  maxPlayers: number | null;
  isCooperative: boolean | null;
};

/** Add a game from BGG (or reuse the catalog entry already linked to it). */
export async function addGameFromBggAction(
  bggId: number,
): Promise<{ game: PickedGame } | { error: string }> {
  const { group } = await requireGroupAccess();
  try {
    const result = await findOrCreateGameFromBgg(bggId, group.id);
    if (!result.game) return { error: result.error ?? "Couldn't add that game." };
    revalidatePath("/games");
    revalidatePath("/play");
    const g = result.game;
    return {
      game: {
        id: g.id,
        name: g.name,
        category: g.category,
        minPlayers: g.minPlayers,
        maxPlayers: g.maxPlayers,
        isCooperative: g.isCooperative,
      },
    };
  } catch (error) {
    console.error("[bgg-add]", error);
    return { error: "Couldn't add that game from BoardGameGeek. Try again." };
  }
}

/** Link an existing game to its BGG entry. Same permission as editing. */
export async function linkGameToBggAction(gameId: string, bggId: number): Promise<Result> {
  const { group, isOwner } = await requireGroupAccess();
  const game = await prisma.game.findUnique({ where: { id: gameId } });
  if (!game) return { error: "Game not found." };
  if (!canEditGame(game, group.id, isOwner)) {
    return { error: "Only owners of the group that added this game can link it." };
  }
  try {
    const result = await linkGameToBgg(gameId, bggId);
    if (!result.game) {
      return {
        error: result.error ?? "Couldn't link.",
        existingId: result.existingId,
      };
    }
    if (!game.ownerGroupId) {
      await prisma.game.update({ where: { id: gameId }, data: { ownerGroupId: group.id } });
    }
  } catch (error) {
    console.error("[bgg-link]", error);
    return { error: "BoardGameGeek didn't answer. Try again in a moment." };
  }
  revalidateGamePages(gameId);
  return { success: "Linked to BoardGameGeek." };
}

export async function unlinkGameFromBggAction(gameId: string): Promise<Result> {
  const { group, isOwner } = await requireGroupAccess();
  const game = await prisma.game.findUnique({ where: { id: gameId } });
  if (!game) return { error: "Game not found." };
  if (!canEditGame(game, group.id, isOwner)) {
    return { error: "Only owners of the group that added this game can unlink it." };
  }
  await unlinkGameFromBgg(gameId);
  revalidateGamePages(gameId);
  return { success: "Unlinked from BoardGameGeek." };
}

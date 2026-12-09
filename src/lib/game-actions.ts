"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { canEditGame } from "@/lib/games";
import { requireGroupAccess } from "@/lib/session";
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

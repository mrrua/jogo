"use server";

import { revalidatePath } from "next/cache";
import { trySyncAchievements } from "@/lib/achievements";
import { prisma } from "@/lib/db";
import { requireGroupAccess } from "@/lib/session";

/**
 * Fold one player into another: games, ratings and achievements move to the
 * one that stays, and the other is removed. Owners only.
 */
export async function mergeMemberAction(
  fromId: string,
  intoId: string,
): Promise<{ error?: string; success?: boolean }> {
  const { group, isOwner } = await requireGroupAccess();
  if (!isOwner) return { error: "Only the group owner can merge players." };
  if (fromId === intoId) return { error: "Pick a different player." };

  const [from, into] = await Promise.all(
    [fromId, intoId].map((id) =>
      prisma.member.findFirst({ where: { id, groupId: group.id } }),
    ),
  );
  if (!from || !into) return { error: "Member not found." };
  if (from.role === "owner") {
    return { error: "Owners can’t be merged away. Merge the other player into them." };
  }
  if (from.userId && into.userId) {
    return { error: "Both have their own login, so they can’t be merged." };
  }
  const shared = await prisma.gameSession.count({
    where: {
      AND: [
        { players: { some: { memberId: from.id } } },
        { players: { some: { memberId: into.id } } },
      ],
    },
  });
  if (shared > 0) {
    return {
      error: `They both played in ${shared} of the same game${shared === 1 ? "" : "s"}, so they are different players.`,
    };
  }

  await prisma.$transaction(async (tx) => {
    await tx.gameSessionPlayer.updateMany({
      where: { memberId: from.id },
      data: { memberId: into.id, memberNameSnapshot: into.displayName },
    });
    await tx.gameRating.updateMany({
      where: { memberId: from.id },
      data: { memberId: into.id },
    });
    const have = await tx.achievementUnlock.findMany({
      where: { memberId: into.id },
      select: { ruleId: true },
    });
    // What both earned stays once; the rest of the old rows go with the player.
    await tx.achievementUnlock.updateMany({
      where: { memberId: from.id, ruleId: { notIn: have.map((a) => a.ruleId) } },
      data: { memberId: into.id },
    });
    await tx.playerCardReport.updateMany({
      where: { memberId: from.id },
      data: { memberId: into.id },
    });
    // Removed first: its email and card username must be free before moving.
    await tx.member.delete({ where: { id: from.id } });
    await tx.member.update({
      where: { id: into.id },
      data: {
        ...(!into.userId && from.userId
          ? { userId: from.userId, email: from.email, isGuest: false }
          : { email: into.email ?? from.email }),
        ...(!into.publicUsername && from.publicUsername
          ? {
              publicUsername: from.publicUsername,
              publicProfile: from.publicProfile,
              publicHiddenAt: from.publicHiddenAt,
            }
          : {}),
      },
    });
  });
  await trySyncAchievements(group.id);

  revalidatePath("/", "layout");
  return { success: true };
}

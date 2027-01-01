import "server-only";
import fs from "node:fs/promises";
import type { Prisma } from "@/generated/prisma/client";
import { resolveDataKey } from "@/lib/data-dir";
import { prisma } from "@/lib/db";

/** What deleting a user's account would do, for the confirm screen. */
export async function getAccountDeletionImpact(userId: string) {
  const owned = await prisma.group.findMany({
    where: { ownerUserId: userId },
    select: {
      id: true,
      name: true,
      _count: { select: { sessions: true } },
      members: {
        where: { userId: { not: null }, retiredAt: null },
        select: { userId: true },
      },
    },
    orderBy: { name: "asc" },
  });
  const blocking = owned
    .filter((g) => g.members.some((m) => m.userId !== userId))
    .map((g) => ({ id: g.id, name: g.name }));
  const deletedGroups = owned
    .filter((g) => !g.members.some((m) => m.userId !== userId))
    .map((g) => ({ id: g.id, name: g.name, games: g._count.sessions }));
  return { blocking, deletedGroups };
}

/** Groups and everything recorded in them. Catalog games stay, unowned. */
async function deleteGroupRows(tx: Prisma.TransactionClient, ids: string[]) {
  const where = { groupId: { in: ids } };
  await tx.achievementUnlock.deleteMany({ where });
  await tx.gameSessionPlayer.deleteMany({ where: { session: where } });
  await tx.gameSession.deleteMany({ where });
  await tx.groupInviteLink.deleteMany({ where });
  await tx.member.deleteMany({ where });
  await tx.group.deleteMany({ where: { id: { in: ids } } });
}

async function deleteGroupPhotos(ids: string[]) {
  for (const id of ids) {
    try {
      await fs.rm(resolveDataKey(`highlights/${id}`), { recursive: true, force: true });
    } catch {
      /* photos are best-effort cleanup */
    }
  }
}

export async function deleteGroup(groupId: string) {
  await prisma.$transaction((tx) => deleteGroupRows(tx, [groupId]));
  await deleteGroupPhotos([groupId]);
}

/**
 * Permanently delete an account. Check getAccountDeletionImpact first: groups
 * in `deletedIds` (ones only this user uses) go with all their history.
 * - In other groups their player stays as a retired ex-member (history kept,
 *   email and card username removed),
 *   and games they recorded are credited to the group's owner.
 * `also` runs inside the same transaction (the admin audit log uses it).
 */
export async function deleteUserAccount(
  userId: string,
  deletedIds: string[],
  also?: (tx: Prisma.TransactionClient) => Promise<void>,
) {
  await prisma.$transaction(async (tx) => {
    if (deletedIds.length > 0) await deleteGroupRows(tx, deletedIds);

    // Games they recorded elsewhere are credited to each group's owner.
    const recorded = await tx.gameSession.groupBy({
      by: ["groupId"],
      where: { createdByUserId: userId },
    });
    for (const { groupId } of recorded) {
      const g = await tx.group.findUnique({
        where: { id: groupId },
        select: { ownerUserId: true },
      });
      if (!g) continue;
      await tx.gameSession.updateMany({
        where: { groupId, createdByUserId: userId },
        data: { createdByUserId: g.ownerUserId },
      });
    }

    // Keep their player and history in other groups, unlinked and retired,
    // without the email or card username that would still point to them.
    await tx.member.updateMany({
      where: { userId },
      data: {
        userId: null,
        role: "member",
        retiredAt: new Date(),
        email: null,
        publicUsername: null,
        publicProfile: false,
      },
    });

    if (also) await also(tx);

    // Sessions and accounts cascade with the user.
    await tx.user.delete({ where: { id: userId } });
  });

  await deleteGroupPhotos(deletedIds);
}

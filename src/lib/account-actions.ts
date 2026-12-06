"use server";

import fs from "node:fs/promises";
import { verifyPassword } from "better-auth/crypto";
import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { auth } from "@/lib/auth";
import { resolveDataKey } from "@/lib/data-dir";
import { getAccountDeletionImpact } from "@/lib/account";
import { prisma } from "@/lib/db";
import { ACTIVE_GROUP_COOKIE, requireUser } from "@/lib/session";

type Result = { error?: string; success?: string };

export async function updateAccountNameAction(formData: FormData): Promise<Result> {
  const session = await requireUser();
  const name = String(formData.get("name") ?? "").trim();
  if (name.length < 1 || name.length > 60) {
    return { error: "Name must be 1–60 characters." };
  }
  await prisma.user.update({ where: { id: session.user.id }, data: { name } });
  revalidatePath("/settings");
  return { success: "Name updated." };
}

export async function changePasswordAction(formData: FormData): Promise<Result> {
  await requireUser();
  const currentPassword = String(formData.get("currentPassword") ?? "");
  const newPassword = String(formData.get("newPassword") ?? "");
  const confirm = String(formData.get("confirmPassword") ?? "");
  if (newPassword.length < 8) {
    return { error: "New password must be at least 8 characters." };
  }
  if (newPassword !== confirm) return { error: "New passwords don’t match." };
  if (newPassword === currentPassword) {
    return { error: "Pick a password different from your current one." };
  }
  try {
    await auth.api.changePassword({
      body: { currentPassword, newPassword, revokeOtherSessions: true },
      headers: await headers(),
    });
  } catch {
    return { error: "Current password is incorrect." };
  }
  return { success: "Password changed. Other devices were signed out." };
}

/**
 * Permanently delete the signed-in account.
 * - Blocked while the user is primary owner of a group other people use.
 * - Groups only this user uses are deleted with all their history.
 * - In other groups their player stays as a retired ex-member (history kept),
 *   and games they recorded are credited to the group's owner.
 */
export async function deleteAccountAction(formData: FormData): Promise<Result> {
  const session = await requireUser();
  const userId = session.user.id;
  if (String(formData.get("confirm") ?? "").trim() !== "DELETE") {
    return { error: "Type DELETE to confirm." };
  }

  const account = await prisma.account.findFirst({
    where: { userId, providerId: "credential" },
    select: { password: true },
  });
  const password = String(formData.get("password") ?? "");
  if (
    !account?.password ||
    !(await verifyPassword({ hash: account.password, password }))
  ) {
    return { error: "Password is incorrect." };
  }

  const { blocking, deletedGroups } = await getAccountDeletionImpact(userId);
  if (blocking.length > 0) {
    return {
      error: `Transfer ownership of ${blocking.map((g) => g.name).join(", ")} before deleting your account.`,
    };
  }
  const deletedIds = deletedGroups.map((g) => g.id);

  await prisma.$transaction(async (tx) => {
    if (deletedIds.length > 0) {
      const where = { groupId: { in: deletedIds } };
      await tx.achievementUnlock.deleteMany({ where });
      await tx.gameSessionPlayer.deleteMany({
        where: { session: { groupId: { in: deletedIds } } },
      });
      await tx.gameSession.deleteMany({ where });
      await tx.groupInviteLink.deleteMany({ where });
      await tx.member.deleteMany({ where });
      await tx.group.deleteMany({ where: { id: { in: deletedIds } } });
    }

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

    // Keep their player and history in other groups, unlinked and retired.
    await tx.member.updateMany({
      where: { userId },
      data: { userId: null, role: "member", retiredAt: new Date() },
    });

    // Sessions and accounts cascade with the user.
    await tx.user.delete({ where: { id: userId } });
  });

  for (const id of deletedIds) {
    try {
      await fs.rm(resolveDataKey(`highlights/${id}`), {
        recursive: true,
        force: true,
      });
    } catch {
      /* photos are best-effort cleanup */
    }
  }

  const jar = await cookies();
  jar.delete(ACTIVE_GROUP_COOKIE);
  for (const c of jar.getAll()) {
    if (c.name.includes("better-auth")) jar.delete(c.name);
  }
  return { success: "deleted" };
}

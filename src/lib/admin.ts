import "server-only";

import { notFound } from "next/navigation";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";

/**
 * Site admins are listed by email in ADMIN_EMAILS (comma separated) on the
 * server. Nothing on the website can make someone an admin.
 * An account is only an admin once it has confirmed that email.
 */
function adminEmails() {
  return new Set(
    (process.env.ADMIN_EMAILS ?? "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean),
  );
}

export function isAdminEmail(email: string | null | undefined) {
  return !!email && adminEmails().has(email.trim().toLowerCase());
}

/** Whether this account is an admin now: listed, and its email is confirmed. */
export function isAdminUser(user: { email: string; emailVerified: boolean }) {
  return user.emailVerified && isAdminEmail(user.email);
}

/** The signed-in admin, or null for everyone else (signed out included). */
export async function getAdmin() {
  const session = await getSession();
  if (!session?.user || !isAdminUser(session.user)) return null;
  return { id: session.user.id, email: session.user.email, name: session.user.name };
}

export type Admin = NonNullable<Awaited<ReturnType<typeof getAdmin>>>;

/**
 * Call at the top of every admin page and admin action. Anyone who isn't an
 * admin gets a plain 404, so the admin area doesn't show that it exists.
 */
export async function requireAdmin(): Promise<Admin> {
  const admin = await getAdmin();
  if (!admin) notFound();
  return admin;
}

type Db = Prisma.TransactionClient | typeof prisma;

export type AdminTarget = "user" | "member" | "game" | "group" | "message";

/** Record an admin change in the audit log. Pass `tx` inside a transaction. */
export async function logAdminAction(
  admin: Admin,
  entry: {
    action: string;
    targetType: AdminTarget;
    targetId: string;
    targetLabel: string;
    detail?: string | null;
  },
  db: Db = prisma,
) {
  await db.adminAction.create({
    data: {
      adminUserId: admin.id,
      adminEmail: admin.email,
      action: entry.action,
      targetType: entry.targetType,
      targetId: entry.targetId,
      targetLabel: entry.targetLabel.slice(0, 200),
      detail: entry.detail ?? null,
    },
  });
}

/** Messages from the Contact page nobody has dealt with yet. */
export async function countOpenMessages() {
  return prisma.contactMessage.count({ where: { doneAt: null } });
}

/** Words for each logged action, for the log and recent-activity lists. */
export const ADMIN_ACTION_LABELS: Record<string, string> = {
  "user.ban": "Suspended account",
  "user.unban": "Lifted suspension",
  "user.signout": "Signed out everywhere",
  "user.rename": "Renamed account",
  "user.delete": "Deleted account",
  "member.hide-card": "Took card down",
  "member.unhide-card": "Allowed card again",
  "member.reset-username": "Cleared username",
  "member.rename": "Renamed player",
  "game.edit": "Edited game",
  "game.merge": "Merged game",
  "game.delete": "Deleted game",
  "game.unlink-bgg": "Unlinked from BoardGameGeek",
  "group.rename": "Renamed group",
  "group.transfer": "Transferred ownership",
  "message.done": "Marked message done",
  "message.reopen": "Reopened message",
  "message.delete": "Deleted message",
};

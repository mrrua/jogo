import { randomBytes } from "crypto";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { INVITE_LINK_TTL_DAYS } from "@/lib/join-constants";
import { ACTIVE_GROUP_COOKIE } from "@/lib/session";
import { AVATAR_COLORS } from "@/lib/utils";

export const JOIN_TOKEN_COOKIE = "jogo_join_token";
export { INVITE_LINK_TTL_DAYS };

export function createInviteToken() {
  return randomBytes(24).toString("base64url");
}

export function inviteExpiresAt(from = new Date()) {
  const expires = new Date(from);
  expires.setDate(expires.getDate() + INVITE_LINK_TTL_DAYS);
  return expires;
}

export function isInviteLinkActive(link: {
  revokedAt: Date | null;
  expiresAt: Date | null;
}) {
  if (link.revokedAt) return false;
  if (link.expiresAt && link.expiresAt.getTime() <= Date.now()) return false;
  return true;
}

export async function getActiveInviteLink(groupId: string) {
  const links = await prisma.groupInviteLink.findMany({
    where: { groupId, revokedAt: null },
    orderBy: { createdAt: "desc" },
    take: 5,
  });
  return links.find((link) => isInviteLinkActive(link)) ?? null;
}

export async function findInviteByToken(token: string) {
  const link = await prisma.groupInviteLink.findUnique({
    where: { token },
    include: { group: true },
  });
  if (!link || !isInviteLinkActive(link)) return null;
  return link;
}

export async function setJoinTokenCookie(token: string) {
  const cookieStore = await cookies();
  cookieStore.set(JOIN_TOKEN_COOKIE, token, {
    path: "/",
    sameSite: "lax",
    httpOnly: true,
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearJoinTokenCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(JOIN_TOKEN_COOKIE);
}

export async function readJoinTokenCookie() {
  const cookieStore = await cookies();
  return cookieStore.get(JOIN_TOKEN_COOKIE)?.value ?? null;
}

/** Link the signed-in user into the group for this invite token. */
export async function acceptInviteForUser(input: {
  token: string;
  userId: string;
  userName: string;
  userEmail: string;
  userEmailVerified: boolean;
}) {
  const link = await findInviteByToken(input.token);
  if (!link) {
    return { error: "This join link is invalid or expired." as const };
  }

  const email = input.userEmail.trim().toLowerCase();
  // Only a confirmed address may claim a seat that was added by email.
  const matchEmail = input.userEmailVerified && email ? email : null;
  const existing = await prisma.member.findFirst({
    where: {
      groupId: link.groupId,
      OR: [{ userId: input.userId }, ...(matchEmail ? [{ email: matchEmail }] : [])],
    },
  });

  if (!existing && !input.userEmailVerified && email) {
    const seatForEmail = await prisma.member.findFirst({
      where: { groupId: link.groupId, email, userId: null, retiredAt: null },
      select: { id: true },
    });
    if (seatForEmail) {
      return {
        error:
          "This group added a seat for your email. Confirm your email first (the link is in your inbox), then join again." as const,
      };
    }
  }

  if (existing) {
    if (!existing.userId) {
      await prisma.member.update({
        where: { id: existing.id },
        data: {
          userId: input.userId,
          email: existing.email ?? email,
          retiredAt: null,
        },
      });
    } else if (existing.retiredAt) {
      await prisma.member.update({
        where: { id: existing.id },
        data: { retiredAt: null },
      });
    }
  } else {
    const memberCount = await prisma.member.count({
      where: { groupId: link.groupId },
    });
    await prisma.member.create({
      data: {
        groupId: link.groupId,
        displayName: input.userName.trim() || email.split("@")[0] || "Player",
        email,
        userId: input.userId,
        role: "member",
        avatarColor: AVATAR_COLORS[memberCount % AVATAR_COLORS.length],
      },
    });
  }

  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_GROUP_COOKIE, link.groupId, {
    path: "/",
    sameSite: "lax",
  });
  await clearJoinTokenCookie();

  return { success: true as const, groupId: link.groupId, groupName: link.group.name };
}

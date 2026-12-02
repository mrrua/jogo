import { randomBytes } from "crypto";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { INVITE_LINK_TTL_DAYS } from "@/lib/join-constants";
import { ACTIVE_FAMILY_COOKIE } from "@/lib/session";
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

export async function getActiveInviteLink(familyId: string) {
  const links = await prisma.familyInviteLink.findMany({
    where: { familyId, revokedAt: null },
    orderBy: { createdAt: "desc" },
    take: 5,
  });
  return links.find((link) => isInviteLinkActive(link)) ?? null;
}

export async function findInviteByToken(token: string) {
  const link = await prisma.familyInviteLink.findUnique({
    where: { token },
    include: { family: true },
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
}) {
  const link = await findInviteByToken(input.token);
  if (!link) {
    return { error: "This join link is invalid or expired." as const };
  }

  const email = input.userEmail.trim().toLowerCase();
  const existing = await prisma.familyMember.findFirst({
    where: {
      familyId: link.familyId,
      OR: [{ userId: input.userId }, ...(email ? [{ email }] : [])],
    },
  });

  if (existing) {
    if (!existing.userId) {
      await prisma.familyMember.update({
        where: { id: existing.id },
        data: {
          userId: input.userId,
          email: existing.email ?? email,
          retiredAt: null,
        },
      });
    } else if (existing.retiredAt) {
      await prisma.familyMember.update({
        where: { id: existing.id },
        data: { retiredAt: null },
      });
    }
  } else {
    const memberCount = await prisma.familyMember.count({
      where: { familyId: link.familyId },
    });
    await prisma.familyMember.create({
      data: {
        familyId: link.familyId,
        displayName: input.userName.trim() || email.split("@")[0] || "Player",
        email,
        userId: input.userId,
        role: "member",
        avatarColor: AVATAR_COLORS[memberCount % AVATAR_COLORS.length],
      },
    });
  }

  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_FAMILY_COOKIE, link.familyId, {
    path: "/",
    sameSite: "lax",
  });
  await clearJoinTokenCookie();

  return { success: true as const, familyId: link.familyId, familyName: link.family.name };
}

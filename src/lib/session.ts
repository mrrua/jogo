import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { cookies } from "next/headers";
import { PATH_HEADER, safeNextPath } from "@/lib/safe-path";

export async function getSession() {
  return auth.api.getSession({
    headers: await headers(),
  });
}

async function linkPendingMemberships(userId: string, email: string) {
  // Skip retired/left seats so leaving a group is sticky until an explicit rejoin.
  await prisma.member.updateMany({
    where: {
      email: email.trim().toLowerCase(),
      userId: null,
      retiredAt: null,
    },
    data: { userId },
  });
}

export async function requireUser() {
  const session = await getSession();
  if (!session?.user) {
    // Come back to the page that was opened once signed in.
    const next = safeNextPath((await headers()).get(PATH_HEADER));
    redirect(next ? `/login?next=${encodeURIComponent(next)}` : "/login");
  }
  // Only a confirmed address may claim an invited seat.
  if (session.user.emailVerified) {
    await linkPendingMemberships(session.user.id, session.user.email);
  }
  return session;
}

// Cookie value predates the Group naming; kept so active groups survive upgrades.
const ACTIVE_GROUP_COOKIE = "jogo_active_family";

export async function getActiveGroupId(userId: string) {
  const cookieStore = await cookies();
  const preferred = cookieStore.get(ACTIVE_GROUP_COOKIE)?.value;

  const memberships = await prisma.member.findMany({
    where: { userId },
    select: { groupId: true },
    orderBy: { createdAt: "asc" },
  });

  if (memberships.length === 0) {
    return null;
  }

  if (preferred && memberships.some((m) => m.groupId === preferred)) {
    return preferred;
  }

  return memberships[0]!.groupId;
}

export async function requireGroupAccess() {
  const session = await requireUser();
  const groupId = await getActiveGroupId(session.user.id);

  if (!groupId) {
    redirect("/onboarding");
  }

  const membership = await prisma.member.findFirst({
    where: {
      groupId,
      userId: session.user.id,
    },
    include: {
      group: true,
    },
  });

  if (!membership) {
    redirect("/onboarding");
  }

  const isPrimaryOwner = membership.group.ownerUserId === session.user.id;
  const isOwner = membership.role === "owner" || isPrimaryOwner;

  return {
    session,
    group: membership.group,
    membership,
    isOwner,
    isPrimaryOwner,
  };
}

export { ACTIVE_GROUP_COOKIE };

/**
 * Groups the signed-in person belongs to, for page titles. Returns null when
 * nobody is signed in, so titles never reveal names to strangers.
 */
export async function titleScope() {
  const session = await getSession();
  if (!session?.user) return null;
  const memberships = await prisma.member.findMany({
    where: { userId: session.user.id },
    select: { groupId: true },
  });
  return { groupIds: memberships.map((m) => m.groupId) };
}

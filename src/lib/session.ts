import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { cookies } from "next/headers";

export async function getSession() {
  return auth.api.getSession({
    headers: await headers(),
  });
}

async function linkPendingMemberships(userId: string, email: string) {
  // Skip retired/left seats so leaving a group is sticky until an explicit rejoin.
  await prisma.familyMember.updateMany({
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
    redirect("/login");
  }
  await linkPendingMemberships(session.user.id, session.user.email);
  return session;
}

const ACTIVE_FAMILY_COOKIE = "jogo_active_family";

export async function getActiveFamilyId(userId: string) {
  const cookieStore = await cookies();
  const preferred = cookieStore.get(ACTIVE_FAMILY_COOKIE)?.value;

  const memberships = await prisma.familyMember.findMany({
    where: { userId },
    select: { familyId: true },
    orderBy: { createdAt: "asc" },
  });

  if (memberships.length === 0) {
    return null;
  }

  if (preferred && memberships.some((m) => m.familyId === preferred)) {
    return preferred;
  }

  return memberships[0]!.familyId;
}

export async function requireFamilyAccess() {
  const session = await requireUser();
  const familyId = await getActiveFamilyId(session.user.id);

  if (!familyId) {
    redirect("/onboarding");
  }

  const membership = await prisma.familyMember.findFirst({
    where: {
      familyId,
      userId: session.user.id,
    },
    include: {
      family: true,
    },
  });

  if (!membership) {
    redirect("/onboarding");
  }

  const isPrimaryOwner = membership.family.ownerUserId === session.user.id;
  const isOwner = membership.role === "owner" || isPrimaryOwner;

  return {
    session,
    family: membership.family,
    membership,
    isOwner,
    isPrimaryOwner,
  };
}

export { ACTIVE_FAMILY_COOKIE };

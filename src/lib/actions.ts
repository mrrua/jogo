"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import {
  ACTIVE_FAMILY_COOKIE,
  getSession,
  requireFamilyAccess,
  requireUser,
} from "@/lib/session";
import { sendFamilyInviteEmail } from "@/lib/email";
import {
  acceptInviteForUser,
  createInviteToken,
  inviteExpiresAt,
} from "@/lib/join";
import { canManageSession } from "@/lib/permissions";
import { AVATAR_COLORS, normalizeGameName } from "@/lib/utils";
import {
  addMemberSchema,
  createFamilySchema,
  createGameSchema,
  recordSessionSchema,
  renameFamilySchema,
  updateMemberSchema,
} from "@/lib/validations";

function normalizeEmail(email?: string | null) {
  if (!email) return null;
  const trimmed = email.trim().toLowerCase();
  return trimmed.length === 0 ? null : trimmed;
}

export async function createFamilyAction(formData: FormData) {
  const session = await requireUser();
  const parsed = createFamilySchema.safeParse({
    name: formData.get("name"),
    ownerDisplayName: formData.get("ownerDisplayName"),
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid input");
  }

  const memberCount = await prisma.familyMember.count({
    where: { userId: session.user.id },
  });

  const family = await prisma.family.create({
    data: {
      name: parsed.data.name,
      ownerUserId: session.user.id,
      members: {
        create: {
          displayName: parsed.data.ownerDisplayName,
          email: session.user.email.toLowerCase(),
          userId: session.user.id,
          role: "owner",
          avatarColor: AVATAR_COLORS[memberCount % AVATAR_COLORS.length],
        },
      },
    },
  });

  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_FAMILY_COOKIE, family.id, {
    path: "/",
    sameSite: "lax",
  });

  revalidatePath("/", "layout");
  revalidatePath("/settings");
  revalidatePath("/members");

  const next = String(formData.get("next") ?? "").trim();
  if (next === "/settings") {
    redirect("/settings");
  }
  if (next === "/members") {
    redirect("/members");
  }
  redirect("/dashboard");
}

export async function renameFamilyAction(formData: FormData) {
  const session = await requireUser();
  const parsed = renameFamilySchema.safeParse({
    familyId: formData.get("familyId"),
    name: formData.get("name"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const membership = await prisma.familyMember.findFirst({
    where: {
      familyId: parsed.data.familyId,
      userId: session.user.id,
    },
    include: { family: true },
  });
  if (!membership) {
    return { error: "Group not found." };
  }
  const isOwner =
    membership.role === "owner" ||
    membership.family.ownerUserId === session.user.id;
  if (!isOwner) {
    return { error: "Only the group owner can rename it." };
  }

  await prisma.family.update({
    where: { id: parsed.data.familyId },
    data: { name: parsed.data.name },
  });

  revalidatePath("/", "layout");
  revalidatePath("/settings");
  revalidatePath("/members");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function addMemberAction(formData: FormData) {
  const { session, family, isOwner } = await requireFamilyAccess();
  if (!isOwner) {
    return { error: "Only the group owner can add members." };
  }

  const parsed = addMemberSchema.safeParse({
    familyId: family.id,
    displayName: formData.get("displayName"),
    email: formData.get("email") ?? "",
    avatarColor: formData.get("avatarColor") ?? undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const email = normalizeEmail(parsed.data.email);
  if (email) {
    const clash = await prisma.familyMember.findFirst({
      where: { familyId: family.id, email },
    });
    if (clash) {
      return { error: "That email is already linked to a member." };
    }
  }

  const memberCount = await prisma.familyMember.count({
    where: { familyId: family.id },
  });

  let linkedUserId: string | null = null;
  if (email) {
    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) linkedUserId = existingUser.id;
  }

  await prisma.familyMember.create({
    data: {
      familyId: family.id,
      displayName: parsed.data.displayName,
      email,
      userId: linkedUserId,
      role: "member",
      avatarColor:
        parsed.data.avatarColor ??
        AVATAR_COLORS[memberCount % AVATAR_COLORS.length],
    },
  });

  if (email && !linkedUserId) {
    try {
      await sendFamilyInviteEmail({
        to: email,
        familyName: family.name,
        memberName: parsed.data.displayName,
        inviterName: session.user.name || "A group member",
      });
    } catch (error) {
      console.error("[invite-email]", error);
    }
  }

  revalidatePath("/members");
  revalidatePath("/family");
  revalidatePath("/play");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function updateMemberAction(formData: FormData) {
  const { family, isOwner } = await requireFamilyAccess();
  if (!isOwner) {
    return { error: "Only the group owner can edit members." };
  }

  const parsed = updateMemberSchema.safeParse({
    memberId: formData.get("memberId"),
    displayName: formData.get("displayName"),
    email: formData.get("email") ?? "",
    avatarColor: formData.get("avatarColor") ?? undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const member = await prisma.familyMember.findFirst({
    where: { id: parsed.data.memberId, familyId: family.id },
  });
  if (!member) return { error: "Member not found." };

  const email = normalizeEmail(parsed.data.email);
  if (email) {
    const clash = await prisma.familyMember.findFirst({
      where: {
        familyId: family.id,
        email,
        NOT: { id: member.id },
      },
    });
    if (clash) {
      return { error: "That email is already linked to another member." };
    }
  }

  let linkedUserId = member.userId;
  if (email !== member.email) {
    linkedUserId = null;
    if (email) {
      const existingUser = await prisma.user.findUnique({ where: { email } });
      if (existingUser) linkedUserId = existingUser.id;
    }
  }

  // Keep owner account linked
  if (member.role === "owner") {
    linkedUserId = member.userId;
  }

  await prisma.familyMember.update({
    where: { id: member.id },
    data: {
      displayName: parsed.data.displayName,
      email: member.role === "owner" ? member.email : email,
      userId: linkedUserId,
      avatarColor: parsed.data.avatarColor ?? member.avatarColor,
    },
  });

  revalidatePath("/members");
  revalidatePath("/family");
  revalidatePath(`/players/${member.id}`);
  revalidatePath("/play");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function retireMemberAction(memberId: string) {
  const { family, isOwner } = await requireFamilyAccess();
  if (!isOwner) {
    return { error: "Only the group owner can retire members." };
  }

  const member = await prisma.familyMember.findFirst({
    where: { id: memberId, familyId: family.id },
  });
  if (!member) return { error: "Member not found." };
  if (member.role === "owner") {
    return { error: "The group owner can’t be retired." };
  }

  await prisma.familyMember.update({
    where: { id: member.id },
    data: { retiredAt: new Date() },
  });

  revalidatePath("/members");
  revalidatePath("/family");
  revalidatePath(`/players/${member.id}`);
  revalidatePath("/play");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function unretireMemberAction(memberId: string) {
  const { family, isOwner } = await requireFamilyAccess();
  if (!isOwner) {
    return { error: "Only the group owner can unretire members." };
  }

  const member = await prisma.familyMember.findFirst({
    where: { id: memberId, familyId: family.id },
  });
  if (!member) return { error: "Member not found." };

  await prisma.familyMember.update({
    where: { id: member.id },
    data: { retiredAt: null },
  });

  revalidatePath("/members");
  revalidatePath("/family");
  revalidatePath(`/players/${member.id}`);
  revalidatePath("/play");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function deleteMemberAction(memberId: string) {
  const { family, isOwner } = await requireFamilyAccess();
  if (!isOwner) {
    return { error: "Only the group owner can remove members." };
  }

  const member = await prisma.familyMember.findFirst({
    where: { id: memberId, familyId: family.id },
  });
  if (!member) return { error: "Member not found." };
  if (member.role === "owner") {
    return { error: "The group owner can’t be removed." };
  }

  const gamesPlayed = await prisma.gameSessionPlayer.count({
    where: { familyMemberId: member.id },
  });
  if (gamesPlayed > 0) {
    return {
      error: "They’ve played games already — retire them instead of removing.",
    };
  }

  await prisma.familyMember.delete({ where: { id: member.id } });

  revalidatePath("/members");
  revalidatePath("/family");
  revalidatePath("/play");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function createJoinLinkAction() {
  const { session, family, isOwner } = await requireFamilyAccess();
  if (!isOwner) {
    return { error: "Only the group owner can create join links." };
  }

  await prisma.familyInviteLink.updateMany({
    where: { familyId: family.id, revokedAt: null },
    data: { revokedAt: new Date() },
  });

  const link = await prisma.familyInviteLink.create({
    data: {
      familyId: family.id,
      token: createInviteToken(),
      createdByUserId: session.user.id,
      expiresAt: inviteExpiresAt(),
    },
  });

  revalidatePath("/members");
  return { success: true, token: link.token };
}

export async function revokeJoinLinkAction() {
  const { family, isOwner } = await requireFamilyAccess();
  if (!isOwner) {
    return { error: "Only the group owner can revoke join links." };
  }

  await prisma.familyInviteLink.updateMany({
    where: { familyId: family.id, revokedAt: null },
    data: { revokedAt: new Date() },
  });

  revalidatePath("/members");
  return { success: true };
}

export async function acceptJoinInviteAction(
  token: string,
  formData?: FormData,
) {
  void formData;
  const session = await requireUser();
  const result = await acceptInviteForUser({
    token,
    userId: session.user.id,
    userName: session.user.name,
    userEmail: session.user.email,
  });
  if (result.error) {
    throw new Error(result.error);
  }

  revalidatePath("/", "layout");
  revalidatePath("/members");
  revalidatePath("/dashboard");
  revalidatePath("/settings");
  redirect("/dashboard");
}

export async function setActiveFamilyAction(
  familyId: string,
  formData?: FormData,
) {
  const session = await requireUser();
  const membership = await prisma.familyMember.findFirst({
    where: { familyId, userId: session.user.id },
  });
  if (!membership) {
    throw new Error("You are not a member of that group.");
  }

  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_FAMILY_COOKIE, familyId, {
    path: "/",
    sameSite: "lax",
  });

  revalidatePath("/", "layout");
  revalidatePath("/settings");
  const next = String(formData?.get("next") ?? "").trim();
  redirect(next === "/settings" ? "/settings" : "/dashboard");
}

export async function createGameAction(formData: FormData) {
  await requireFamilyAccess();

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

  const nameNormalized = normalizeGameName(parsed.data.name);
  const existing = await prisma.game.findUnique({
    where: { nameNormalized },
  });
  if (existing) {
    return {
      error: `“${existing.name}” already exists in the catalog.`,
      existingId: existing.id,
    };
  }

  const game = await prisma.game.create({
    data: {
      name: parsed.data.name.trim(),
      nameNormalized,
      category: parsed.data.category,
      description: parsed.data.description || null,
      minPlayers: parsed.data.minPlayers ?? null,
      maxPlayers: parsed.data.maxPlayers ?? null,
    },
  });

  revalidatePath("/games");
  revalidatePath("/play");
  return { success: true, gameId: game.id };
}

export async function searchGamesAction(query: string) {
  await getSession();
  const q = normalizeGameName(query);
  if (!q) {
    return prisma.game.findMany({
      orderBy: { name: "asc" },
      take: 20,
    });
  }

  return prisma.game.findMany({
    where: {
      OR: [
        { nameNormalized: { contains: q } },
        { category: { contains: query.trim() } },
      ],
    },
    orderBy: { name: "asc" },
    take: 20,
  });
}

export async function recordSessionAction(formData: FormData) {
  const { session, family } = await requireFamilyAccess();

  const participantIds = formData.getAll("participantIds").map(String);
  const participants = participantIds.map((id) => {
    const rawScore = formData.get(`score_${id}`);
    const score =
      rawScore === null || String(rawScore).trim() === ""
        ? null
        : Number(rawScore);
    return {
      familyMemberId: id,
      score: Number.isFinite(score as number) ? (score as number) : null,
    };
  });

  const parsed = recordSessionSchema.safeParse({
    familyId: family.id,
    gameId: formData.get("gameId"),
    playedAt: formData.get("playedAt"),
    notes: formData.get("notes") ?? "",
    winnerId: formData.get("winnerId"),
    participants,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  if (
    !parsed.data.participants.some(
      (p) => p.familyMemberId === parsed.data.winnerId,
    )
  ) {
    return { error: "Winner must be one of the participants." };
  }

  const [game, members] = await Promise.all([
    prisma.game.findUnique({ where: { id: parsed.data.gameId } }),
    prisma.familyMember.findMany({
      where: {
        familyId: family.id,
        id: { in: parsed.data.participants.map((p) => p.familyMemberId) },
      },
    }),
  ]);

  if (!game) return { error: "Game not found." };
  if (members.length !== parsed.data.participants.length) {
    return { error: "One or more players are invalid." };
  }

  const memberMap = new Map(members.map((m) => [m.id, m]));
  const playedAt = new Date(parsed.data.playedAt);
  if (Number.isNaN(playedAt.getTime())) {
    return { error: "Invalid date." };
  }

  const created = await prisma.gameSession.create({
    data: {
      familyId: family.id,
      gameId: game.id,
      gameNameSnapshot: game.name,
      playedAt,
      notes: parsed.data.notes || null,
      createdByUserId: session.user.id,
      players: {
        create: parsed.data.participants.map((p) => ({
          familyMemberId: p.familyMemberId,
          memberNameSnapshot: memberMap.get(p.familyMemberId)!.displayName,
          score: p.score ?? null,
          isWinner: p.familyMemberId === parsed.data.winnerId,
          placement: p.familyMemberId === parsed.data.winnerId ? 1 : null,
        })),
      },
    },
  });

  revalidatePath("/dashboard");
  revalidatePath("/history");
  revalidatePath("/play");
  redirect(`/history/${created.id}`);
}

export async function updateSessionAction(sessionId: string, formData: FormData) {
  const { session, family, isOwner } = await requireFamilyAccess();

  const existing = await prisma.gameSession.findFirst({
    where: { id: sessionId, familyId: family.id },
  });
  if (!existing) return { error: "Session not found." };

  if (
    !canManageSession({
      isOwner,
      userId: session.user.id,
      createdByUserId: existing.createdByUserId,
      createdAt: existing.createdAt,
    })
  ) {
    return {
      error:
        "Only owners can edit after the 15-minute grace period for the person who recorded it.",
    };
  }

  const participantIds = formData.getAll("participantIds").map(String);
  const participants = participantIds.map((id) => {
    const rawScore = formData.get(`score_${id}`);
    const score =
      rawScore === null || String(rawScore).trim() === ""
        ? null
        : Number(rawScore);
    return {
      familyMemberId: id,
      score: Number.isFinite(score as number) ? (score as number) : null,
    };
  });

  const parsed = recordSessionSchema.safeParse({
    familyId: family.id,
    gameId: formData.get("gameId"),
    playedAt: formData.get("playedAt"),
    notes: formData.get("notes") ?? "",
    winnerId: formData.get("winnerId"),
    participants,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const [game, members] = await Promise.all([
    prisma.game.findUnique({ where: { id: parsed.data.gameId } }),
    prisma.familyMember.findMany({
      where: {
        familyId: family.id,
        id: { in: parsed.data.participants.map((p) => p.familyMemberId) },
      },
    }),
  ]);

  if (!game) return { error: "Game not found." };
  if (members.length !== parsed.data.participants.length) {
    return { error: "One or more players are invalid." };
  }

  const memberMap = new Map(members.map((m) => [m.id, m]));
  const playedAt = new Date(parsed.data.playedAt);
  if (Number.isNaN(playedAt.getTime())) {
    return { error: "Invalid date." };
  }

  await prisma.$transaction([
    prisma.gameSessionPlayer.deleteMany({ where: { sessionId } }),
    prisma.gameSession.update({
      where: { id: sessionId },
      data: {
        gameId: game.id,
        gameNameSnapshot: game.name,
        playedAt,
        notes: parsed.data.notes || null,
        players: {
          create: parsed.data.participants.map((p) => ({
            familyMemberId: p.familyMemberId,
            memberNameSnapshot: memberMap.get(p.familyMemberId)!.displayName,
            score: p.score ?? null,
            isWinner: p.familyMemberId === parsed.data.winnerId,
            placement: p.familyMemberId === parsed.data.winnerId ? 1 : null,
          })),
        },
      },
    }),
  ]);

  revalidatePath("/dashboard");
  revalidatePath("/history");
  revalidatePath(`/history/${sessionId}`);
  redirect(`/history/${sessionId}`);
}

export async function deleteSessionAction(sessionId: string) {
  const { session, family, isOwner } = await requireFamilyAccess();

  const existing = await prisma.gameSession.findFirst({
    where: { id: sessionId, familyId: family.id },
  });
  if (!existing) {
    throw new Error("Session not found.");
  }

  if (
    !canManageSession({
      isOwner,
      userId: session.user.id,
      createdByUserId: existing.createdByUserId,
      createdAt: existing.createdAt,
    })
  ) {
    throw new Error(
      "Only owners can delete after the 15-minute grace period for the person who recorded it.",
    );
  }

  await prisma.gameSession.delete({ where: { id: sessionId } });
  revalidatePath("/dashboard");
  revalidatePath("/history");
  redirect("/history");
}

export async function setMemberRoleAction(
  memberId: string,
  role: "owner" | "member",
) {
  const { family, isOwner } = await requireFamilyAccess();
  if (!isOwner) {
    return { error: "Only owners can change member roles." };
  }

  const member = await prisma.familyMember.findFirst({
    where: { id: memberId, familyId: family.id },
  });
  if (!member) return { error: "Member not found." };

  const isPrimary =
    Boolean(member.userId) && member.userId === family.ownerUserId;
  if (isPrimary) {
    return { error: "The primary owner’s role can’t be changed." };
  }

  if (role === "owner") {
    if (!member.userId) {
      return {
        error: "They need a linked login before they can become a co-owner.",
      };
    }
    if (member.retiredAt) {
      return { error: "Unretire them before making them a co-owner." };
    }
  }

  await prisma.familyMember.update({
    where: { id: member.id },
    data: { role },
  });

  revalidatePath("/members");
  revalidatePath(`/players/${member.id}`);
  revalidatePath("/settings");
  return { success: true };
}

/**
 * Leave the active group: retire the seat (history kept) and unlink the login.
 * Primary owners must transfer ownership first.
 */
export async function leaveGroupAction() {
  const { session, membership, isPrimaryOwner } = await requireFamilyAccess();

  if (isPrimaryOwner) {
    return {
      error:
        "Transfer primary ownership to a co-owner before leaving this group.",
    };
  }

  await prisma.familyMember.update({
    where: { id: membership.id },
    data: {
      role: "member",
      retiredAt: new Date(),
      userId: null,
    },
  });

  const remaining = await prisma.familyMember.findFirst({
    where: { userId: session.user.id, retiredAt: null },
    orderBy: { createdAt: "asc" },
  });

  const cookieStore = await cookies();
  if (remaining) {
    cookieStore.set(ACTIVE_FAMILY_COOKIE, remaining.familyId, {
      path: "/",
      sameSite: "lax",
    });
  } else {
    cookieStore.delete(ACTIVE_FAMILY_COOKIE);
  }

  revalidatePath("/", "layout");
  revalidatePath("/settings");
  revalidatePath("/members");
  redirect(remaining ? "/dashboard" : "/onboarding");
}

export async function transferPrimaryOwnershipAction(memberId: string) {
  const { family, isPrimaryOwner } = await requireFamilyAccess();
  if (!isPrimaryOwner) {
    return { error: "Only the primary owner can transfer ownership." };
  }

  const member = await prisma.familyMember.findFirst({
    where: { id: memberId, familyId: family.id },
  });
  if (!member) return { error: "Member not found." };
  if (!member.userId) {
    return { error: "That person needs a linked login to become primary owner." };
  }
  if (member.role !== "owner") {
    return { error: "Promote them to co-owner before transferring ownership." };
  }
  if (member.retiredAt) {
    return { error: "That member is retired." };
  }
  if (member.userId === family.ownerUserId) {
    return { error: "They’re already the primary owner." };
  }

  await prisma.$transaction([
    prisma.family.update({
      where: { id: family.id },
      data: { ownerUserId: member.userId },
    }),
    // Keep the previous primary as a co-owner.
    prisma.familyMember.updateMany({
      where: {
        familyId: family.id,
        userId: family.ownerUserId,
      },
      data: { role: "owner" },
    }),
  ]);

  revalidatePath("/", "layout");
  revalidatePath("/settings");
  revalidatePath("/members");
  revalidatePath(`/players/${member.id}`);
  return { success: true };
}

export async function createGameFormAction(formData: FormData) {
  const result = await createGameAction(formData);
  if (result?.error) {
    throw new Error(result.error);
  }
  if (result?.gameId) {
    redirect(`/games/${result.gameId}`);
  }
  redirect("/games");
}

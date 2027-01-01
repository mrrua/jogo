"use server";

import fs from "node:fs/promises";
import path from "node:path";
import { deleteGroup } from "@/lib/account";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { trySyncAchievements } from "@/lib/achievements";
import { ensureDataSubdir, resolveDataKey } from "@/lib/data-dir";
import { prisma } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";
import { INCLUDE_GUESTS_COOKIE } from "@/lib/guests";
import {
  ACTIVE_GROUP_COOKIE,
  getSession,
  requireGroupAccess,
  requireUser,
} from "@/lib/session";
import { sendInvite, type InviteOutcome } from "@/lib/invites";
import { loginForEmail } from "@/lib/member-login";
import { syncRatingsAfterSessionEdit } from "@/lib/game-ratings";
import {
  acceptInviteForUser,
  clearJoinTokenCookie,
  createInviteToken,
  inviteExpiresAt,
} from "@/lib/join";
import { findNameClash, nameTakenMessage, sameName } from "@/lib/member-names";
import {
  isOutcomeMode,
  isScoreMode,
  parseTypedNumber,
  resolveOutcomes,
  type OutcomeMode,
} from "@/lib/outcome";
import { SESSION_EDIT_GRACE_MS, canManageSession } from "@/lib/permissions";
import { AVATAR_COLORS, normalizeGameName } from "@/lib/utils";
import {
  addMemberSchema,
  createGroupSchema,
  createGameSchema,
  guestNameSchema,
  inviteMemberSchema,
  recordSessionSchema,
  renameGroupSchema,
  updateMemberSchema,
} from "@/lib/validations";

const HIGHLIGHT_MAX_BYTES = 5 * 1024 * 1024;
const HIGHLIGHT_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

async function saveHighlightImage(input: {
  groupId: string;
  sessionId: string;
  file: File;
}) {
  if (!HIGHLIGHT_TYPES.has(input.file.type)) {
    throw new Error("Highlight photo must be JPG, PNG, WebP, or GIF.");
  }
  if (input.file.size > HIGHLIGHT_MAX_BYTES) {
    throw new Error("Highlight photo must be under 5MB.");
  }
  const ext =
    input.file.type === "image/png"
      ? "png"
      : input.file.type === "image/webp"
        ? "webp"
        : input.file.type === "image/gif"
          ? "gif"
          : "jpg";
  const dir = await ensureDataSubdir("highlights", input.groupId);
  const filename = `${input.sessionId}.${ext}`;
  const absolute = path.join(/*turbopackIgnore: true*/ dir, filename);
  const buffer = Buffer.from(await input.file.arrayBuffer());
  await fs.writeFile(absolute, buffer);
  return path.join("highlights", input.groupId, filename);
}

/**
 * Save the photo picked while recording or editing a game. The game itself is
 * already saved, so a failure is reported back instead of thrown.
 */
async function attachHighlightPhoto(input: {
  groupId: string;
  sessionId: string;
  currentKey: string | null;
  formData: FormData;
}): Promise<boolean> {
  const image = input.formData.get("highlightImage");
  if (!(image instanceof File) || image.size === 0) return true;
  try {
    const key = await saveHighlightImage({
      groupId: input.groupId,
      sessionId: input.sessionId,
      file: image,
    });
    await prisma.gameSession.update({
      where: { id: input.sessionId },
      data: { highlightImageKey: key },
    });
    // Only once the new photo is in place, so a failed upload keeps the old one.
    if (input.currentKey && input.currentKey !== key) {
      await fs.unlink(resolveDataKey(input.currentKey)).catch(() => {});
    }
    return true;
  } catch (error) {
    console.error("[highlight-upload]", error);
    return false;
  }
}

/** A score or place that isn't a number is an error, never an empty value. */
function hasUnreadableNumber(formData: FormData) {
  const mode = String(formData.get("outcomeMode") ?? "");
  const prefix = isScoreMode(mode) ? "score_" : mode === "place" ? "placement_" : null;
  if (!prefix) return false;
  return formData
    .getAll("participantIds")
    .some((id) =>
      Number.isNaN(parseTypedNumber(String(formData.get(`${prefix}${id}`) ?? ""))),
    );
}

function parseSessionForm(formData: FormData, groupId: string) {
  const participantIds = formData.getAll("participantIds").map(String);
  const winnerIds = formData.getAll("winnerIds").map(String);
  // Back-compat single winner field
  const legacyWinner = formData.get("winnerId");
  if (legacyWinner && winnerIds.length === 0) {
    winnerIds.push(String(legacyWinner));
  }

  const participants = participantIds.map((id) => {
    const rawScore = formData.get(`score_${id}`);
    const rawPlace = formData.get(`placement_${id}`);
    const rawTeam = Number(formData.get(`team_${id}`));
    const score = parseTypedNumber(rawScore === null ? null : String(rawScore));
    const placement = parseTypedNumber(
      rawPlace === null ? null : String(rawPlace),
    );
    return {
      memberId: id,
      score: Number.isFinite(score as number) ? (score as number) : null,
      placement: Number.isFinite(placement as number)
        ? (placement as number)
        : null,
      team: Number.isInteger(rawTeam) && rawTeam >= 1 ? rawTeam : null,
    };
  });

  const rawWinningTeam = Number(formData.get("winningTeam"));
  const rawCoop = formData.get("coopResult");

  const modeRaw = formData.get("outcomeMode");
  const outcomeMode: OutcomeMode = isOutcomeMode(modeRaw)
    ? modeRaw
    : "winner";

  return recordSessionSchema.safeParse({
    groupId,
    gameId: formData.get("gameId"),
    playedAt: formData.get("playedAt"),
    notes: formData.get("notes") ?? "",
    outcomeMode,
    winnerIds,
    participants,
    highlightNote: formData.get("highlightNote") ?? "",
    winningTeam:
      Number.isInteger(rawWinningTeam) && rawWinningTeam >= 1
        ? rawWinningTeam
        : null,
    coopWon: rawCoop === "won" ? true : rawCoop === "lost" ? false : null,
  });
}

type ParsedSession = NonNullable<
  ReturnType<typeof parseSessionForm>["data"]
>;

function resolveParsedOutcomes(data: ParsedSession) {
  const scores: Record<string, number | null> = {};
  const placements: Record<string, number | null> = {};
  const teams: Record<string, number | null> = {};
  for (const p of data.participants) {
    scores[p.memberId] = p.score ?? null;
    placements[p.memberId] = p.placement ?? null;
    teams[p.memberId] = p.team ?? null;
  }
  return resolveOutcomes({
    mode: data.outcomeMode,
    participantIds: data.participants.map((p) => p.memberId),
    winnerIds: data.winnerIds,
    scores,
    placements,
    teams,
    winningTeam: data.winningTeam ?? null,
    coopWon: data.coopWon ?? null,
  });
}

function normalizeEmail(email?: string | null) {
  if (!email) return null;
  const trimmed = email.trim().toLowerCase();
  return trimmed.length === 0 ? null : trimmed;
}

/** The first thing wrong with a form, and the field it's about. */
function firstIssue(error: { issues: { message: string; path: PropertyKey[] }[] }) {
  const issue = error.issues[0];
  return {
    error: issue?.message ?? "Something in the form isn’t right.",
    field: issue?.path[0] == null ? undefined : String(issue.path[0]),
  };
}

// Devices are up to 14 hours ahead of UTC, and games are saved in local time.
const FUTURE_TOLERANCE_MS = 14.5 * 60 * 60 * 1000;

function isInFuture(playedAt: Date) {
  return playedAt.getTime() > Date.now() + FUTURE_TOLERANCE_MS;
}

export async function createGroupAction(formData: FormData) {
  const session = await requireUser();
  const parsed = createGroupSchema.safeParse({
    name: formData.get("name"),
    ownerDisplayName: formData.get("ownerDisplayName"),
  });

  if (!parsed.success) return firstIssue(parsed.error);

  const memberCount = await prisma.member.count({
    where: { userId: session.user.id },
  });

  const group = await prisma.group.create({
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
  cookieStore.set(ACTIVE_GROUP_COOKIE, group.id, {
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

export async function renameGroupAction(formData: FormData) {
  const session = await requireUser();
  const parsed = renameGroupSchema.safeParse({
    groupId: formData.get("groupId"),
    name: formData.get("name"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const membership = await prisma.member.findFirst({
    where: {
      groupId: parsed.data.groupId,
      userId: session.user.id,
    },
    include: { group: true },
  });
  if (!membership) {
    return { error: "Group not found." };
  }
  const isOwner =
    membership.role === "owner" ||
    membership.group.ownerUserId === session.user.id;
  if (!isOwner) {
    return { error: "Only the group owner can rename it." };
  }

  await prisma.group.update({
    where: { id: parsed.data.groupId },
    data: { name: parsed.data.name },
  });

  revalidatePath("/", "layout");
  revalidatePath("/settings");
  revalidatePath("/members");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function addMemberAction(formData: FormData) {
  const { session, group, isOwner } = await requireGroupAccess();
  if (!isOwner) {
    return { error: "Only the group owner can add members." };
  }

  const isGuest =
    formData.get("isGuest") === "1" || formData.get("isGuest") === "true";

  const parsed = addMemberSchema.safeParse({
    groupId: group.id,
    displayName: formData.get("displayName"),
    email: formData.get("email") ?? "",
    avatarColor: formData.get("avatarColor") ?? undefined,
    isGuest,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const email = normalizeEmail(parsed.data.email);
  let linkedUserId: string | null = null;
  if (email) {
    const login = await loginForEmail(group.id, email);
    if ("error" in login) return { error: login.error };
    linkedUserId = login.userId;
  }

  if (await findNameClash(group.id, parsed.data.displayName)) {
    return { error: nameTakenMessage(parsed.data.displayName) };
  }

  const memberCount = await prisma.member.count({
    where: { groupId: group.id },
  });

  await prisma.member.create({
    data: {
      groupId: group.id,
      displayName: parsed.data.displayName,
      email,
      userId: linkedUserId,
      role: "member",
      isGuest: parsed.data.isGuest ?? false,
      avatarColor:
        parsed.data.avatarColor ??
        AVATAR_COLORS[memberCount % AVATAR_COLORS.length],
    },
  });

  // What happened to the invite, so the form can say so.
  let invite: "none" | "linked" | InviteOutcome = "none";
  if (linkedUserId) invite = "linked";
  else if (email) {
    invite = await sendInvite({
      sender: session.user,
      group,
      memberName: parsed.data.displayName,
      to: email,
    });
  }

  revalidatePath("/members");
  revalidatePath("/play");
  revalidatePath("/dashboard");
  return { success: true, name: parsed.data.displayName, invite };
}

/**
 * Add a drop-in guest while recording a game. Anyone who can record may do
 * this; emails, invites and everything else about members stay with owners.
 */
export async function addGuestAction(name: string) {
  const { group } = await requireGroupAccess();
  const parsed = guestNameSchema.safeParse(name);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Type the guest’s name" };
  }

  const players = await prisma.member.findMany({
    where: { groupId: group.id, retiredAt: null },
    select: { id: true, displayName: true, avatarColor: true, isGuest: true },
  });
  const wanted = parsed.data.toLowerCase();
  const same = players.find((m) => m.displayName.trim().toLowerCase() === wanted);
  if (same && !same.isGuest) {
    return { error: `${same.displayName} is already in the group. Tap their name above.` };
  }
  // Already a guest, maybe from a try whose answer got lost: use that one.
  if (same) return { guest: same };
  if (await findNameClash(group.id, parsed.data)) {
    return { error: nameTakenMessage(parsed.data) };
  }

  const guest = await prisma.member.create({
    data: {
      groupId: group.id,
      displayName: parsed.data,
      role: "member",
      isGuest: true,
      avatarColor: AVATAR_COLORS[players.length % AVATAR_COLORS.length],
    },
    select: { id: true, displayName: true, avatarColor: true, isGuest: true },
  });

  revalidatePath("/members");
  revalidatePath("/play");
  revalidatePath("/dashboard");
  return { guest };
}

/** Send, or send again, the invite for someone already on the roster. */
export async function inviteMemberAction(memberId: string, address: string) {
  const { session, group, isOwner } = await requireGroupAccess();
  if (!isOwner) {
    return { error: "Only the group owner can invite members." };
  }

  const parsed = inviteMemberSchema.safeParse({ memberId, email: address });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }
  const email = parsed.data.email.toLowerCase();

  const member = await prisma.member.findFirst({
    where: { id: parsed.data.memberId, groupId: group.id },
  });
  if (!member) return { error: "Member not found." };
  if (member.userId) return { error: `${member.displayName} has already joined.` };
  if (member.retiredAt) {
    return { error: `Unretire ${member.displayName} before inviting them.` };
  }

  const login = await loginForEmail(group.id, email, member.id);
  if ("error" in login) return { error: login.error };
  const linkedUserId = login.userId;
  // They may have joined since we looked: never replace a linked login.
  const saved = await prisma.member.updateMany({
    where: { id: member.id, userId: null, retiredAt: null },
    data: { email, userId: linkedUserId },
  });
  if (saved.count === 0) {
    return { error: "This member just changed. Reload the page and try again." };
  }

  const invite = linkedUserId
    ? "linked"
    : await sendInvite({
        sender: session.user,
        group,
        memberName: member.displayName,
        to: email,
      });

  revalidatePath("/members");
  revalidatePath(`/players/${member.id}`);
  return { invite, email };
}

export async function updateMemberAction(formData: FormData) {
  const { group, isOwner } = await requireGroupAccess();
  if (!isOwner) {
    return { error: "Only the group owner can edit members." };
  }

  const isGuestRaw = formData.get("isGuest");
  const parsed = updateMemberSchema.safeParse({
    memberId: formData.get("memberId"),
    displayName: formData.get("displayName"),
    email: formData.get("email") ?? "",
    avatarColor: formData.get("avatarColor") ?? undefined,
    isGuest:
      isGuestRaw === null
        ? undefined
        : isGuestRaw === "1" || isGuestRaw === "true",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const member = await prisma.member.findFirst({
    where: { id: parsed.data.memberId, groupId: group.id },
  });
  if (!member) return { error: "Member not found." };

  // Only a changed name is checked, so older duplicates can still be edited.
  if (
    !sameName(member.displayName, parsed.data.displayName) &&
    (await findNameClash(group.id, parsed.data.displayName, member.id))
  ) {
    return { error: nameTakenMessage(parsed.data.displayName) };
  }

  const email = normalizeEmail(parsed.data.email);
  let linkedUserId = member.userId;
  if (email !== member.email) {
    linkedUserId = null;
    if (email) {
      const login = await loginForEmail(group.id, email, member.id);
      if ("error" in login) return { error: login.error };
      linkedUserId = login.userId;
    }
  }

  // Keep owner account linked
  if (member.role === "owner") {
    linkedUserId = member.userId;
  }

  await prisma.member.update({
    where: { id: member.id },
    data: {
      displayName: parsed.data.displayName,
      email: member.role === "owner" ? member.email : email,
      userId: linkedUserId,
      avatarColor: parsed.data.avatarColor ?? member.avatarColor,
      ...(parsed.data.isGuest === undefined
        ? {}
        : { isGuest: member.role === "owner" ? false : parsed.data.isGuest }),
    },
  });

  revalidatePath("/members");
  revalidatePath(`/players/${member.id}`);
  revalidatePath("/play");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function retireMemberAction(memberId: string) {
  const { group, isOwner } = await requireGroupAccess();
  if (!isOwner) {
    return { error: "Only the group owner can retire members." };
  }

  const member = await prisma.member.findFirst({
    where: { id: memberId, groupId: group.id },
  });
  if (!member) return { error: "Member not found." };
  if (member.role === "owner") {
    return { error: "The group owner can’t be retired." };
  }

  await prisma.member.update({
    where: { id: member.id },
    data: { retiredAt: new Date() },
  });

  revalidatePath("/members");
  revalidatePath(`/players/${member.id}`);
  revalidatePath("/play");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function unretireMemberAction(memberId: string) {
  const { group, isOwner } = await requireGroupAccess();
  if (!isOwner) {
    return { error: "Only the group owner can unretire members." };
  }

  const member = await prisma.member.findFirst({
    where: { id: memberId, groupId: group.id },
  });
  if (!member) return { error: "Member not found." };

  await prisma.member.update({
    where: { id: member.id },
    data: { retiredAt: null },
  });

  revalidatePath("/members");
  revalidatePath(`/players/${member.id}`);
  revalidatePath("/play");
  revalidatePath("/dashboard");
  return { success: true };
}

/**
 * End someone's access: unlink their login and retire them, keeping their
 * results. Their email goes too, because it would link them again, and so does
 * the group's join link, which would let them back in.
 */
export async function removeAccessAction(memberId: string) {
  const { group, isOwner } = await requireGroupAccess();
  if (!isOwner) {
    return { error: "Only the group owner can remove someone’s access." };
  }

  const member = await prisma.member.findFirst({
    where: { id: memberId, groupId: group.id },
  });
  if (!member) return { error: "Member not found." };
  if (member.role === "owner" || (member.userId && member.userId === group.ownerUserId)) {
    return { error: "Remove their co-owner status first." };
  }

  await prisma.$transaction([
    prisma.member.update({
      where: { id: member.id },
      data: {
        userId: null,
        email: null,
        retiredAt: member.retiredAt ?? new Date(),
        // They could no longer turn their public card off themselves.
        publicProfile: false,
        publicUsername: null,
      },
    }),
    prisma.groupInviteLink.updateMany({
      where: { groupId: group.id, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);

  revalidatePath("/", "layout");
  return { success: true };
}

/** Turn the guests from one game into regular members of the group. */
export async function keepGuestsAction(sessionId: string) {
  const { group, isOwner } = await requireGroupAccess();
  if (!isOwner) {
    return { error: "Only the group owner can add members." };
  }
  await prisma.member.updateMany({
    where: {
      groupId: group.id,
      isGuest: true,
      retiredAt: null,
      sessionPlayers: { some: { sessionId } },
    },
    data: { isGuest: false },
  });
  revalidatePath("/", "layout");
  return { success: true };
}

export async function deleteMemberAction(memberId: string) {
  const { group, isOwner } = await requireGroupAccess();
  if (!isOwner) {
    return { error: "Only the group owner can remove members." };
  }

  const member = await prisma.member.findFirst({
    where: { id: memberId, groupId: group.id },
  });
  if (!member) return { error: "Member not found." };
  if (member.role === "owner") {
    return { error: "The group owner can’t be removed." };
  }

  const gamesPlayed = await prisma.gameSessionPlayer.count({
    where: { memberId: member.id },
  });
  if (gamesPlayed > 0) {
    return {
      error: "They’ve played games already — retire them instead of removing.",
    };
  }

  await prisma.member.delete({ where: { id: member.id } });

  revalidatePath("/members");
  revalidatePath("/play");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function createJoinLinkAction() {
  const { session, group, isOwner } = await requireGroupAccess();
  if (!isOwner) {
    return { error: "Only the group owner can create join links." };
  }

  await prisma.groupInviteLink.updateMany({
    where: { groupId: group.id, revokedAt: null },
    data: { revokedAt: new Date() },
  });

  const link = await prisma.groupInviteLink.create({
    data: {
      groupId: group.id,
      token: createInviteToken(),
      createdByUserId: session.user.id,
      expiresAt: inviteExpiresAt(),
    },
  });

  revalidatePath("/members");
  return { success: true, token: link.token };
}

export async function revokeJoinLinkAction() {
  const { group, isOwner } = await requireGroupAccess();
  if (!isOwner) {
    return { error: "Only the group owner can revoke join links." };
  }

  await prisma.groupInviteLink.updateMany({
    where: { groupId: group.id, revokedAt: null },
    data: { revokedAt: new Date() },
  });

  revalidatePath("/members");
  return { success: true };
}

export async function acceptJoinInviteAction(
  token: string,
  choice: { claimMemberId?: string; displayName?: string } = {},
): Promise<{ error: string }> {
  const session = await requireUser();
  const result = await acceptInviteForUser({
    token,
    userId: session.user.id,
    userName: session.user.name,
    userEmail: session.user.email,
    userEmailVerified: session.user.emailVerified,
    claimMemberId: choice.claimMemberId,
    displayName: choice.displayName,
  });
  if (result.error) return { error: result.error };

  revalidatePath("/", "layout");
  revalidatePath("/members");
  revalidatePath("/dashboard");
  revalidatePath("/settings");
  redirect("/dashboard");
}

/** "Not now": forget the invite, so it doesn't keep coming back. */
export async function declineJoinInviteAction() {
  await clearJoinTokenCookie();
  redirect("/dashboard");
}

export async function setActiveGroupAction(
  groupId: string,
  next?: "/settings",
): Promise<{ error: string }> {
  const session = await requireUser();
  const membership = await prisma.member.findFirst({
    where: { groupId, userId: session.user.id },
  });
  if (!membership) {
    return { error: "You’re no longer a member of that group." };
  }

  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_GROUP_COOKIE, groupId, {
    path: "/",
    sameSite: "lax",
  });

  revalidatePath("/", "layout");
  revalidatePath("/settings");
  redirect(next === "/settings" ? "/settings" : "/dashboard");
}

export type CreateGameResult =
  | { error: string; field?: string }
  | {
      error?: undefined;
      success: true;
      gameId: string;
      game: { id: string; name: string; category: string };
    };

export async function createGameAction(
  formData: FormData,
): Promise<CreateGameResult> {
  const { group } = await requireGroupAccess();

  const parsed = createGameSchema.safeParse({
    name: formData.get("name"),
    category: formData.get("category"),
    description: formData.get("description") ?? "",
    minPlayers: formData.get("minPlayers") || null,
    maxPlayers: formData.get("maxPlayers") || null,
  });

  if (!parsed.success) return firstIssue(parsed.error);

  const nameNormalized = normalizeGameName(parsed.data.name);
  const existing = await prisma.game.findUnique({
    where: { nameNormalized },
  });
  if (existing) {
    // Same name already in the catalog (maybe added by another group, so not
    // in this group's list yet): use it rather than refusing.
    return {
      success: true,
      gameId: existing.id,
      game: { id: existing.id, name: existing.name, category: existing.category },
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
      ownerGroupId: group.id,
    },
  });

  revalidatePath("/games");
  revalidatePath("/play");
  return {
    success: true,
    gameId: game.id,
    game: { id: game.id, name: game.name, category: game.category },
  };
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

export type SaveGameResult =
  | { error: string }
  | {
      error?: undefined;
      sessionId: string;
      /** The game was saved but its photo wasn't. */
      photoFailed: boolean;
      /** An earlier attempt with the same form had already saved this game. */
      alreadySaved: boolean;
    };

/**
 * Record a game. The form sends the same clientRequestId with every attempt,
 * so retrying after a lost response returns the saved game.
 */
export async function recordSessionAction(
  formData: FormData,
): Promise<SaveGameResult> {
  const { session, group } = await requireGroupAccess();

  const rawRequestId = String(formData.get("clientRequestId") ?? "");
  let clientRequestId = /^[\w-]{16,64}$/.test(rawRequestId)
    ? rawRequestId
    : null;

  async function findEarlierAttempt(): Promise<SaveGameResult | null> {
    if (!clientRequestId) return null;
    const earlier = await prisma.gameSession.findFirst({
      where: {
        groupId: group.id,
        clientRequestId,
        createdByUserId: session.user.id,
      },
      select: { id: true, gameId: true, highlightImageKey: true },
    });
    if (!earlier) return null;
    if (earlier.gameId !== String(formData.get("gameId") ?? "")) {
      // The form was reused for a different game after the first one saved.
      clientRequestId = null;
      return null;
    }
    // The first attempt may have stopped before its photo was stored.
    const photoSaved =
      earlier.highlightImageKey != null ||
      (await attachHighlightPhoto({
        groupId: group.id,
        sessionId: earlier.id,
        currentKey: null,
        formData,
      }));
    return {
      sessionId: earlier.id,
      photoFailed: !photoSaved,
      alreadySaved: true,
    };
  }

  const earlier = await findEarlierAttempt();
  if (earlier) return earlier;

  if (hasUnreadableNumber(formData)) {
    return { error: "One of the numbers can’t be read. Check them and try again." };
  }

  const parsed = parseSessionForm(formData, group.id);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const outcomes = resolveParsedOutcomes(parsed.data);
  if (outcomes.error) return { error: outcomes.error };

  const [game, members] = await Promise.all([
    prisma.game.findUnique({ where: { id: parsed.data.gameId } }),
    prisma.member.findMany({
      where: {
        groupId: group.id,
        id: { in: parsed.data.participants.map((p) => p.memberId) },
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
  if (isInFuture(playedAt)) {
    return { error: "That date is in the future. Set when you played." };
  }

  const data: Prisma.GameSessionUncheckedCreateInput = {
    groupId: group.id,
    gameId: game.id,
    gameNameSnapshot: game.name,
    playedAt,
    notes: parsed.data.notes || null,
    outcomeMode: parsed.data.outcomeMode,
    highlightNote: parsed.data.highlightNote || null,
    createdByUserId: session.user.id,
    clientRequestId,
    // Not before Undo has passed, so an undone game emails no one.
    ratingEmailsAt: new Date(Date.now() + SESSION_EDIT_GRACE_MS),
    players: {
      create: parsed.data.participants.map((p) => ({
        memberId: p.memberId,
        memberNameSnapshot: memberMap.get(p.memberId)!.displayName,
        score: p.score ?? null,
        isWinner: outcomes.winners.has(p.memberId),
        placement: outcomes.placementById[p.memberId] ?? null,
        team: parsed.data.outcomeMode === "team" ? (p.team ?? null) : null,
      })),
    },
  };

  let created: { id: string };
  try {
    created = await prisma.gameSession.create({ data, select: { id: true } });
  } catch (error) {
    // Two attempts arrived together and the other one won.
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      const other = await findEarlierAttempt();
      if (other) return other;
    }
    throw error;
  }

  // The game is saved: nothing past here may make the save look failed.
  const photoSaved = await attachHighlightPhoto({
    groupId: group.id,
    sessionId: created.id,
    currentKey: null,
    formData,
  });

  await trySyncAchievements(group.id);

  revalidatePath("/dashboard");
  revalidatePath("/history");
  revalidatePath("/play");
  revalidatePath("/reports");
  return { sessionId: created.id, photoFailed: !photoSaved, alreadySaved: false };
}

export async function updateSessionAction(
  sessionId: string,
  formData: FormData,
): Promise<SaveGameResult> {
  const { session, group, isOwner } = await requireGroupAccess();

  const existing = await prisma.gameSession.findFirst({
    where: { id: sessionId, groupId: group.id },
  });
  if (!existing) return { error: "Game not found." };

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

  if (hasUnreadableNumber(formData)) {
    return { error: "One of the numbers can’t be read. Check them and try again." };
  }

  const parsed = parseSessionForm(formData, group.id);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const outcomes = resolveParsedOutcomes(parsed.data);
  if (outcomes.error) return { error: outcomes.error };

  const [game, members] = await Promise.all([
    prisma.game.findUnique({ where: { id: parsed.data.gameId } }),
    prisma.member.findMany({
      where: {
        groupId: group.id,
        id: { in: parsed.data.participants.map((p) => p.memberId) },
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
  // An old future date can stay, so the rest of that game can still be fixed.
  if (isInFuture(playedAt) && playedAt.getTime() !== existing.playedAt.getTime()) {
    return { error: "That date is in the future. Set when you played." };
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
        outcomeMode: parsed.data.outcomeMode,
        highlightNote: parsed.data.highlightNote || null,
        players: {
          create: parsed.data.participants.map((p) => ({
            memberId: p.memberId,
            memberNameSnapshot: memberMap.get(p.memberId)!.displayName,
            score: p.score ?? null,
            isWinner: outcomes.winners.has(p.memberId),
            placement: outcomes.placementById[p.memberId] ?? null,
            team: parsed.data.outcomeMode === "team" ? (p.team ?? null) : null,
          })),
        },
      },
    }),
  ]);

  const photoSaved = await attachHighlightPhoto({
    groupId: group.id,
    sessionId,
    currentKey: existing.highlightImageKey,
    formData,
  });

  await trySyncAchievements(group.id);
  await syncRatingsAfterSessionEdit(sessionId);

  revalidatePath("/dashboard");
  revalidatePath("/history");
  revalidatePath(`/history/${sessionId}`);
  revalidatePath("/reports");
  return { sessionId, photoFailed: !photoSaved, alreadySaved: false };
}

export async function setIncludeGuestsAction(include: boolean) {
  await requireGroupAccess();
  const jar = await cookies();
  jar.set(INCLUDE_GUESTS_COOKIE, include ? "1" : "0", {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });
  revalidatePath("/dashboard");
  revalidatePath("/reports");
  revalidatePath("/members");
}

export async function updateSessionHighlightAction(
  sessionId: string,
  formData: FormData,
) {
  const { session, group, isOwner } = await requireGroupAccess();
  const existing = await prisma.gameSession.findFirst({
    where: { id: sessionId, groupId: group.id },
  });
  if (!existing) return { error: "Game not found." };
  if (
    !canManageSession({
      isOwner,
      userId: session.user.id,
      createdByUserId: existing.createdByUserId,
      createdAt: existing.createdAt,
    })
  ) {
    return { error: "You can’t edit this highlight." };
  }

  const note = String(formData.get("highlightNote") ?? "").trim().slice(0, 2000);
  const removeImage = formData.get("removeImage") === "1";
  let highlightImageKey = existing.highlightImageKey;

  if (removeImage && highlightImageKey) {
    try {
      await fs.unlink(resolveDataKey(highlightImageKey));
    } catch {
      /* ignore */
    }
    highlightImageKey = null;
  }

  const image = formData.get("highlightImage");
  if (image instanceof File && image.size > 0) {
    const previousKey = highlightImageKey;
    try {
      highlightImageKey = await saveHighlightImage({
        groupId: group.id,
        sessionId,
        file: image,
      });
      if (previousKey && previousKey !== highlightImageKey) {
        await fs.unlink(resolveDataKey(previousKey)).catch(() => {});
      }
    } catch (error) {
      return {
        error:
          error instanceof Error ? error.message : "Could not save photo.",
      };
    }
  }

  await prisma.gameSession.update({
    where: { id: sessionId },
    data: {
      highlightNote: note || null,
      highlightImageKey,
    },
  });

  revalidatePath(`/history/${sessionId}`);
  revalidatePath("/history");
  return { success: true };
}

async function deleteSessionInternal(sessionId: string) {
  const { session, group, isOwner } = await requireGroupAccess();

  const existing = await prisma.gameSession.findFirst({
    where: { id: sessionId, groupId: group.id },
  });
  if (!existing) {
    return { error: "This game has already been deleted." };
  }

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
        "It’s been more than 15 minutes, so only a group owner can delete this game now.",
    };
  }

  await prisma.gameSession.delete({ where: { id: sessionId } });
  // Only once the game is gone, so a failed delete keeps its photo.
  if (existing.highlightImageKey) {
    try {
      await fs.unlink(resolveDataKey(existing.highlightImageKey));
    } catch {
      /* ignore */
    }
  }
  await trySyncAchievements(group.id);
  revalidatePath("/dashboard");
  revalidatePath("/history");
  revalidatePath("/reports");
  revalidatePath("/play");
  return { success: true as const };
}

export async function deleteSessionAction(
  sessionId: string,
): Promise<{ error: string }> {
  const result = await deleteSessionInternal(sessionId);
  if (result.error !== undefined) return { error: result.error };
  redirect("/history");
}

/** Soft undo after recording — no redirect. */
export async function undoRecordedSessionAction(sessionId: string) {
  const { group } = await requireGroupAccess();
  const recent = await prisma.gameSession.findFirst({
    where: {
      id: sessionId,
      groupId: group.id,
      createdAt: { gte: new Date(Date.now() - SESSION_EDIT_GRACE_MS) },
    },
    select: { id: true },
  });
  if (!recent) {
    return { error: "It’s too late to undo this game. A group owner can still delete it." };
  }
  return deleteSessionInternal(sessionId);
}

export async function setMemberRoleAction(
  memberId: string,
  role: "owner" | "member",
) {
  const { group, isOwner } = await requireGroupAccess();
  if (!isOwner) {
    return { error: "Only owners can change member roles." };
  }

  const member = await prisma.member.findFirst({
    where: { id: memberId, groupId: group.id },
  });
  if (!member) return { error: "Member not found." };

  const isPrimary =
    Boolean(member.userId) && member.userId === group.ownerUserId;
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

  await prisma.member.update({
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
  const { session, membership, isPrimaryOwner } = await requireGroupAccess();

  if (isPrimaryOwner) {
    return {
      error:
        "Transfer primary ownership to a co-owner before leaving this group.",
    };
  }

  await prisma.member.update({
    where: { id: membership.id },
    data: {
      role: "member",
      retiredAt: new Date(),
      userId: null,
    },
  });

  const remaining = await prisma.member.findFirst({
    where: { userId: session.user.id, retiredAt: null },
    orderBy: { createdAt: "asc" },
  });

  const cookieStore = await cookies();
  if (remaining) {
    cookieStore.set(ACTIVE_GROUP_COOKIE, remaining.groupId, {
      path: "/",
      sameSite: "lax",
    });
  } else {
    cookieStore.delete(ACTIVE_GROUP_COOKIE);
  }

  revalidatePath("/", "layout");
  revalidatePath("/settings");
  revalidatePath("/members");
  redirect(remaining ? "/dashboard" : "/onboarding");
}

/** Permanently delete the active group. Its primary owner only. */
export async function deleteGroupAction(confirmName: string): Promise<{ error: string }> {
  const { group, isPrimaryOwner } = await requireGroupAccess();
  if (!isPrimaryOwner) {
    return { error: "Only the primary owner can delete the group." };
  }
  // The name also guards against the active group having changed in another tab.
  if (confirmName.trim() !== group.name.trim()) {
    return { error: "That isn’t the group’s name. Type it exactly as shown." };
  }

  await deleteGroup(group.id);
  (await cookies()).delete(ACTIVE_GROUP_COOKIE);
  revalidatePath("/", "layout");
  redirect("/dashboard");
}

export async function transferPrimaryOwnershipAction(memberId: string) {
  const { group, isPrimaryOwner } = await requireGroupAccess();
  if (!isPrimaryOwner) {
    return { error: "Only the primary owner can transfer ownership." };
  }

  const member = await prisma.member.findFirst({
    where: { id: memberId, groupId: group.id },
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
  if (member.userId === group.ownerUserId) {
    return { error: "They’re already the primary owner." };
  }

  await prisma.$transaction([
    prisma.group.update({
      where: { id: group.id },
      data: { ownerUserId: member.userId },
    }),
    // Keep the previous primary as a co-owner.
    prisma.member.updateMany({
      where: {
        groupId: group.id,
        userId: group.ownerUserId,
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
  if (result.error !== undefined) return { error: result.error, field: result.field };
  redirect(`/games/${result.gameId}`);
}

"use server";

import { findNameClash, nameTakenMessage, sameName } from "@/lib/member-names";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { deleteUserAccount, getAccountDeletionImpact } from "@/lib/account";
import { isAdminEmail, logAdminAction, requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/db";
import { unlinkGameFromBgg } from "@/lib/game-bgg";
import { normalizeGameName } from "@/lib/utils";
import { createGameSchema } from "@/lib/validations";

type Result = { error?: string; success?: string };

const NAME_MAX = 80;

function cleanName(value: FormDataEntryValue | null, max = NAME_MAX) {
  const name = String(value ?? "").trim();
  if (name.length < 1) return { error: "Type a name." } as const;
  if (name.length > max) return { error: `Names can be up to ${max} characters.` } as const;
  return { name } as const;
}

// --- Accounts ---------------------------------------------------------------

async function findUser(userId: string) {
  return prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true, bannedAt: true },
  });
}

/** Admins can't act on themselves or other admins from the website. */
function protectedAccount(
  admin: { id: string },
  user: { id: string; email: string },
) {
  if (user.id === admin.id) return "You can't do that to your own account.";
  if (isAdminEmail(user.email)) return "That account is an admin. Remove it from ADMIN_EMAILS first.";
  return null;
}

/** Suspend an account: it's signed out everywhere and can't sign in again. */
export async function banUserAction(userId: string, formData: FormData): Promise<Result> {
  const admin = await requireAdmin();
  const user = await findUser(userId);
  if (!user) return { error: "Account not found." };
  const problem = protectedAccount(admin, user);
  if (problem) return { error: problem };
  if (user.bannedAt) return { error: "This account is already suspended." };

  const reason = String(formData.get("reason") ?? "").trim().slice(0, 200) || null;
  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: { bannedAt: new Date(), bannedReason: reason },
    });
    await tx.session.deleteMany({ where: { userId: user.id } });
    await logAdminAction(
      admin,
      {
        action: "user.ban",
        targetType: "user",
        targetId: user.id,
        targetLabel: user.email,
        detail: reason,
      },
      tx,
    );
  });
  revalidatePath(`/admin/users/${user.id}`);
  revalidatePath("/admin/users");
  return { success: "Suspended and signed out everywhere." };
}

export async function unbanUserAction(userId: string): Promise<Result> {
  const admin = await requireAdmin();
  const user = await findUser(userId);
  if (!user) return { error: "Account not found." };
  if (!user.bannedAt) return { error: "This account isn't suspended." };
  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: { bannedAt: null, bannedReason: null },
    });
    await logAdminAction(
      admin,
      { action: "user.unban", targetType: "user", targetId: user.id, targetLabel: user.email },
      tx,
    );
  });
  revalidatePath(`/admin/users/${user.id}`);
  revalidatePath("/admin/users");
  return { success: "Suspension lifted. They can sign in again." };
}

export async function signOutUserAction(userId: string): Promise<Result> {
  const admin = await requireAdmin();
  const user = await findUser(userId);
  if (!user) return { error: "Account not found." };
  if (user.id === admin.id) return { error: "Sign yourself out from Settings instead." };
  const { count } = await prisma.session.deleteMany({ where: { userId: user.id } });
  await logAdminAction(admin, {
    action: "user.signout",
    targetType: "user",
    targetId: user.id,
    targetLabel: user.email,
    detail: `${count} session${count === 1 ? "" : "s"}`,
  });
  revalidatePath(`/admin/users/${user.id}`);
  return {
    success: count === 0 ? "They weren't signed in anywhere." : "Signed out everywhere.",
  };
}

export async function renameUserAction(userId: string, formData: FormData): Promise<Result> {
  const admin = await requireAdmin();
  const user = await findUser(userId);
  if (!user) return { error: "Account not found." };
  const parsed = cleanName(formData.get("name"), 60);
  if ("error" in parsed) return { error: parsed.error };
  if (parsed.name === user.name) return { success: "Saved." };
  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: user.id }, data: { name: parsed.name } });
    await logAdminAction(
      admin,
      {
        action: "user.rename",
        targetType: "user",
        targetId: user.id,
        targetLabel: user.email,
        detail: `${user.name} → ${parsed.name}`,
      },
      tx,
    );
  });
  revalidatePath(`/admin/users/${user.id}`);
  return { success: "Saved." };
}

/**
 * Delete an account with the same rules as deleting your own: blocked while
 * they're primary owner of a group other people use (transfer it first).
 */
export async function deleteUserAdminAction(
  userId: string,
  formData: FormData,
): Promise<Result> {
  const admin = await requireAdmin();
  const user = await findUser(userId);
  if (!user) return { error: "Account not found." };
  const problem = protectedAccount(admin, user);
  if (problem) return { error: problem };
  const typed = String(formData.get("confirm") ?? "").trim().toLowerCase();
  if (typed !== user.email.toLowerCase()) {
    return { error: "Type the account's email to confirm." };
  }

  const { blocking, deletedGroups } = await getAccountDeletionImpact(user.id);
  if (blocking.length > 0) {
    return {
      error: `They're primary owner of ${blocking.map((g) => g.name).join(", ")}. Transfer ownership first.`,
    };
  }

  await deleteUserAccount(
    user.id,
    deletedGroups.map((g) => g.id),
    (tx) =>
      logAdminAction(
        admin,
        {
          action: "user.delete",
          targetType: "user",
          targetId: user.id,
          targetLabel: user.email,
          detail:
            deletedGroups.length > 0
              ? `Also deleted ${deletedGroups.map((g) => g.name).join(", ")}`
              : null,
        },
        tx,
      ),
  );
  revalidatePath("/admin/users");
  revalidatePath("/admin");
  redirect("/admin/users?deleted=1");
}

// --- Players and public cards -----------------------------------------------

async function findMember(memberId: string) {
  return prisma.member.findUnique({
    where: { id: memberId },
    select: {
      id: true,
      userId: true,
      displayName: true,
      publicUsername: true,
      publicHiddenAt: true,
      group: { select: { name: true } },
    },
  });
}

function memberLabel(m: { displayName: string; group: { name: string } }) {
  return `${m.displayName} (${m.group.name})`;
}

function revalidateMember(m: { id: string; userId: string | null; publicUsername: string | null }) {
  if (m.userId) revalidatePath(`/admin/users/${m.userId}`);
  revalidatePath(`/players/${m.id}`);
  if (m.publicUsername) revalidatePath(`/u/${m.publicUsername}`);
}

/** Take a public card down. The player can't turn it back on until allowed. */
export async function hideCardAction(memberId: string): Promise<Result> {
  const admin = await requireAdmin();
  const member = await findMember(memberId);
  if (!member) return { error: "Player not found." };
  if (member.publicHiddenAt) return { error: "That card is already down." };
  await prisma.$transaction(async (tx) => {
    await tx.member.update({
      where: { id: member.id },
      data: { publicHiddenAt: new Date(), publicProfile: false },
    });
    await logAdminAction(
      admin,
      {
        action: "member.hide-card",
        targetType: "member",
        targetId: member.id,
        targetLabel: memberLabel(member),
        detail: member.publicUsername ? `@${member.publicUsername}` : null,
      },
      tx,
    );
  });
  revalidateMember(member);
  return { success: "Card taken down." };
}

/** Let the player share their card again. It stays off until they turn it on. */
export async function unhideCardAction(memberId: string): Promise<Result> {
  const admin = await requireAdmin();
  const member = await findMember(memberId);
  if (!member) return { error: "Player not found." };
  if (!member.publicHiddenAt) return { error: "That card isn't taken down." };
  await prisma.$transaction(async (tx) => {
    await tx.member.update({ where: { id: member.id }, data: { publicHiddenAt: null } });
    await logAdminAction(
      admin,
      {
        action: "member.unhide-card",
        targetType: "member",
        targetId: member.id,
        targetLabel: memberLabel(member),
      },
      tx,
    );
  });
  revalidateMember(member);
  return { success: "They can share their card again." };
}

/** Free up an offensive username. The card goes off until they pick a new one. */
export async function resetUsernameAction(memberId: string): Promise<Result> {
  const admin = await requireAdmin();
  const member = await findMember(memberId);
  if (!member) return { error: "Player not found." };
  if (!member.publicUsername) return { error: "They don't have a username." };
  await prisma.$transaction(async (tx) => {
    await tx.member.update({
      where: { id: member.id },
      data: { publicUsername: null, publicProfile: false },
    });
    await logAdminAction(
      admin,
      {
        action: "member.reset-username",
        targetType: "member",
        targetId: member.id,
        targetLabel: memberLabel(member),
        detail: `@${member.publicUsername}`,
      },
      tx,
    );
  });
  revalidateMember(member);
  return { success: `Cleared @${member.publicUsername}.` };
}

export async function renameMemberAction(memberId: string, formData: FormData): Promise<Result> {
  const admin = await requireAdmin();
  const member = await findMember(memberId);
  if (!member) return { error: "Player not found." };
  const parsed = cleanName(formData.get("name"));
  if ("error" in parsed) return { error: parsed.error };
  if (parsed.name === member.displayName) return { success: "Saved." };
  const seat = await prisma.member.findUniqueOrThrow({
    where: { id: member.id },
    select: { groupId: true },
  });
  if (!sameName(member.displayName, parsed.name) && (await findNameClash(seat.groupId, parsed.name, member.id))) {
    return { error: nameTakenMessage(parsed.name) };
  }
  await prisma.$transaction(async (tx) => {
    await tx.member.update({ where: { id: member.id }, data: { displayName: parsed.name } });
    await logAdminAction(
      admin,
      {
        action: "member.rename",
        targetType: "member",
        targetId: member.id,
        targetLabel: memberLabel(member),
        detail: `${member.displayName} → ${parsed.name}`,
      },
      tx,
    );
  });
  revalidateMember(member);
  return { success: "Saved." };
}

// --- Games ------------------------------------------------------------------

function revalidateGames(...gameIds: string[]) {
  revalidatePath("/admin/games");
  revalidatePath("/games");
  revalidatePath("/play");
  revalidatePath("/history");
  revalidatePath("/dashboard");
  revalidatePath("/reports");
  for (const id of gameIds) {
    revalidatePath(`/admin/games/${id}`);
    revalidatePath(`/games/${id}`);
  }
}

/** Edit any game in the catalog, whichever group added it. */
export async function updateGameAdminAction(
  gameId: string,
  formData: FormData,
): Promise<Result> {
  const admin = await requireAdmin();
  const game = await prisma.game.findUnique({ where: { id: gameId } });
  if (!game) return { error: "Game not found." };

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

  const name = parsed.data.name.trim();
  const nameNormalized = normalizeGameName(name);
  if (nameNormalized !== game.nameNormalized) {
    const clash = await prisma.game.findUnique({ where: { nameNormalized } });
    if (clash && clash.id !== game.id) {
      return {
        error: `“${clash.name}” is already in the catalog. If it's the same game, merge into it instead.`,
      };
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.game.update({
      where: { id: game.id },
      data: {
        name,
        nameNormalized,
        category: parsed.data.category,
        description: parsed.data.description || null,
        minPlayers: parsed.data.minPlayers ?? null,
        maxPlayers: parsed.data.maxPlayers ?? null,
      },
    });
    // A rename is a correction: past games show the new name too.
    if (name !== game.name) {
      await tx.gameSession.updateMany({
        where: { gameId: game.id },
        data: { gameNameSnapshot: name },
      });
    }
    await logAdminAction(
      admin,
      {
        action: "game.edit",
        targetType: "game",
        targetId: game.id,
        targetLabel: name,
        detail: name !== game.name ? `Renamed from ${game.name}` : null,
      },
      tx,
    );
  });

  revalidateGames(game.id);
  return { success: "Saved." };
}

/**
 * Merge a game into another for every group: all plays and ratings move to
 * the target, empty details on the target are filled in, and the source is
 * deleted.
 */
export async function mergeGameAdminAction(
  sourceId: string,
  targetId: string,
): Promise<Result> {
  const admin = await requireAdmin();
  if (!targetId || sourceId === targetId) {
    return { error: "Pick a different game to merge into." };
  }
  const [source, target] = await Promise.all([
    prisma.game.findUnique({ where: { id: sourceId } }),
    prisma.game.findUnique({ where: { id: targetId } }),
  ]);
  if (!source || !target) return { error: "Game not found." };

  const moved = await prisma.$transaction(async (tx) => {
    const { count } = await tx.gameSession.updateMany({
      where: { gameId: source.id },
      data: { gameId: target.id, gameNameSnapshot: target.name },
    });
    await tx.gameRating.updateMany({
      where: { gameId: source.id },
      data: { gameId: target.id },
    });
    await tx.game.update({
      where: { id: target.id },
      data: {
        description: target.description ?? source.description,
        imageUrl: target.imageUrl ?? source.imageUrl,
        minPlayers: target.minPlayers ?? source.minPlayers,
        maxPlayers: target.maxPlayers ?? source.maxPlayers,
        ownerGroupId: target.ownerGroupId ?? source.ownerGroupId,
      },
    });
    await tx.game.delete({ where: { id: source.id } });
    await logAdminAction(
      admin,
      {
        action: "game.merge",
        targetType: "game",
        targetId: target.id,
        targetLabel: target.name,
        detail: `Merged ${source.name} into it (${count} play${count === 1 ? "" : "s"} moved)`,
      },
      tx,
    );
    return count;
  });

  revalidateGames(source.id, target.id);
  redirect(`/admin/games/${target.id}?merged=${moved}`);
}

/** Delete a game nobody has played. Games with plays are merged instead. */
export async function deleteGameAdminAction(gameId: string): Promise<Result> {
  const admin = await requireAdmin();
  const game = await prisma.game.findUnique({ where: { id: gameId } });
  if (!game) return { error: "Game not found." };
  const plays = await prisma.gameSession.count({ where: { gameId } });
  if (plays > 0) {
    return { error: "This game has recorded plays. Merge it into another game instead." };
  }
  await prisma.$transaction(async (tx) => {
    await tx.game.delete({ where: { id: game.id } });
    await logAdminAction(
      admin,
      { action: "game.delete", targetType: "game", targetId: game.id, targetLabel: game.name },
      tx,
    );
  });
  revalidateGames();
  redirect("/admin/games?deleted=1");
}

export async function unlinkBggAdminAction(gameId: string): Promise<Result> {
  const admin = await requireAdmin();
  const game = await prisma.game.findUnique({ where: { id: gameId } });
  if (!game) return { error: "Game not found." };
  if (!game.bggId) return { error: "This game isn't linked to BoardGameGeek." };
  await unlinkGameFromBgg(game.id);
  await logAdminAction(admin, {
    action: "game.unlink-bgg",
    targetType: "game",
    targetId: game.id,
    targetLabel: game.name,
    detail: `BGG #${game.bggId}`,
  });
  revalidateGames(game.id);
  return { success: "Unlinked from BoardGameGeek." };
}

// --- Groups -----------------------------------------------------------------

export async function renameGroupAdminAction(
  groupId: string,
  formData: FormData,
): Promise<Result> {
  const admin = await requireAdmin();
  const group = await prisma.group.findUnique({ where: { id: groupId } });
  if (!group) return { error: "Group not found." };
  const parsed = cleanName(formData.get("name"));
  if ("error" in parsed) return { error: parsed.error };
  if (parsed.name === group.name) return { success: "Saved." };
  await prisma.$transaction(async (tx) => {
    await tx.group.update({ where: { id: group.id }, data: { name: parsed.name } });
    await logAdminAction(
      admin,
      {
        action: "group.rename",
        targetType: "group",
        targetId: group.id,
        targetLabel: parsed.name,
        detail: `Renamed from ${group.name}`,
      },
      tx,
    );
  });
  revalidatePath(`/admin/groups/${group.id}`);
  revalidatePath("/", "layout");
  return { success: "Saved." };
}

/**
 * Make another member primary owner, for when the owner has gone quiet. The
 * new owner must be a current member with a login; the old one stays a co-owner.
 */
export async function transferGroupAdminAction(
  groupId: string,
  formData: FormData,
): Promise<Result> {
  const admin = await requireAdmin();
  const group = await prisma.group.findUnique({
    where: { id: groupId },
    include: { owner: { select: { email: true } } },
  });
  if (!group) return { error: "Group not found." };
  const memberId = String(formData.get("memberId") ?? "");
  const member = await prisma.member.findFirst({
    where: { id: memberId, groupId: group.id },
    include: { user: { select: { email: true } } },
  });
  if (!member) return { error: "Pick a member." };
  if (!member.userId || !member.user) {
    return { error: "That member needs a linked login to own the group." };
  }
  if (member.retiredAt) return { error: "That member has left the group." };
  if (member.userId === group.ownerUserId) return { error: "They're already the primary owner." };

  await prisma.$transaction(async (tx) => {
    await tx.group.update({ where: { id: group.id }, data: { ownerUserId: member.userId! } });
    await tx.member.update({ where: { id: member.id }, data: { role: "owner" } });
    // Keep the previous primary as a co-owner.
    await tx.member.updateMany({
      where: { groupId: group.id, userId: group.ownerUserId },
      data: { role: "owner" },
    });
    await logAdminAction(
      admin,
      {
        action: "group.transfer",
        targetType: "group",
        targetId: group.id,
        targetLabel: group.name,
        detail: `${group.owner.email} → ${member.user!.email}`,
      },
      tx,
    );
  });
  revalidatePath(`/admin/groups/${group.id}`);
  revalidatePath("/", "layout");
  return { success: `${member.displayName} is now the primary owner.` };
}

// --- Messages ---------------------------------------------------------------

async function findMessage(messageId: string) {
  return prisma.contactMessage.findUnique({
    where: { id: messageId },
    select: { id: true, email: true, topic: true, doneAt: true },
  });
}

function revalidateMessages() {
  revalidatePath("/admin/messages");
  revalidatePath("/admin");
}

export async function markMessageDoneAction(messageId: string): Promise<Result> {
  const admin = await requireAdmin();
  const message = await findMessage(messageId);
  if (!message) return { error: "Message not found." };
  if (message.doneAt) return { success: "Already done." };
  await prisma.$transaction(async (tx) => {
    await tx.contactMessage.update({ where: { id: message.id }, data: { doneAt: new Date() } });
    await logAdminAction(
      admin,
      { action: "message.done", targetType: "message", targetId: message.id, targetLabel: message.email },
      tx,
    );
  });
  revalidateMessages();
  return { success: "Marked done." };
}

export async function reopenMessageAction(messageId: string): Promise<Result> {
  const admin = await requireAdmin();
  const message = await findMessage(messageId);
  if (!message) return { error: "Message not found." };
  if (!message.doneAt) return { success: "It's already open." };
  await prisma.$transaction(async (tx) => {
    await tx.contactMessage.update({ where: { id: message.id }, data: { doneAt: null } });
    await logAdminAction(
      admin,
      { action: "message.reopen", targetType: "message", targetId: message.id, targetLabel: message.email },
      tx,
    );
  });
  revalidateMessages();
  return { success: "Reopened." };
}

/** For spam. Real messages are better marked done, so there's a record. */
export async function deleteMessageAction(messageId: string): Promise<Result> {
  const admin = await requireAdmin();
  const message = await findMessage(messageId);
  if (!message) return { error: "Message not found." };
  await prisma.$transaction(async (tx) => {
    await tx.contactMessage.delete({ where: { id: message.id } });
    await logAdminAction(
      admin,
      { action: "message.delete", targetType: "message", targetId: message.id, targetLabel: message.email },
      tx,
    );
  });
  revalidateMessages();
  return { success: "Deleted." };
}

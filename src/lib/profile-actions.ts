"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import {
  normalizeUsername,
  usernameProblem,
  type PublicCardSaveResult,
  type PublicCardSettings,
} from "@/lib/public-profile";
import { withinLimit } from "@/lib/limits";
import { requireUser } from "@/lib/session";

/** Only the signed-in player themself can publish or change their card. */
export async function savePublicCardAction(
  input: PublicCardSettings,
): Promise<PublicCardSaveResult> {
  const session = await requireUser();
  const member = await prisma.member.findUnique({
    where: { id: input.memberId },
    select: {
      id: true,
      userId: true,
      retiredAt: true,
      publicUsername: true,
      publicHiddenAt: true,
    },
  });
  if (!member || member.userId !== session.user.id) {
    return { error: "You can only share your own card." };
  }
  if (member.retiredAt && input.enabled) {
    return { error: "Retired players can't share a card." };
  }
  if (member.publicHiddenAt && input.enabled) {
    return { error: "A Jogo admin took your card down, so it can't be shared for now." };
  }

  const username = normalizeUsername(input.username);
  // Turning the card off with an empty box keeps the existing name reserved.
  const keepName = !input.enabled && username === "";
  if (!keepName) {
    const problem = usernameProblem(username);
    if (problem) return { error: problem };
  }

  try {
    await prisma.member.update({
      where: { id: member.id },
      data: {
        publicProfile: input.enabled,
        ...(keepName ? {} : { publicUsername: username }),
        publicShowSkill: input.showSkill,
        publicShowWinRate: input.showWinRate,
        publicShowFavourites: input.showFavourites,
        publicShowRival: input.showRival,
        publicShowAchievements: input.showAchievements,
      },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return { error: "That username is taken. Try another." };
    }
    throw error;
  }

  revalidatePath(`/players/${member.id}`);
  if (member.publicUsername) revalidatePath(`/u/${member.publicUsername}`);
  if (!keepName) revalidatePath(`/u/${username}`);
  return { ok: true, username: keepName ? member.publicUsername : username };
}

/** Live check while typing: is this username free for this member? */
export async function checkUsernameAction(
  memberId: string,
  raw: string,
): Promise<{ status: "available" | "yours" | "taken" | "invalid" | "failed"; message?: string }> {
  const session = await requireUser();
  const username = normalizeUsername(raw);
  const problem = usernameProblem(username);
  if (problem) return { status: "invalid", message: problem };
  if (!(await withinLimit("usernameCheck", session.user.id))) return { status: "failed" };
  const owner = await prisma.member.findUnique({
    where: { publicUsername: username },
    select: { id: true },
  });
  if (!owner) return { status: "available" };
  return owner.id === memberId ? { status: "yours" } : { status: "taken" };
}

"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import type { RatingSaveResult } from "@/lib/game-rating-math";
import {
  savePlayRating,
  verifyRateToken,
  verifyUnsubscribeToken,
} from "@/lib/game-ratings";
import { requireUser } from "@/lib/session";

function revalidateRatingPages(sessionId: string, gameId: string, memberId: string) {
  revalidatePath(`/history/${sessionId}`);
  revalidatePath(`/games/${gameId}`);
  revalidatePath(`/players/${memberId}`);
}

/** Signed-in player rating a play they were in (from the history page). */
export async function setPlayRatingAction(
  sessionId: string,
  rating: number | null,
): Promise<RatingSaveResult> {
  const session = await requireUser();
  const player = await prisma.gameSessionPlayer.findFirst({
    where: { sessionId, member: { userId: session.user.id } },
    select: { memberId: true },
  });
  if (!player) return { error: "You weren't in this game." };

  const result = await savePlayRating({
    sessionId,
    memberId: player.memberId,
    rating,
  });
  if ("error" in result) return { error: result.error };
  revalidateRatingPages(sessionId, result.gameId, player.memberId);
  return { ok: true, overall: result.overall };
}

/** Rating from the email link: the signed token stands in for a login. */
export async function ratePlayWithTokenAction(
  sessionId: string,
  memberId: string,
  token: string,
  rating: number,
): Promise<RatingSaveResult> {
  if (!verifyRateToken(sessionId, memberId, token)) {
    return { error: "This rating link isn't valid." };
  }
  const result = await savePlayRating({ sessionId, memberId, rating });
  if ("error" in result) return { error: result.error };
  revalidateRatingPages(sessionId, result.gameId, memberId);
  return { ok: true, overall: result.overall };
}

/** One-click unsubscribe from the rating email footer. */
export async function unsubscribeRatingEmailsAction(memberId: string, token: string) {
  if (!verifyUnsubscribeToken(memberId, token)) {
    return { error: "This unsubscribe link isn't valid." };
  }
  const member = await prisma.member.findUnique({
    where: { id: memberId },
    select: { userId: true },
  });
  if (!member) return { error: "This unsubscribe link isn't valid." };
  // A signed-in account turns emails off for all its groups at once.
  await prisma.member.updateMany({
    where: member.userId ? { userId: member.userId } : { id: memberId },
    data: { ratingEmailsOff: true },
  });
  return { ok: true as const };
}

/** Settings toggle: applies to every group the user plays in. */
export async function setRatingEmailsAction(enabled: boolean) {
  const session = await requireUser();
  await prisma.member.updateMany({
    where: { userId: session.user.id },
    data: { ratingEmailsOff: !enabled },
  });
  revalidatePath("/settings");
  return { ok: true as const };
}

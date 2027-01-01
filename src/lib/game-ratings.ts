import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/db";
import { isEmailConfigured, sendRatePlayEmail } from "@/lib/email";
import { describeResult } from "@/lib/outcome";
import {
  averageRating,
  formatGameRating,
  isValidRating,
} from "@/lib/game-rating-math";

export { averageRating, formatGameRating, isValidRating } from "@/lib/game-rating-math";

function secret() {
  const value = process.env.BETTER_AUTH_SECRET;
  if (!value) throw new Error("BETTER_AUTH_SECRET is not set.");
  return value;
}

function sign(payload: string) {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

function safeEqual(a: string, b: string) {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

/** Token for the "rate this play" email link. No login needed with it. */
export function rateToken(sessionId: string, memberId: string) {
  return sign(`rate:${sessionId}:${memberId}`);
}

export function verifyRateToken(sessionId: string, memberId: string, token: string) {
  return safeEqual(token, rateToken(sessionId, memberId));
}

/** Token for the one-click unsubscribe from rating emails. */
export function unsubscribeToken(memberId: string) {
  return sign(`unsub-ratings:${memberId}`);
}

export function verifyUnsubscribeToken(memberId: string, token: string) {
  return safeEqual(token, unsubscribeToken(memberId));
}

export function appBaseUrl() {
  return (
    process.env.NEXT_PUBLIC_APP_URL ??
    process.env.BETTER_AUTH_URL ??
    ""
  ).replace(/\/$/, "");
}

export function rateUrl(sessionId: string, memberId: string, rating?: number) {
  const base = `${appBaseUrl()}/rate/${sessionId}/${memberId}/${rateToken(sessionId, memberId)}`;
  return rating ? `${base}?r=${rating}` : base;
}

export function unsubscribeUrl(memberId: string) {
  return `${appBaseUrl()}/unsubscribe/ratings/${memberId}/${unsubscribeToken(memberId)}`;
}

export type MemberGameRating = {
  average: number;
  count: number;
};

/**
 * Ratings belong to the person, not the group. A member linked to an account
 * shares one rating per game across every group that account plays in, so this
 * returns all of that account's member ids. A member with no account (a guest
 * or an email-only player) is just themselves.
 */
async function sameRaterMemberIds(memberId: string): Promise<string[]> {
  const member = await prisma.member.findUnique({
    where: { id: memberId },
    select: { userId: true },
  });
  if (!member?.userId) return [memberId];
  const linked = await prisma.member.findMany({
    where: { userId: member.userId },
    select: { id: true },
  });
  return linked.map((m) => m.id);
}

/** A player's average rating of one game, across all their groups; null if never rated. */
export async function getMemberGameRating(
  memberId: string,
  gameId: string,
): Promise<MemberGameRating | null> {
  const memberIds = await sameRaterMemberIds(memberId);
  const rows = await prisma.gameRating.findMany({
    where: { memberId: { in: memberIds }, gameId },
    select: { rating: true },
  });
  const average = averageRating(rows.map((r) => r.rating));
  return average == null ? null : { average, count: rows.length };
}

/**
 * Each player in this group who has rated the game, with their own average:
 * for players with an account, that includes plays rated in their other groups.
 * Highest first.
 */
export async function getGameRatingsByMember(groupId: string, gameId: string) {
  const groupMembers = await prisma.member.findMany({
    where: { groupId },
    select: { id: true, userId: true, displayName: true, avatarColor: true },
  });
  const byUserId = new Map(
    groupMembers.filter((m) => m.userId).map((m) => [m.userId!, m]),
  );
  const byMemberId = new Map(groupMembers.map((m) => [m.id, m]));

  const rows = await prisma.gameRating.findMany({
    where: {
      gameId,
      OR: [
        { memberId: { in: groupMembers.map((m) => m.id) } },
        { member: { userId: { in: [...byUserId.keys()] } } },
      ],
    },
    select: { rating: true, member: { select: { id: true, userId: true } } },
  });

  const ratingsByMember = new Map<string, number[]>();
  for (const row of rows) {
    // Credit the rating to this group's seat for the same person.
    const seat =
      byMemberId.get(row.member.id) ??
      (row.member.userId ? byUserId.get(row.member.userId) : undefined);
    if (!seat) continue;
    const list = ratingsByMember.get(seat.id) ?? [];
    list.push(row.rating);
    ratingsByMember.set(seat.id, list);
  }

  return [...ratingsByMember.entries()]
    .map(([memberId, ratings]) => {
      const seat = byMemberId.get(memberId)!;
      return {
        memberId,
        name: seat.displayName,
        color: seat.avatarColor,
        average: averageRating(ratings)!,
        count: ratings.length,
      };
    })
    .sort((a, b) => b.average - a.average || b.count - a.count);
}

/** A player's rated games across all their groups, highest average first. */
export async function getMemberFavouriteGames(memberId: string) {
  const memberIds = await sameRaterMemberIds(memberId);
  const rows = await prisma.gameRating.findMany({
    where: { memberId: { in: memberIds } },
    select: { rating: true, game: { select: { id: true, name: true } } },
  });
  const byGame = new Map<string, { gameId: string; name: string; ratings: number[] }>();
  for (const row of rows) {
    const entry = byGame.get(row.game.id) ?? {
      gameId: row.game.id,
      name: row.game.name,
      ratings: [],
    };
    entry.ratings.push(row.rating);
    byGame.set(row.game.id, entry);
  }
  return [...byGame.values()]
    .map((e) => ({
      gameId: e.gameId,
      name: e.name,
      average: averageRating(e.ratings)!,
      count: e.ratings.length,
    }))
    .sort((a, b) => b.average - a.average || b.count - a.count);
}

/**
 * Save (or clear, with null) one member's rating of one play.
 * Callers must check the member is allowed to rate as themselves.
 */
export async function savePlayRating(input: {
  sessionId: string;
  memberId: string;
  rating: number | null;
}): Promise<
  | { error: string }
  | { ok: true; gameId: string; overall: MemberGameRating | null }
> {
  const play = await prisma.gameSession.findUnique({
    where: { id: input.sessionId },
    select: {
      id: true,
      gameId: true,
      players: { where: { memberId: input.memberId }, select: { id: true } },
    },
  });
  if (!play) return { error: "This game was removed." };
  if (play.players.length === 0) {
    return { error: "You weren't in this game." };
  }

  if (input.rating == null) {
    await prisma.gameRating.deleteMany({
      where: { sessionId: play.id, memberId: input.memberId },
    });
  } else {
    if (!isValidRating(input.rating)) {
      return { error: "Pick a rating from 1 to 10." };
    }
    await prisma.gameRating.upsert({
      where: {
        sessionId_memberId: { sessionId: play.id, memberId: input.memberId },
      },
      create: {
        sessionId: play.id,
        memberId: input.memberId,
        gameId: play.gameId,
        rating: input.rating,
      },
      update: { rating: input.rating, gameId: play.gameId },
    });
  }

  const overall = await getMemberGameRating(input.memberId, play.gameId);
  return { ok: true, gameId: play.gameId, overall };
}

/** Keep ratings in step after a play is edited (game changed, players removed). */
export async function syncRatingsAfterSessionEdit(sessionId: string) {
  const play = await prisma.gameSession.findUnique({
    where: { id: sessionId },
    select: { gameId: true, players: { select: { memberId: true } } },
  });
  if (!play) return;
  await prisma.$transaction([
    prisma.gameRating.deleteMany({
      where: {
        sessionId,
        memberId: { notIn: play.players.map((p) => p.memberId) },
      },
    }),
    prisma.gameRating.updateMany({
      where: { sessionId, gameId: { not: play.gameId } },
      data: { gameId: play.gameId },
    }),
  ]);
}

/** Anything this late missed its moment, such as after a long outage. */
const TOO_LATE_MS = 24 * 60 * 60 * 1000;

/** Send the rating emails whose wait, set when the game was recorded, is over. */
export async function sendDueRatingEmails(now = new Date()) {
  // The links in these emails must lead to the real site.
  if (!isEmailConfigured() || !appBaseUrl().startsWith("https://")) return;
  const due = await prisma.gameSession.findMany({
    where: { ratingEmailsAt: { lte: now } },
    select: { id: true, ratingEmailsAt: true },
    orderBy: { ratingEmailsAt: "asc" },
    take: 50,
  });
  for (const play of due) {
    // Cleared first, so no one is ever emailed twice about the same game.
    const { count } = await prisma.gameSession.updateMany({
      where: { id: play.id, ratingEmailsAt: { not: null } },
      data: { ratingEmailsAt: null },
    });
    if (count === 0 || now.getTime() - play.ratingEmailsAt!.getTime() > TOO_LATE_MS) continue;
    try {
      await sendRatingEmailsForSession(play.id);
    } catch (error) {
      console.error("[rating-email]", error);
    }
  }
}

/**
 * Email every other player in a play asking them to rate the game.
 * Skips the recorder, guests, retired players, anyone opted out, and anyone
 * with no email. Does nothing if the play was undone in the meantime.
 */
async function sendRatingEmailsForSession(sessionId: string) {
  if (!isEmailConfigured()) return;
  const play = await prisma.gameSession.findUnique({
    where: { id: sessionId },
    select: {
      id: true,
      gameId: true,
      gameNameSnapshot: true,
      outcomeMode: true,
      createdByUserId: true,
      createdBy: { select: { name: true } },
      players: {
        select: {
          memberNameSnapshot: true,
          isWinner: true,
          team: true,
          member: {
            select: {
              id: true,
              displayName: true,
              email: true,
              userId: true,
              isGuest: true,
              retiredAt: true,
              ratingEmailsOff: true,
              user: { select: { email: true } },
            },
          },
        },
      },
    },
  });
  if (!play) return;

  const result = describeResult(play.outcomeMode, play.players);
  for (const { member } of play.players) {
    if (member.userId && member.userId === play.createdByUserId) continue;
    if (member.isGuest || member.retiredAt || member.ratingEmailsOff) continue;
    const to = member.email?.trim() || member.user?.email?.trim();
    if (!to) continue;
    try {
      const overall = await getMemberGameRating(member.id, play.gameId);
      await sendRatePlayEmail({
        to,
        playerName: member.displayName,
        recorderName: play.createdBy?.name || "Someone",
        gameName: play.gameNameSnapshot,
        result,
        ratingUrls: Array.from({ length: 10 }, (_, i) =>
          rateUrl(play.id, member.id, i + 1),
        ),
        currentAverage: overall ? formatGameRating(overall.average) : null,
        ratedCount: overall?.count ?? 0,
        unsubscribeUrl: unsubscribeUrl(member.id),
      });
    } catch (error) {
      console.error("[rating-email]", error);
    }
  }
}

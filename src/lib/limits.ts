import "server-only";

import { createHash } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/** What each limit allows, per thing counted (an account, a group, an address). */
const LIMITS = {
  /** Password tries on one account, from anywhere. Cleared by a correct one. */
  password: { max: 10, windowMs: 15 * MINUTE },
  inviteAccount: { max: 30, windowMs: 24 * HOUR },
  inviteGroup: { max: 50, windowMs: 24 * HOUR },
  inviteRecipient: { max: 3, windowMs: 24 * HOUR },
  usernameCheck: { max: 60, windowMs: 10 * MINUTE },
  bgg: { max: 60, windowMs: 10 * MINUTE },
} as const;

type Limit = keyof typeof LIMITS;

// Hashed, so no email address is kept here.
const keyFor = (limit: Limit, id: string) =>
  `jogo:${limit}:${createHash("sha256").update(id.trim().toLowerCase()).digest("hex")}`;

/**
 * Count one use. False once the limit is reached, until its window ends.
 *
 * Shares Better Auth's rate_limit table. Better Auth deletes rows whose
 * lastRequest is over an hour old, so for these rows it holds the time the
 * window ENDS; that way a day-long count isn't cleared early.
 */
export async function withinLimit(limit: Limit, id: string): Promise<boolean> {
  const { max, windowMs } = LIMITS[limit];
  const key = keyFor(limit, id);

  for (let attempt = 0; attempt < 3; attempt++) {
    const now = Date.now();
    // Each step is a single conditional write, so two requests at once can't
    // both take the last place.
    const counted = await prisma.rateLimit.updateMany({
      where: { key, lastRequest: { gt: now }, count: { lt: max } },
      data: { count: { increment: 1 } },
    });
    if (counted.count > 0) return true;

    const restarted = await prisma.rateLimit.updateMany({
      where: { key, lastRequest: { lte: now } },
      data: { count: 1, lastRequest: now + windowMs },
    });
    if (restarted.count > 0) return true;

    try {
      await prisma.rateLimit.create({ data: { key, count: 1, lastRequest: now + windowMs } });
      return true;
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")) {
        throw error;
      }
      // The row exists: either the limit is reached, or another request just
      // made it and there is still room.
      const row = await prisma.rateLimit.findUnique({ where: { key } });
      if (row && row.count >= max && Number(row.lastRequest) > now) return false;
    }
  }
  return false;
}

export async function clearLimit(limit: Limit, id: string) {
  await prisma.rateLimit.deleteMany({ where: { key: keyFor(limit, id) } });
}

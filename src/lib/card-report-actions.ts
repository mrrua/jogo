"use server";

import { createHash } from "crypto";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { normalizeUsername } from "@/lib/public-profile";
import { requireGroupAccess } from "@/lib/session";

import { isCardReportReason } from "@/lib/card-report";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Salted hash of the requester's address, so repeat reports can be spotted without keeping the address. */
async function reporterHash() {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || h.get("x-real-ip") || "unknown";
  return createHash("sha256")
    .update(`${ip}|${process.env.BETTER_AUTH_SECRET ?? ""}`)
    .digest("hex");
}

/** Anyone viewing a public card can report it. Repeats from one person in a day are counted once. */
export async function reportPlayerCardAction(input: {
  username: string;
  reason: string;
  details: string;
  /** Hidden field that people never fill in; bots do. */
  website?: string;
}): Promise<{ ok: true } | { error: string }> {
  if (input.website) return { ok: true };
  if (!isCardReportReason(input.reason)) return { error: "Choose the reason for your report." };

  const member = await prisma.member.findUnique({
    where: { publicUsername: normalizeUsername(input.username) },
    select: { id: true, publicProfile: true, retiredAt: true, userId: true },
  });
  if (!member || !member.publicProfile || member.retiredAt || !member.userId) {
    return { error: "This card isn’t public any more." };
  }

  const hash = await reporterHash();
  const recent = await prisma.playerCardReport.findFirst({
    where: {
      memberId: member.id,
      reporterHash: hash,
      createdAt: { gte: new Date(Date.now() - DAY_MS) },
    },
    select: { id: true },
  });
  if (!recent) {
    await prisma.playerCardReport.create({
      data: {
        memberId: member.id,
        reason: input.reason,
        details: input.details.trim().slice(0, 500) || null,
        reporterHash: hash,
      },
    });
  }
  return { ok: true };
}

/** Owners mark a report as looked at. */
export async function markCardReportReviewedAction(
  reportId: string,
): Promise<{ ok: true } | { error: string }> {
  const { group, isOwner } = await requireGroupAccess();
  if (!isOwner) return { error: "Only owners can review card reports." };

  const report = await prisma.playerCardReport.findFirst({
    where: { id: reportId, member: { groupId: group.id } },
    select: { id: true },
  });
  if (!report) return { error: "That report is gone." };

  await prisma.playerCardReport.update({
    where: { id: report.id },
    data: { reviewedAt: new Date() },
  });
  revalidatePath("/members");
  return { ok: true };
}

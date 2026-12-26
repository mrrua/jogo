import { prisma } from "@/lib/db";

export const sameName = (a: string, b: string) =>
  a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * The player already using this name in the group, retired ones included, so
 * two players can always be told apart.
 */
export async function findNameClash(groupId: string, name: string, exceptId?: string) {
  const members = await prisma.member.findMany({
    where: { groupId, ...(exceptId ? { NOT: { id: exceptId } } : {}) },
    select: { id: true, displayName: true, retiredAt: true },
  });
  return members.find((m) => sameName(m.displayName, name)) ?? null;
}

export const nameTakenMessage = (name: string) =>
  `There’s already a player called ${name.trim()}. Use a different name.`;

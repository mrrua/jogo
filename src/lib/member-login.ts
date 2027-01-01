import "server-only";

import { prisma } from "@/lib/db";

/**
 * Which login, if any, a member added by email gets. Only an account that has
 * confirmed the address may have the seat; anyone else joins once they do.
 */
export async function loginForEmail(
  groupId: string,
  email: string,
  memberId?: string,
): Promise<{ error: string } | { userId: string | null }> {
  const account = await prisma.user.findUnique({
    where: { email },
    select: { id: true, emailVerified: true },
  });
  const clash = await prisma.member.findFirst({
    where: {
      groupId,
      ...(memberId ? { NOT: { id: memberId } } : {}),
      OR: [{ email }, ...(account?.emailVerified ? [{ userId: account.id }] : [])],
    },
    select: { displayName: true },
  });
  if (clash) return { error: `That email already belongs to ${clash.displayName}.` };
  return { userId: account?.emailVerified ? account.id : null };
}

import "server-only";
import { prisma } from "@/lib/db";

/** What deleting the signed-in user's account would do, for the confirm screen. */
export async function getAccountDeletionImpact(userId: string) {
  const owned = await prisma.group.findMany({
    where: { ownerUserId: userId },
    select: {
      id: true,
      name: true,
      _count: { select: { sessions: true } },
      members: {
        where: { userId: { not: null }, retiredAt: null },
        select: { userId: true },
      },
    },
    orderBy: { name: "asc" },
  });
  const blocking = owned
    .filter((g) => g.members.some((m) => m.userId !== userId))
    .map((g) => ({ id: g.id, name: g.name }));
  const deletedGroups = owned
    .filter((g) => !g.members.some((m) => m.userId !== userId))
    .map((g) => ({ id: g.id, name: g.name, games: g._count.sessions }));
  return { blocking, deletedGroups };
}

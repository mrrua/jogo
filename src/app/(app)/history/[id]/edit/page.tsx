import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { RecordGameForm } from "@/components/play/record-game-form";
import { prisma } from "@/lib/db";
import { isOutcomeMode } from "@/lib/outcome";
import { canManageSession } from "@/lib/permissions";
import { requireFamilyAccess } from "@/lib/session";

export const metadata = { title: "Edit session" };

function toLocalInputValue(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default async function EditSessionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { family, isOwner, session } = await requireFamilyAccess();

  const [gameSession, games, members] = await Promise.all([
    prisma.gameSession.findFirst({
      where: { id, familyId: family.id },
      include: { players: true },
    }),
    prisma.game.findMany({ orderBy: { name: "asc" } }),
    prisma.familyMember.findMany({
      where: { familyId: family.id },
      orderBy: { displayName: "asc" },
    }),
  ]);

  if (!gameSession) notFound();

  if (
    !canManageSession({
      isOwner,
      userId: session.user.id,
      createdByUserId: gameSession.createdByUserId,
      createdAt: gameSession.createdAt,
    })
  ) {
    redirect(`/history/${id}`);
  }

  const winners = gameSession.players.filter((p) => p.isWinner);

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={`/history/${id}`}
          className="text-sm font-medium text-[var(--color-teal)]"
        >
          ← Back to session
        </Link>
        <h1 className="mt-3 font-[family-name:var(--font-display)] text-4xl tracking-tight">
          Edit results
        </h1>
      </div>

      <RecordGameForm
        games={games.map((g) => ({
          id: g.id,
          name: g.name,
          category: g.category,
        }))}
        members={members.map((m) => ({
          id: m.id,
          displayName: m.displayName,
          avatarColor: m.avatarColor,
          isGuest: m.isGuest,
        }))}
        initial={{
          id: gameSession.id,
          gameId: gameSession.gameId,
          playedAt: toLocalInputValue(gameSession.playedAt),
          notes: gameSession.notes ?? "",
          highlightNote: gameSession.highlightNote ?? "",
          outcomeMode: isOutcomeMode(gameSession.outcomeMode)
            ? gameSession.outcomeMode
            : "winner",
          winnerIds: winners.map((w) => w.familyMemberId),
          participants: gameSession.players.map((p) => ({
            familyMemberId: p.familyMemberId,
            score: p.score,
            placement: p.placement,
          })),
        }}
      />
    </div>
  );
}

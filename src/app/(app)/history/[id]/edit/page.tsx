import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { RecordGameForm } from "@/components/play/record-game-form";
import { prisma } from "@/lib/db";
import { isOutcomeMode } from "@/lib/outcome";
import { canManageSession } from "@/lib/permissions";
import { requireGroupAccess } from "@/lib/session";
import { visibleGamesWhere } from "@/lib/games";
import { ArrowLeft } from "@/components/ui/icons";

export const metadata = { title: "Edit game" };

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
  const { group, isOwner, session } = await requireGroupAccess();

  const [gameSession, games, members] = await Promise.all([
    prisma.gameSession.findFirst({
      where: { id, groupId: group.id },
      include: { players: true },
    }),
    prisma.game.findMany({
      where: visibleGamesWhere(group.id),
      orderBy: { name: "asc" },
    }),
    prisma.member.findMany({
      where: { groupId: group.id },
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
          className="inline-flex min-h-11 items-center text-sm font-medium text-[var(--color-teal)]"
        >
          <ArrowLeft />Back to the game
        </Link>
        <h1 className="mt-3 font-[family-name:var(--font-display)] text-4xl tracking-tight">
          Edit game
        </h1>
      </div>

      <RecordGameForm
        games={games.map((g) => ({
          id: g.id,
          name: g.name,
          category: g.category,
          minPlayers: g.minPlayers,
          maxPlayers: g.maxPlayers,
          isCooperative: g.isCooperative,
        }))}
        // Former members last, so the people still playing come first.
        members={[...members]
          .sort((a, b) => Number(Boolean(a.retiredAt)) - Number(Boolean(b.retiredAt)))
          .map((m) => ({
          id: m.id,
          displayName: m.displayName,
          avatarColor: m.avatarColor,
          isGuest: m.isGuest,
          former: m.retiredAt != null,
        }))}
        initial={{
          id: gameSession.id,
          gameId: gameSession.gameId,
          playedAt: toLocalInputValue(gameSession.playedAt),
          notes: gameSession.notes ?? "",
          highlightNote: gameSession.highlightNote ?? "",
          hasPhoto: gameSession.highlightImageKey != null,
          outcomeMode: isOutcomeMode(gameSession.outcomeMode)
            ? gameSession.outcomeMode
            : "winner",
          winnerIds: winners.map((w) => w.memberId),
          participants: gameSession.players.map((p) => ({
            memberId: p.memberId,
            score: p.score,
            placement: p.placement,
            team: p.team,
          })),
        }}
      />
    </div>
  );
}

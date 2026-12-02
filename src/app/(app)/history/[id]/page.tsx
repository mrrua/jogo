import Link from "next/link";
import { notFound } from "next/navigation";
import { format } from "date-fns";
import { deleteSessionAction } from "@/lib/actions";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { prisma } from "@/lib/db";
import {
  SESSION_EDIT_GRACE_MS,
  canManageSession,
  sessionGraceRemainingMs,
} from "@/lib/permissions";
import { requireFamilyAccess } from "@/lib/session";

export const metadata = { title: "Session" };

export default async function SessionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { family, isOwner, session: authSession } = await requireFamilyAccess();

  const gameSession = await prisma.gameSession.findFirst({
    where: { id, familyId: family.id },
    include: {
      players: {
        include: { familyMember: true },
        orderBy: [{ isWinner: "desc" }, { score: "desc" }],
      },
      game: true,
      createdBy: true,
    },
  });

  if (!gameSession) notFound();

  const canManage = canManageSession({
    isOwner,
    userId: authSession.user.id,
    createdByUserId: gameSession.createdByUserId,
    createdAt: gameSession.createdAt,
  });
  const graceMs = sessionGraceRemainingMs(gameSession.createdAt);
  const inGrace =
    !isOwner &&
    gameSession.createdByUserId === authSession.user.id &&
    graceMs > 0;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link
          href="/history"
          className="text-sm font-medium text-[var(--color-teal)]"
        >
          ← History
        </Link>
        <h1 className="mt-3 font-[family-name:var(--font-display)] text-4xl tracking-tight">
          {gameSession.gameNameSnapshot}
        </h1>
        <p className="mt-2 text-[var(--color-muted)]">
          {format(gameSession.playedAt, "EEEE, MMMM d, yyyy · h:mm a")}
          {gameSession.createdBy?.name
            ? ` · recorded by ${gameSession.createdBy.name}`
            : ""}
        </p>
      </div>

      <section className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] overflow-hidden">
        <ul className="divide-y divide-white/5">
          {gameSession.players.map((player) => (
            <li
              key={player.id}
              className="flex items-center justify-between gap-3 px-4 py-3.5"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Avatar
                  name={player.familyMember.displayName}
                  color={player.familyMember.avatarColor}
                />
                <div className="min-w-0">
                  <Link
                    href={`/players/${player.familyMemberId}`}
                    className="font-medium hover:text-[var(--color-teal)]"
                  >
                    {player.memberNameSnapshot}
                  </Link>
                  {player.isWinner && (
                    <p className="text-sm text-[var(--color-teal)]">Winner</p>
                  )}
                </div>
              </div>
              <span className="tabular-nums text-[var(--color-ink-soft)]">
                {player.score == null ? "—" : player.score}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {gameSession.notes && (
        <section>
          <h2 className="text-sm font-medium text-[var(--color-muted)] mb-2">
            Notes
          </h2>
          <p className="rounded-2xl bg-[var(--color-panel)] border border-[var(--color-border)] p-4 whitespace-pre-wrap">
            {gameSession.notes}
          </p>
        </section>
      )}

      {canManage ? (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-3">
            <Link
              href={`/history/${gameSession.id}/edit`}
              className="inline-flex h-11 items-center rounded-xl border border-[var(--color-border)] bg-[var(--color-panel)] px-4 text-sm font-medium"
            >
              Edit results
            </Link>
            <form action={deleteSessionAction.bind(null, gameSession.id)}>
              <Button type="submit" variant="danger">
                Delete session
              </Button>
            </form>
          </div>
          {inGrace && (
            <p className="text-xs text-[var(--color-muted)]">
              Grace period: about {Math.ceil(graceMs / 60000)} min left to fix
              this result (then only owners can edit).
            </p>
          )}
        </div>
      ) : (
        <p className="text-sm text-[var(--color-muted)]">
          Members can record games and fix their own entry for{" "}
          {SESSION_EDIT_GRACE_MS / 60000} minutes. After that, only owners can
          edit or delete sessions.
        </p>
      )}
    </div>
  );
}

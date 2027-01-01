import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { format } from "date-fns";
import { BackLink } from "@/components/back-link";
import { SessionHighlight } from "@/components/history/session-highlight";
import { RecordedNotice } from "@/components/history/recorded-notice";
import { InviteTable } from "@/components/history/invite-table";
import { ResultBanner } from "@/components/history/result-banner";
import { DeleteSessionButton } from "@/components/history/delete-session-button";
import { Avatar } from "@/components/ui/avatar";
import { PlayRatingPicker } from "@/components/ratings/rating-picker";
import { achievementById } from "@/lib/achievements";
import { getMemberGameRating } from "@/lib/game-ratings";
import { setPlayRatingAction } from "@/lib/rating-actions";
import { prisma } from "@/lib/db";
import { appBaseUrl } from "@/lib/game-ratings";
import { getActiveInviteLink } from "@/lib/join";
import { historyQuery } from "@/lib/history-query";
import {
  isOutcomeMode,
  isScoreMode,
  outcomeModeLabel,
  teamLabel,
  winningTeamLabel,
} from "@/lib/outcome";
import { formatRatingDelta } from "@/lib/ratings";
import { getGroupRatings } from "@/lib/stats";
import { cn } from "@/lib/utils";
import {
  SESSION_EDIT_GRACE_MS,
  canManageSession,
  isJustRecorded,
  sessionGraceRemainingMs,
} from "@/lib/permissions";
import { requireGroupAccess, titleScope } from "@/lib/session";
import { ArrowLeft, Replay } from "@/components/ui/icons";
import { AchievementList } from "@/components/stats/achievement-list";
import { SkillHelpLink } from "@/components/stats/skill-help-link";
import { UndoGameButton } from "@/components/history/undo-game-button";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const scope = await titleScope();
  if (!scope) return { title: "Game" };
  const game = await prisma.gameSession.findFirst({
    where: { id, groupId: { in: scope.groupIds } },
    select: { gameNameSnapshot: true, playedAt: true },
  });
  return {
    title: game
      ? `${game.gameNameSnapshot}, ${format(game.playedAt, "MMM d, yyyy")}`
      : "Game",
  };
}

export default async function SessionDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ recorded?: string; photo?: string; back?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const { group, isOwner, session: authSession } = await requireGroupAccess();

  const gameSession = await prisma.gameSession.findFirst({
    where: { id, groupId: group.id },
    include: {
      players: {
        include: { member: true },
        orderBy: [{ placement: "asc" }, { isWinner: "desc" }, { score: "desc" }],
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
  const recordedByViewer = gameSession.createdByUserId === authSession.user.id;
  const inGrace = !isOwner && recordedByViewer && graceMs > 0;

  const mode = isOutcomeMode(gameSession.outcomeMode)
    ? gameSession.outcomeMode
    : "winner";

  const [unlocks, ratings] = await Promise.all([
    prisma.achievementUnlock.findMany({
      where: { sessionId: gameSession.id },
      include: {
        member: { select: { displayName: true, avatarColor: true } },
      },
    }),
    mode === "coop" ? Promise.resolve(null) : getGroupRatings(group.id),
  ]);
  const deltas = ratings?.deltasBySession.get(gameSession.id);

  // Just after recording, an owner can let the others at the table in.
  const outside =
    isOwner && recordedByViewer && graceMs > 0
      ? gameSession.players.filter(
          (p) => !p.member.userId && !p.member.email && !p.member.retiredAt,
        )
      : [];
  const [joinLink, regulars] =
    outside.length > 0
      ? await Promise.all([
          getActiveInviteLink(group.id),
          prisma.member.count({
            where: { groupId: group.id, isGuest: false, retiredAt: null },
          }),
        ])
      : [null, 0];
  const guestsHere = outside.filter((p) => p.member.isGuest);
  const inWords = (people: typeof outside) =>
    new Intl.ListFormat("en").format(people.map((p) => p.memberNameSnapshot));

  // The viewer's own seat in this game, if they played: they can rate it.
  const mySeat = gameSession.players.find(
    (p) => p.member.userId === authSession.user.id,
  );
  const [myPlayRating, myOverall] = mySeat
    ? await Promise.all([
        prisma.gameRating.findUnique({
          where: {
            sessionId_memberId: {
              sessionId: gameSession.id,
              memberId: mySeat.memberId,
            },
          },
          select: { rating: true },
        }),
        getMemberGameRating(mySeat.memberId, gameSession.gameId),
      ])
    : [null, null];

  // Finishing order. Players without a place come last, not first.
  const players = [...gameSession.players].sort(
    (a, b) =>
      Number(b.isWinner) - Number(a.isWinner) ||
      (a.placement ?? Infinity) - (b.placement ?? Infinity) ||
      a.memberNameSnapshot.localeCompare(b.memberNameSnapshot),
  );
  // The History page and filters this game was opened from, if any.
  const backTo = historyQuery(
    new URLSearchParams(typeof query.back === "string" ? query.back : ""),
  );
  const backClass =
    "inline-flex min-h-11 items-center text-sm font-medium text-[var(--color-teal)]";

  // The address can be reopened later; only a fresh game is announced.
  const justRecorded =
    (query.recorded === "1" || query.recorded === "earlier") &&
    isJustRecorded(gameSession.createdAt);

  type PlayerRow = (typeof players)[number];
  const groups: { label: string | null; won: boolean; players: PlayerRow[] }[] =
    mode === "team"
      ? [...new Set(gameSession.players.map((p) => p.team ?? 0))]
          .sort((a, b) => a - b)
          .map((team) => {
            const teamPlayers = players.filter((p) => (p.team ?? 0) === team);
            return {
              label: team === 0 ? "No team" : teamLabel(team),
              won: teamPlayers.some((p) => p.isWinner),
              players: teamPlayers,
            };
          })
          .sort((a, b) => Number(b.won) - Number(a.won))
      : [{ label: null, won: false, players }];

  return (
    // Room to scroll the last buttons clear of the "Game recorded" message.
    <div className={justRecorded ? "space-y-6 pb-16 md:pb-0" : "space-y-6"}>
      <RecordedNotice
        sessionId={gameSession.id}
        recorded={
          justRecorded ? (query.recorded === "earlier" ? "earlier" : "now") : null
        }
        photoFailed={query.photo === "failed"}
      />

      <div>
        {backTo ? (
          <BackLink href={`/history?${backTo}`} className={backClass}>
            <ArrowLeft />History
          </BackLink>
        ) : (
          <Link href="/history" className={backClass}>
            <ArrowLeft />History
          </Link>
        )}
        <ResultBanner
          mode={mode}
          winners={players
            .filter((p) => p.isWinner)
            .map((p) => ({
              id: p.id,
              name: p.memberNameSnapshot,
              color: p.member.avatarColor,
              score: p.score,
            }))}
          teamName={winningTeamLabel(gameSession)}
          justRecorded={justRecorded}
        >
          <h1 className="font-[family-name:var(--font-display)] text-2xl tracking-tight">
            {gameSession.gameNameSnapshot}
          </h1>
          <p className="mt-1 text-sm text-[var(--color-muted)]">
            {format(gameSession.playedAt, "EEEE, MMMM d, yyyy · h:mm a")}
            {" · "}
            <span className="whitespace-nowrap">{outcomeModeLabel(mode)}</span>
            {gameSession.createdBy?.name
              ? ` · recorded by ${gameSession.createdBy.name}`
              : ""}
          </p>
        </ResultBanner>
      </div>

      <div className="flex flex-wrap gap-2">
        <Link
          href={`/play?again=${gameSession.id}`}
          className="inline-flex h-11 items-center rounded-xl bg-[var(--color-teal)] px-4 text-sm font-bold text-[var(--color-on-primary)] shadow-[var(--glow-lime)]"
        >
          <Replay />Play again
        </Link>
        <Link
          href={`/play?again=${gameSession.id}&keep=players`}
          className="inline-flex h-11 items-center rounded-xl border border-[var(--color-border)] bg-[var(--color-panel)] px-4 text-sm font-semibold"
        >
          Same players, new game
        </Link>
        {recordedByViewer && graceMs > 0 && (
          <UndoGameButton
            sessionId={gameSession.id}
            gameName={gameSession.gameNameSnapshot}
            remainingMs={graceMs}
          />
        )}
      </div>

      {groups.map((g) => (
        <section
          key={g.label ?? "all"}
          className={cn(
            "rounded-3xl border bg-[var(--color-panel)] overflow-hidden",
            g.won
              ? "border-[var(--color-amber)]/50"
              : "border-[var(--color-border)]",
          )}
        >
          {g.label && (
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-[var(--color-divider)]">
              <h2 className="font-bold">{g.label}</h2>
              {g.won && (
                <span className="text-sm font-bold text-[var(--color-amber)]">
                  Winners
                </span>
              )}
            </div>
          )}
          <ul className="divide-y divide-[var(--color-divider)]">
            {g.players.map((player) => {
              const delta = deltas?.get(player.memberId);
              return (
                <li
                  key={player.id}
                  className="relative flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-[var(--color-tint)]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar
                      name={player.member.displayName}
                      color={player.member.avatarColor}
                    />
                    <div className="min-w-0">
                      <Link
                        href={`/players/${player.memberId}`}
                        className="font-medium after:absolute after:inset-0 hover:text-[var(--color-teal)]"
                      >
                        {player.memberNameSnapshot}
                        {player.member.isGuest ? (
                          <span className="ml-2 text-xs text-[var(--color-muted)]">
                            guest
                          </span>
                        ) : null}
                      </Link>
                      {player.isWinner && mode !== "coop" ? (
                        <p className="text-sm font-semibold text-[var(--color-amber)]">
                          Winner
                        </p>
                      ) : mode !== "team" && player.placement != null ? (
                        <p className="text-sm text-[var(--color-muted)]">
                          Place {player.placement}
                        </p>
                      ) : isScoreMode(mode) && player.score == null ? (
                        <p className="text-sm text-[var(--color-muted)]">
                          No score
                        </p>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex items-center gap-4 shrink-0">
                    {delta != null && (
                      <span
                        className={cn(
                          "text-xs tabular-nums",
                          Math.round(delta) > 0
                            ? "text-[var(--color-teal)]"
                            : "text-[var(--color-muted)]",
                        )}
                      >
                        Skill {formatRatingDelta(delta)}
                      </span>
                    )}
                    {player.score != null && (
                      <span className="text-lg font-semibold tabular-nums">
                        {player.score}
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      {(deltas?.size ?? 0) > 0 && (
        <p className="text-sm text-[var(--color-muted)]">
          + and − show how much this game moved each player’s Skill.{" "}
          <SkillHelpLink />
        </p>
      )}

      {outside.length > 0 && (
        <InviteTable
          sessionId={gameSession.id}
          names={inWords(outside)}
          // Drop-ins stay guests in a group that already has its regulars.
          guestNames={
            regulars < 2 && guestsHere.length > 0 ? inWords(guestsHere) : null
          }
          token={joinLink?.token ?? null}
          origin={appBaseUrl()}
        />
      )}

      {mySeat && (
        <section className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] p-5 space-y-3">
          <div>
            <h2 className="font-[family-name:var(--font-display)] text-xl">
              Rate {gameSession.gameNameSnapshot}
            </h2>
            <p className="text-sm text-[var(--color-muted)]">
              How much do you like this game? 1 is not for me, 10 is an
              all-time favorite. Optional, and only your own rating.
            </p>
          </div>
          <PlayRatingPicker
            gameName={gameSession.gameNameSnapshot}
            initial={myPlayRating?.rating ?? null}
            initialOverall={myOverall}
            save={setPlayRatingAction.bind(null, gameSession.id)}
          />
        </section>
      )}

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

      {unlocks.length > 0 && (
        <section>
          <h2 className="mb-3 font-[family-name:var(--font-display)] text-xl">
            Unlocked
          </h2>
          <AchievementList
            items={unlocks.map((u) => {
              const rule = achievementById(u.ruleId);
              return {
                id: u.id,
                title: rule?.title ?? u.ruleId,
                description: rule?.description,
                person: {
                  id: u.memberId,
                  name: u.member.displayName,
                  color: u.member.avatarColor,
                },
              };
            })}
          />
        </section>
      )}

      <SessionHighlight
        sessionId={gameSession.id}
        note={gameSession.highlightNote}
        imageKey={gameSession.highlightImageKey}
        canEdit={canManage}
      />

      {canManage ? (
        <div className="space-y-2 border-t border-[var(--color-divider)] pt-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <Link
              href={`/history/${gameSession.id}/edit`}
              className="inline-flex h-11 items-center rounded-xl border border-[var(--color-border)] bg-[var(--color-panel)] px-4 text-sm font-medium"
            >
              Edit game
            </Link>
            <DeleteSessionButton
              sessionId={gameSession.id}
              gameName={gameSession.gameNameSnapshot}
            />
          </div>
          {inGrace && (
            <p className="text-xs text-[var(--color-muted)]">
              You can still change this for about {Math.ceil(graceMs / 60000)}{" "}
              min. After that, only owners can.
            </p>
          )}
        </div>
      ) : (
        <p className="text-sm text-[var(--color-muted)]">
          Members can record games and fix their own entry for{" "}
          {SESSION_EDIT_GRACE_MS / 60000} minutes. After that, only owners can
          edit or delete games.
        </p>
      )}
    </div>
  );
}

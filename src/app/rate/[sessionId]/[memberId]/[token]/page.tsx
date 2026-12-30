import type { Metadata } from "next";
import { format } from "date-fns";
import { PublicCard, PublicLinkProblem } from "@/components/ratings/public-card";
import { RateByLinkForm } from "@/components/ratings/rate-by-link-form";
import { prisma } from "@/lib/db";
import {
  getMemberGameRating,
  isValidRating,
  verifyRateToken,
} from "@/lib/game-ratings";
import { describeResult } from "@/lib/outcome";

export const metadata: Metadata = {
  title: "Rate this game",
  robots: { index: false },
};

export default async function RatePlayPage({
  params,
  searchParams,
}: {
  params: Promise<{ sessionId: string; memberId: string; token: string }>;
  searchParams: Promise<{ r?: string }>;
}) {
  const { sessionId, memberId, token } = await params;
  const { r } = await searchParams;

  if (!verifyRateToken(sessionId, memberId, token)) {
    return (
      <PublicLinkProblem
        title="Link unavailable"
        body="This rating link isn't valid. You can still rate the game from its page in Jogo."
      />
    );
  }

  const play = await prisma.gameSession.findUnique({
    where: { id: sessionId },
    select: {
      id: true,
      gameId: true,
      gameNameSnapshot: true,
      playedAt: true,
      outcomeMode: true,
      players: {
        select: {
          memberId: true,
          memberNameSnapshot: true,
          isWinner: true,
          team: true,
        },
      },
      gameRatings: { where: { memberId }, select: { rating: true } },
    },
  });

  const me = play?.players.find((p) => p.memberId === memberId);
  if (!play || !me) {
    return (
      <PublicLinkProblem
        title="This game was removed"
        body="Someone undid or deleted this result, so there's nothing to rate."
      />
    );
  }

  const fromEmail = Number(r);
  const existing = play.gameRatings[0]?.rating ?? null;
  const initial = isValidRating(fromEmail) ? fromEmail : existing;
  const overall = await getMemberGameRating(memberId, play.gameId);
  const result = describeResult(play.outcomeMode, play.players);

  return (
    <PublicCard>
      <div>
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-[var(--color-cyan)] mb-2">
          Rate this game
        </p>
        <h1 className="font-[family-name:var(--font-display)] text-3xl">
          {play.gameNameSnapshot}
        </h1>
        <p className="mt-2 text-[var(--color-muted)]">
          {format(play.playedAt, "EEEE, MMMM d")}
          {result ? ` · ${result}` : ""}
        </p>
      </div>
      <p>
        {me.memberNameSnapshot}, how much do you like {play.gameNameSnapshot}?
        1 is not for me, 10 is an all-time favorite.
      </p>
      <RateByLinkForm
        sessionId={play.id}
        memberId={memberId}
        token={token}
        gameName={play.gameNameSnapshot}
        initial={initial}
        alreadySaved={existing}
        initialOverall={overall}
      />
    </PublicCard>
  );
}

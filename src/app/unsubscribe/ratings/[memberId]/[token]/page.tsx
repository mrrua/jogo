import type { Metadata } from "next";
import { PublicCard, PublicLinkProblem } from "@/components/ratings/public-card";
import { UnsubscribeRatingsButton } from "@/components/ratings/unsubscribe-button";
import { verifyUnsubscribeToken } from "@/lib/game-ratings";

export const metadata: Metadata = {
  title: "Rating emails",
  robots: { index: false },
};

export default async function UnsubscribeRatingsPage({
  params,
}: {
  params: Promise<{ memberId: string; token: string }>;
}) {
  const { memberId, token } = await params;
  if (!verifyUnsubscribeToken(memberId, token)) {
    return (
      <PublicLinkProblem
        title="Link unavailable"
        body="This unsubscribe link isn't valid. You can turn rating emails off in Jogo's Settings."
      />
    );
  }

  return (
    <PublicCard>
      <div>
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-[var(--color-cyan)] mb-2">
          Rating emails
        </p>
        <h1 className="font-[family-name:var(--font-display)] text-3xl">
          Stop &ldquo;rate this game&rdquo; emails?
        </h1>
        <p className="mt-2 text-[var(--color-muted)]">
          You can still rate games from their page in Jogo.
        </p>
      </div>
      <UnsubscribeRatingsButton memberId={memberId} token={token} />
    </PublicCard>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicCard } from "@/components/ratings/public-card";
import { Avatar } from "@/components/ui/avatar";
import { formatGameRating } from "@/lib/game-rating-math";
import { getPublicCard } from "@/lib/public-card";
import { cn } from "@/lib/utils";

type Props = { params: Promise<{ username: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const card = await getPublicCard((await params).username);
  if (!card) return { title: "Player card", robots: { index: false } };
  const line = [
    card.skill ? `Skill ${card.skill.value}` : null,
    `${card.wins} wins`,
    card.winPct != null ? `${Math.round(card.winPct * 100)}% win rate` : null,
    `${card.played} games`,
  ]
    .filter(Boolean)
    .join(" · ");
  return {
    title: `${card.name} (@${card.username})`,
    description: `${card.name}'s game night card on Jogo: ${line}.`,
    robots: { index: false },
    openGraph: { title: `${card.name} on Jogo`, description: line },
    twitter: { card: "summary_large_image", title: `${card.name} on Jogo`, description: line },
  };
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-panel)] p-3 text-center">
      <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--color-muted)]">
        {label}
      </p>
      <p className={cn("stat-number mt-1 text-3xl", accent && "text-[var(--color-teal)]")}>
        {value}
      </p>
    </div>
  );
}

export default async function PublicPlayerCardPage({ params }: Props) {
  const card = await getPublicCard((await params).username);
  if (!card) notFound();

  return (
    <PublicCard>
      <div className="flex items-center gap-4">
        <Avatar name={card.name} color={card.color} size="lg" className="ring-2 ring-[var(--color-teal)]" />
        <div className="min-w-0">
          <h1 className="truncate font-[family-name:var(--font-display)] text-3xl">{card.name}</h1>
          <p className="text-sm text-[var(--color-muted)]">@{card.username}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {card.skill && (
          <Stat
            label={card.skill.provisional ? "Skill · settling" : "Skill"}
            value={String(card.skill.value)}
            accent
          />
        )}
        <Stat label="Wins" value={String(card.wins)} accent={!card.skill} />
        {card.winPct != null && (
          <Stat label="Win rate" value={`${Math.round(card.winPct * 100)}%`} />
        )}
        <Stat label="Games" value={String(card.played)} />
      </div>

      {card.form.length > 0 && (
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="text-[var(--color-muted)]">Recent form</span>
          <span className="flex items-center gap-1" aria-label={`Last ${card.form.length} games: ${card.form.filter(Boolean).length} won`}>
            {card.form.map((won, i) => (
              <span
                key={i}
                className={cn(
                  "h-2.5 w-2.5 rounded-full",
                  won ? "bg-[var(--color-teal)]" : "bg-[var(--color-muted)]/40",
                )}
              />
            ))}
          </span>
        </div>
      )}
      {card.streak > 1 && (
        <p className="text-sm font-semibold text-[var(--color-amber)]">
          On a {card.streak}-game win streak
        </p>
      )}

      <ul className="space-y-2 text-sm">
        {card.bestGame && (
          <li className="flex justify-between gap-3">
            <span className="text-[var(--color-muted)]">Best game</span>
            <span className="truncate font-medium">
              {card.bestGame.name}{" "}
              <span className="text-[var(--color-muted)]">
                {card.bestGame.wins}/{card.bestGame.played}
              </span>
            </span>
          </li>
        )}
        {card.rival && (
          <li className="flex items-center justify-between gap-3">
            <span className="text-[var(--color-muted)]">Top rival</span>
            <span className="inline-flex items-center gap-2 font-medium tabular-nums">
              <span
                className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-semibold text-white"
                style={{ backgroundColor: card.rival.color }}
                aria-hidden
              >
                {card.rival.initials}
              </span>
              {card.rival.wins}–{card.rival.losses}
              <span className="text-[var(--color-muted)] font-normal">
                in {card.rival.meetings}
              </span>
            </span>
          </li>
        )}
      </ul>

      {card.favourites.length > 0 && (
        <div>
          <p className="mb-2 text-sm text-[var(--color-muted)]">Favourite games</p>
          <ul className="space-y-1.5">
            {card.favourites.map((f) => (
              <li
                key={f.name}
                className="flex justify-between gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-panel)] px-3 py-2 text-sm"
              >
                <span className="truncate font-medium">{f.name}</span>
                <span className="font-bold text-[var(--color-teal)]">
                  {formatGameRating(f.average)}/10
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex items-center justify-between border-t border-[var(--color-border)] pt-4 text-sm">
        <span className="text-[var(--color-muted)]">Tracked with Jogo</span>
        <Link href="/" className="font-semibold text-[var(--color-teal)]">
          Start your own →
        </Link>
      </div>
    </PublicCard>
  );
}

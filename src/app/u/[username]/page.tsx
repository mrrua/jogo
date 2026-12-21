import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { format } from "date-fns";
import { Trophy } from "@/components/ui/icons";
import { Sparkline } from "@/components/stats/sparkline";
import { PublicCard } from "@/components/ratings/public-card";
import { ReportCardForm } from "@/components/ratings/report-card-form";
import { Avatar } from "@/components/ui/avatar";
import { ResultChip } from "@/components/players/form-dots";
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
      <p className="text-xs font-bold uppercase tracking-wide text-[var(--color-muted)]">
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

      {card.skill && card.skillHistory.length >= 2 && (
        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-panel)] p-3">
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span className="text-[var(--color-muted)]">
              Skill over {card.skillHistory.length} games
              {card.skill.provisional ? " · still settling" : ""}
            </span>
            <span className="text-xs tabular-nums text-[var(--color-muted)]">
              Peak <span className="font-bold text-[var(--color-ink)]">{card.skill.peak}</span>
            </span>
          </div>
          <Sparkline
            values={card.skillHistory}
            height={64}
            label={`${card.name}'s skill over time, now ${card.skill.value}, peak ${card.skill.peak}`}
          />
          <div className="mt-1 flex justify-between text-xs text-[var(--color-muted)]">
            <span>First game</span>
            <span>Now {card.skill.value}</span>
          </div>
        </div>
      )}

      {card.form.length > 0 && (
        <div className="space-y-1.5 text-sm">
          <p className="text-[var(--color-muted)]">
            Last {card.form.length} games{" "}
            <span className="text-xs">(latest on the right)</span>
          </p>
          <div className="flex flex-wrap items-center gap-1">
            {card.form.map((won, i) => (
              <ResultChip key={i} won={won} />
            ))}
            <span className="ml-1 text-xs tabular-nums text-[var(--color-muted)]">
              {card.form.filter(Boolean).length}–{card.form.filter((w) => !w).length}
            </span>
          </div>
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
                className="inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold text-[var(--color-on-avatar)]"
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

      {card.achievements.length > 0 && (
        <div>
          <p className="mb-2 text-sm text-[var(--color-muted)]">
            Achievements · {card.achievements.length}
          </p>
          <ul className="grid grid-cols-2 gap-1.5">
            {card.achievements.slice(0, 6).map((a) => (
              <li
                key={a.id}
                title={`${a.description} (${format(a.unlockedAt, "MMM d, yyyy")})`}
                className="rounded-xl border border-[var(--color-amber)]/30 bg-[var(--color-amber)]/[0.06] px-3 py-2"
              >
                <p className="flex items-center gap-1.5 text-sm font-semibold text-[var(--color-amber)]">
                  <Trophy className="h-3.5 w-3.5" />
                  <span className="truncate">{a.title}</span>
                </p>
                <p className="line-clamp-2 text-xs text-[var(--color-muted)]">
                  {a.description}
                </p>
              </li>
            ))}
          </ul>
          {card.achievements.length > 6 && (
            <p className="mt-1.5 text-xs text-[var(--color-muted)]">
              +{card.achievements.length - 6} more
            </p>
          )}
        </div>
      )}

      <div className="flex items-center justify-between border-t border-[var(--color-border)] pt-4 text-sm">
        <span className="text-[var(--color-muted)]">Tracked with Jogo</span>
        <Link href="/" className="font-semibold text-[var(--color-teal)]">
          Start your own →
        </Link>
      </div>
      <ReportCardForm username={card.username} />
    </PublicCard>
  );
}

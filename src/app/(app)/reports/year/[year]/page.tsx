import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { format, parseISO } from "date-fns";
import { BackLink } from "@/components/back-link";
import { SharePicture } from "@/components/recap/share-picture";
import { AchievementList } from "@/components/stats/achievement-list";
import { GuestStatsToggle } from "@/components/stats/guest-toggle";
import { SkillHelpLink } from "@/components/stats/skill-help-link";
import { Avatar } from "@/components/ui/avatar";
import { ArrowLeft } from "@/components/ui/icons";
import { formatGameRating } from "@/lib/game-rating-math";
import { INCLUDE_GUESTS_COOKIE, parseIncludeGuests } from "@/lib/guests";
import { formatRatingDelta } from "@/lib/ratings";
import { requireGroupAccess } from "@/lib/session";
import { getGroupCalendarYears } from "@/lib/stats";
import { cn, count, formatWinPct } from "@/lib/utils";
import { MIN_RECAP_GAMES, shortList, yearLabel, type RecapPerson } from "@/lib/year-recap";
import { getYearRecap, parseYear } from "@/lib/year-recap-data";

type Props = { params: Promise<{ year: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const year = parseYear((await params).year);
  return { title: year ? `${year} in games` : "Year in games" };
}

/** Highlights shown before the page gets too long. */
const MAX_HIGHLIGHTS = 24;

const mediaUrl = (key: string) =>
  `/api/media/${key.split("/").map(encodeURIComponent).join("/")}`;

export default async function YearPage({ params }: Props) {
  const year = parseYear((await params).year);
  if (!year) notFound();

  const { group, membership } = await requireGroupAccess();
  const includeGuests = parseIncludeGuests(
    (await cookies()).get(INCLUDE_GUESTS_COOKIE)?.value,
  );
  const [recap, years] = await Promise.all([
    getYearRecap(group.id, membership.id, year, { includeGuests }),
    getGroupCalendarYears(group.id),
  ]);
  const { you } = recap;
  const label = yearLabel(year, new Date());
  const enough = recap.totalGames >= MIN_RECAP_GAMES;
  const youPlayed = you.played + you.coopPlayed;
  // The latest ones, still in the order they happened.
  const highlights = recap.highlights.slice(-MAX_HIGHLIGHTS);

  return (
    <div className="space-y-10">
      <header>
        <BackLink
          href="/reports"
          className="inline-flex min-h-11 items-center text-sm font-medium text-[var(--color-teal)]"
        >
          <ArrowLeft />Back
        </BackLink>
        <p className="mt-3 text-sm font-bold uppercase tracking-[0.18em] text-[var(--color-cyan)]">
          {group.name}
        </p>
        <h1 className="mt-2 font-[family-name:var(--font-display)] text-4xl tracking-tight neon-text">
          {label}
        </h1>
        {years.length > 1 && (
          <nav aria-label="Years" className="mt-3 flex flex-wrap gap-2">
            {years.map((y) => (
              <Link
                key={y}
                href={`/reports/year/${y}`}
                aria-current={y === year ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center rounded-xl border px-4 text-sm font-semibold tabular-nums",
                  y === year
                    ? "border-[var(--color-teal)] text-[var(--color-teal)]"
                    : "border-[var(--color-border)] text-[var(--color-ink-soft)] hover:border-[var(--color-cyan)]/50",
                )}
              >
                {y}
              </Link>
            ))}
          </nav>
        )}
      </header>

      {recap.totalGames === 0 ? (
        <p className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] p-6 text-[var(--color-ink-soft)]">
          No games recorded in {year}.
        </p>
      ) : (
        <>
          <section className="space-y-4">
            <h2 className="font-[family-name:var(--font-display)] text-2xl">The group’s year</h2>
            <dl className="grid grid-cols-3 gap-3">
              <Total label={recap.totalGames === 1 ? "Game" : "Games"} value={recap.totalGames} />
              <Total label={recap.nights === 1 ? "Night" : "Nights"} value={recap.nights} />
              <Total
                label={recap.differentGames === 1 ? "Different game" : "Different games"}
                value={recap.differentGames}
              />
            </dl>
            {!enough && (
              <p className="text-[var(--color-muted)]">
                It takes {MIN_RECAP_GAMES} games in a year to pick out winners and rivalries.
              </p>
            )}
            {enough && recap.mostWins && (
              <div className="neon-panel neon-panel-hot rounded-3xl p-5">
                <h3 className="text-sm font-bold text-[var(--color-amber)]">
                  Most wins · {count(recap.mostWins.wins, "win")}
                  {recap.mostWins.people.length > 1 && " each"}
                </h3>
                <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-3">
                  {recap.mostWins.people.map((p) => (
                    <li key={p.id}>
                      <PersonLink person={p} big />
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {enough && (
              <dl className="grid gap-3 empty:hidden sm:grid-cols-2">
                {recap.mostPlayed && (
                  <Fact label="Most played" detail={count(recap.mostPlayed.times, "time")}>
                    <GameNames games={recap.mostPlayed.games} />
                  </Fact>
                )}
                {recap.biggestNight && (
                  <Fact label="Biggest night" detail={count(recap.biggestNight.count, "game")}>
                    <NightLink dateKey={recap.biggestNight.dateKey} />
                  </Fact>
                )}
                {recap.rivalry && (
                  <Fact label="Top rivalry" detail="Wins against each other">
                    <span className="flex flex-wrap items-center gap-x-3">
                      <PersonLink person={recap.rivalry.a} />
                      <span className="tabular-nums">
                        {recap.rivalry.aWins}–{recap.rivalry.bWins}
                      </span>
                      <PersonLink person={recap.rivalry.b} />
                    </span>
                  </Fact>
                )}
                {recap.coop && (
                  <Fact label="Co-op" detail="As a group, against the game">
                    Won {recap.coop.won} of {recap.coop.played}
                  </Fact>
                )}
              </dl>
            )}
            <div className="flex flex-wrap items-start justify-between gap-3">
              {enough && (
                <SharePicture
                  key={`group-${year}-${includeGuests}`}
                  src={`/reports/year/${year}/picture`}
                  filename={`jogo-${year}.png`}
                  label="Share the group’s year"
                  alt={`${group.name} in ${year}, with the same numbers as above`}
                />
              )}
              <GuestStatsToggle includeGuests={includeGuests} />
            </div>
          </section>

          <section className="space-y-4">
            <h2 className="font-[family-name:var(--font-display)] text-2xl">Your year</h2>
            {youPlayed === 0 ? (
              <p className="text-[var(--color-muted)]">
                You didn’t play any recorded games with {group.name} in {year}.
              </p>
            ) : (
              <>
                {you.played > 0 && (
                  <dl className="grid grid-cols-3 gap-3">
                    <Total label={you.wins === 1 ? "Win" : "Wins"} value={you.wins} />
                    <Total label="Win %" value={formatWinPct(you.wins, you.played)} />
                    <Total label="Played" value={you.played} />
                  </dl>
                )}
                <dl className="grid gap-3 empty:hidden sm:grid-cols-2">
                  {you.bestNight && (
                    <Fact label="Best night" detail={count(you.bestNight.count, "win")}>
                      <NightLink dateKey={you.bestNight.dateKey} />
                    </Fact>
                  )}
                  {you.favorite ? (
                    <Fact
                      label="Favorite game"
                      detail={`You rated it ${formatGameRating(you.favorite.average)}/10`}
                    >
                      <GameNames games={[you.favorite]} />
                    </Fact>
                  ) : (
                    you.mostPlayed && (
                      <Fact label="You played most" detail={count(you.mostPlayed.times, "time")}>
                        <GameNames games={you.mostPlayed.games} />
                      </Fact>
                    )
                  )}
                  {you.rival && (
                    <Fact
                      label="Biggest rival"
                      detail={`You won ${you.rival.wins}, they won ${you.rival.losses}`}
                    >
                      <PersonLink person={you.rival} />
                    </Fact>
                  )}
                  {you.skill && (
                    <Fact label="Skill" detail={<SkillHelpLink />}>
                      <span className="tabular-nums">
                        {`${you.skill.now} (${formatRatingDelta(you.skill.change)} in ${year})`}
                      </span>
                    </Fact>
                  )}
                  {you.coopPlayed > 0 && (
                    <Fact label="Co-op" detail="Games you were in">
                      Won {you.coopWon} of {you.coopPlayed}
                    </Fact>
                  )}
                </dl>
                {recap.achievements.length > 0 && (
                  <div>
                    <h3 className="mb-3 font-semibold text-[var(--color-amber)]">
                      {count(recap.achievements.length, "achievement")}
                    </h3>
                    <AchievementList items={recap.achievements} />
                  </div>
                )}
                {youPlayed >= MIN_RECAP_GAMES && (
                  <SharePicture
                    key={`you-${year}-${includeGuests}`}
                    src={`/reports/year/${year}/picture?who=you`}
                    filename={`jogo-my-${year}.png`}
                    label="Share your year"
                    alt={`Your ${year}, with the same numbers as above`}
                  />
                )}
              </>
            )}
          </section>

          {highlights.length > 0 && (
            <section>
              <h2 className="font-[family-name:var(--font-display)] text-2xl">Highlights</h2>
              {recap.highlights.length > highlights.length && (
                <p className="mt-1 text-sm text-[var(--color-muted)]">
                  The latest {highlights.length} of {recap.highlights.length}.
                </p>
              )}
              <ul className="mt-4 grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {highlights.map((h) => (
                  <li key={h.id}>
                    <Link
                      href={`/history/${h.id}`}
                      className="block overflow-hidden rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] transition hover:border-[var(--color-teal)]/40"
                    >
                      {h.imageKey && (
                        // eslint-disable-next-line @next/next/no-img-element -- private photo
                        <img
                          src={mediaUrl(h.imageKey)}
                          alt=""
                          loading="lazy"
                          className="aspect-video w-full object-cover"
                        />
                      )}
                      <div className="p-4">
                        {h.note && <p className="mb-2 break-words">{h.note}</p>}
                        <p className="text-sm text-[var(--color-muted)]">
                          {h.gameName} · {format(h.playedAt, "MMM d")}
                        </p>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}

function Total({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="flex flex-col-reverse justify-between rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] p-4 sm:p-5">
      <dd className="stat-number mt-1 text-3xl sm:text-5xl">{value}</dd>
      <dt className="text-sm text-[var(--color-muted)]">{label}</dt>
    </div>
  );
}

function Fact({
  label,
  detail,
  children,
}: {
  label: string;
  detail: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-panel)] p-4">
      <dt className="text-sm text-[var(--color-muted)]">{label}</dt>
      <dd className="mt-1 break-words text-lg font-semibold">{children}</dd>
      <dd className="mt-1 text-sm text-[var(--color-muted)]">{detail}</dd>
    </div>
  );
}

const factLink = "inline-flex min-h-11 items-center gap-2 hover:text-[var(--color-teal)]";

function PersonLink({ person, big }: { person: RecapPerson; big?: boolean }) {
  return (
    <Link href={`/players/${person.id}`} className={factLink}>
      <Avatar name={person.name} color={person.color} size={big ? "lg" : "sm"} />
      <span className={cn("min-w-0 break-words", big && "font-[family-name:var(--font-display)] text-2xl")}>
        {person.name}
      </span>
    </Link>
  );
}

function NightLink({ dateKey }: { dateKey: string }) {
  return (
    <Link href={`/nights/${dateKey}`} className={factLink}>
      {format(parseISO(dateKey), "EEEE, MMMM d")}
    </Link>
  );
}

/** One game links to its page; a tie just lists the names. */
function GameNames({ games }: { games: { id: string; name: string }[] }) {
  if (games.length !== 1) return shortList(games.map((g) => g.name));
  return (
    <Link href={`/games/${games[0]!.id}`} className={factLink}>
      {games[0]!.name}
    </Link>
  );
}

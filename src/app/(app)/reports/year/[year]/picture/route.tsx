import { cookies } from "next/headers";
import { format, parseISO } from "date-fns";
import { formatGameRating } from "@/lib/game-rating-math";
import { INCLUDE_GUESTS_COOKIE, parseIncludeGuests } from "@/lib/guests";
import { formatRatingDelta } from "@/lib/ratings";
import { renderRecapPicture } from "@/lib/recap-image";
import { requireGroupAccess } from "@/lib/session";
import { count, formatWinPct } from "@/lib/utils";
import { MIN_RECAP_GAMES, shortList, yearLabel } from "@/lib/year-recap";
import { getYearRecap, parseYear } from "@/lib/year-recap-data";

/** The year as a picture: the group's, or with ?who=you, your own. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ year: string }> },
) {
  const year = parseYear((await params).year);
  if (!year) return new Response("Not found", { status: 404 });

  const { group, membership } = await requireGroupAccess();
  const recap = await getYearRecap(group.id, membership.id, year, {
    includeGuests: parseIncludeGuests((await cookies()).get(INCLUDE_GUESTS_COOKIE)?.value),
  });
  const label = yearLabel(year, new Date());
  const night = (n: { dateKey: string; count: number }, unit: string) =>
    `${format(parseISO(n.dateKey), "MMM d")} (${count(n.count, unit)})`;

  if (new URL(request.url).searchParams.get("who") === "you") {
    const { you } = recap;
    if (you.played + you.coopPlayed < MIN_RECAP_GAMES) {
      return new Response("Not found", { status: 404 });
    }
    const achievements = recap.achievements.length;
    return renderRecapPicture(
      {
        eyebrow: `${group.name} · ${label}`,
        title: `${membership.displayName}’s year`,
        stats:
          you.played > 0
            ? [
                { label: you.wins === 1 ? "win" : "wins", value: String(you.wins) },
                { label: "win rate", value: formatWinPct(you.wins, you.played) },
                { label: "played", value: String(you.played) },
              ]
            : [{ label: "co-op games", value: String(you.coopPlayed) }],
        hero: you.rival && {
          label: "Biggest rival",
          names: you.rival.name,
          detail: `${you.rival.wins}–${you.rival.losses}`,
          faces: [you.rival],
        },
        rows: [
          ...(you.bestNight ? [{ label: "Best night", value: night(you.bestNight, "win") }] : []),
          ...(you.favorite
            ? [
                {
                  label: `Favorite (${formatGameRating(you.favorite.average)}/10)`,
                  value: you.favorite.name,
                },
              ]
            : you.mostPlayed
              ? [
                  {
                    label: `Played ${count(you.mostPlayed.times, "time")}`,
                    value: shortList(you.mostPlayed.games.map((g) => g.name), 2),
                  },
                ]
              : []),
          ...(you.skill
            ? [
                {
                  label: "Skill",
                  value: `${you.skill.now} (${formatRatingDelta(you.skill.change)})`,
                },
              ]
            : []),
          ...(you.coopPlayed > 0
            ? [{ label: "Co-op", value: `Won ${you.coopWon} of ${you.coopPlayed}` }]
            : []),
          ...(achievements > 0
            ? [{ label: "Achievements", value: String(achievements) }]
            : []),
        ],
      },
      `jogo-my-${year}.png`,
    );
  }

  if (recap.totalGames < MIN_RECAP_GAMES) return new Response("Not found", { status: 404 });
  const { mostWins, mostPlayed, biggestNight, rivalry, coop } = recap;
  return renderRecapPicture(
    {
      eyebrow: group.name,
      title: label,
      stats: [
        { label: "games", value: String(recap.totalGames) },
        { label: recap.nights === 1 ? "night" : "nights", value: String(recap.nights) },
        {
          label: recap.differentGames === 1 ? "different game" : "different games",
          value: String(recap.differentGames),
        },
      ],
      hero: mostWins && {
        label: "Most wins",
        names: shortList(mostWins.people.map((p) => p.name)),
        detail: `${count(mostWins.wins, "win")}${mostWins.people.length > 1 ? " each" : ""}`,
        faces: mostWins.people,
      },
      rows: [
        ...(mostPlayed
          ? [
              {
                label: `Played ${count(mostPlayed.times, "time")}`,
                value: shortList(mostPlayed.games.map((g) => g.name), 2),
              },
            ]
          : []),
        ...(biggestNight ? [{ label: "Biggest night", value: night(biggestNight, "game") }] : []),
        ...(rivalry
          ? [
              {
                label: "Top rivalry",
                value: `${rivalry.a.name} ${rivalry.aWins}–${rivalry.bWins} ${rivalry.b.name}`,
              },
            ]
          : []),
        ...(coop ? [{ label: "Co-op", value: `Won ${coop.won} of ${coop.played}` }] : []),
      ],
    },
    `jogo-${year}.png`,
  );
}

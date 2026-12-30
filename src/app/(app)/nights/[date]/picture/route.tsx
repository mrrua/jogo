import { cookies } from "next/headers";
import { format, parseISO } from "date-fns";
import { INCLUDE_GUESTS_COOKIE, parseIncludeGuests } from "@/lib/guests";
import { summarizeNight } from "@/lib/nights";
import { describeResult } from "@/lib/outcome";
import { renderRecapPicture } from "@/lib/recap-image";
import { requireGroupAccess } from "@/lib/session";
import { getNightDetail } from "@/lib/stats";
import { count } from "@/lib/utils";
import { shortList } from "@/lib/year-recap";

/** One game night as a picture. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ date: string }> },
) {
  const { date } = await params;
  const { group } = await requireGroupAccess();
  const night = await getNightDetail(group.id, date);
  if (!night || night.sessions.length === 0) {
    return new Response("Not found", { status: 404 });
  }

  const nameGuests = parseIncludeGuests(
    (await cookies()).get(INCLUDE_GUESTS_COOKIE)?.value,
  );
  const { sessions } = night;
  type Seat = (typeof sessions)[number]["players"][number];
  const named = (seat: Seat) => nameGuests || !seat.member.isGuest;
  /** Names, with guests only counted unless the group includes them. */
  const namesOf = (seats: Seat[]) => {
    const guests = seats.filter((s) => !named(s)).length;
    return [
      ...seats.filter(named).map((s) => s.member.displayName),
      ...(guests > 0 ? [count(guests, "guest")] : []),
    ];
  };

  const summary = summarizeNight(sessions);
  const seats = new Map(
    sessions.flatMap((s) => s.players.map((p) => [p.memberId, p] as const)),
  );
  const leaders = summary.leaderIds.map((id) => seats.get(id)!);

  return renderRecapPicture(
    {
      eyebrow: `${group.name} · Game night`,
      title: format(parseISO(date), "EEEE, MMMM d"),
      stats: [
        { label: sessions.length === 1 ? "game" : "games", value: String(sessions.length) },
        { label: summary.playerCount === 1 ? "player" : "players", value: String(summary.playerCount) },
      ],
      // One game already says who won it.
      hero:
        sessions.length > 1 && leaders.length > 0
          ? {
              label: "Most wins",
              names: shortList(namesOf(leaders)),
              detail: `${count(summary.mostWins, "win")}${leaders.length > 1 ? " each" : ""}`,
              faces: leaders
                .filter(named)
                .map((s) => ({ name: s.member.displayName, color: s.member.avatarColor })),
            }
          : null,
      rows: sessions.map((s) => {
        const winners = s.players.filter((p) => p.isWinner);
        const team = winners[0]?.team ?? null;
        const result = describeResult(
          // Team games read best as the people who won.
          s.outcomeMode === "team" ? "winner" : s.outcomeMode,
          winners.length > 0
            ? [{ memberNameSnapshot: shortList(namesOf(winners)), isWinner: true, team }]
            : [],
        );
        return { label: s.gameNameSnapshot, value: result ?? "No winner" };
      }),
    },
    `jogo-${date}.png`,
  );
}

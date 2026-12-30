import { localDateKey } from "@/lib/calendar";
import { averageRating } from "@/lib/game-rating-math";
import { isCompetitiveMode } from "@/lib/outcome";
import { START_RATING, computeRatings } from "@/lib/ratings";

/** Fewer games than this in a year and there's no story to tell yet. */
export const MIN_RECAP_GAMES = 3;
/** Games one of the two won, before calling it a rivalry. */
const MIN_RIVALRY_GAMES = 3;

export type RecapSession = {
  id: string;
  gameId: string;
  gameNameSnapshot: string;
  playedAt: Date;
  outcomeMode: string;
  highlightNote: string | null;
  highlightImageKey: string | null;
  players: {
    memberId: string;
    isWinner: boolean;
    placement: number | null;
    team: number | null;
  }[];
};

export type RecapPerson = { id: string; name: string; color: string };
type RecapMember = RecapPerson & { isGuest: boolean };
type RecapNight = { dateKey: string; count: number };

export type YearRecap = ReturnType<typeof computeYearRecap>;

/** Everything tied for the highest count, or null when none reaches `min`. */
function topOf(counts: Map<string, number>, min: number) {
  const value = Math.max(0, ...counts.values());
  if (value < min) return null;
  return { value, keys: [...counts].filter(([, n]) => n === value).map(([k]) => k) };
}

const add = (counts: Map<string, number>, key: string) =>
  counts.set(key, (counts.get(key) ?? 0) + 1);

/** The night with the most, the latest one if they tie. */
function topNight(counts: Map<string, number>, min: number): RecapNight | null {
  const top = topOf(counts, min);
  return top ? { dateKey: top.keys.sort().at(-1)!, count: top.value } : null;
}

/** Did these two play against each other, and did exactly one of them win? */
function decided(
  a: RecapSession["players"][number],
  b: RecapSession["players"][number],
) {
  const teammates = a.team != null && a.team === b.team;
  return !teammates && a.isWinner !== b.isWinner;
}

/**
 * One calendar year of a group's games, and of one player's.
 *
 * `history` is every game up to the end of that year, oldest first, because
 * Skill builds on the years before. Anything without enough games behind it is
 * null, so the page can leave it out.
 */
export function computeYearRecap(
  history: RecapSession[],
  members: RecapMember[],
  options: {
    year: number;
    /** Whose own year to add. */
    memberId: string;
    includeGuests: boolean;
    /** That player's ratings of games played this year. */
    ratings: { gameId: string; rating: number }[];
  },
) {
  const { year, memberId, includeGuests } = options;
  const people = new Map(members.map((m) => [m.id, m]));
  const person = (id: string): RecapPerson[] => {
    const m = people.get(id);
    return m ? [{ id: m.id, name: m.name, color: m.color }] : [];
  };
  const counted = (id: string) => includeGuests || !people.get(id)?.isGuest;

  const sessions = history.filter((s) => s.playedAt.getFullYear() === year);
  const earlier = history.filter((s) => s.playedAt.getFullYear() < year);
  const competitive = sessions.filter((s) => isCompetitiveMode(s.outcomeMode));
  const coop = sessions.filter((s) => !isCompetitiveMode(s.outcomeMode));

  const gameNames = new Map(sessions.map((s) => [s.gameId, s.gameNameSnapshot]));
  const game = (id: string) => ({ id, name: gameNames.get(id) ?? "Game" });

  // ── The group ──
  const nights = new Map<string, number>();
  const plays = new Map<string, number>();
  for (const s of sessions) {
    add(nights, localDateKey(s.playedAt));
    add(plays, s.gameId);
  }
  const wins = new Map<string, number>();
  const pairs = new Map<string, { a: string; b: string; aWins: number; bWins: number }>();
  for (const s of competitive) {
    const players = s.players
      .filter((p) => counted(p.memberId))
      .sort((a, b) => (a.memberId < b.memberId ? -1 : 1));
    players.forEach((a, i) => {
      if (a.isWinner) add(wins, a.memberId);
      for (const b of players.slice(i + 1)) {
        if (!decided(a, b)) continue;
        const key = `${a.memberId}::${b.memberId}`;
        const pair = pairs.get(key) ?? { a: a.memberId, b: b.memberId, aWins: 0, bWins: 0 };
        if (a.isWinner) pair.aWins += 1;
        else pair.bWins += 1;
        pairs.set(key, pair);
      }
    });
  }
  const topWins = competitive.length >= MIN_RECAP_GAMES ? topOf(wins, 1) : null;
  const topPlays = topOf(plays, 2);
  // The most games between them, then the closest.
  const closest = [...pairs.values()]
    .filter((p) => p.aWins + p.bWins >= MIN_RIVALRY_GAMES)
    .sort(
      (x, y) =>
        y.aWins + y.bWins - (x.aWins + x.bWins) ||
        Math.abs(x.aWins - x.bWins) - Math.abs(y.aWins - y.bWins),
    )[0];
  const rivals = closest ? [...person(closest.a), ...person(closest.b)] : [];

  // ── One player ──
  const mine = (list: RecapSession[]) =>
    list.flatMap((s) => {
      const seat = s.players.find((p) => p.memberId === memberId);
      return seat ? [{ session: s, seat }] : [];
    });
  const myGames = mine(competitive);
  const myCoop = mine(coop);
  const myNights = new Map<string, number>();
  const against = new Map<string, { wins: number; losses: number }>();
  for (const { session, seat } of myGames) {
    if (seat.isWinner) add(myNights, localDateKey(session.playedAt));
    for (const other of session.players) {
      if (other.memberId === memberId || !counted(other.memberId) || !decided(seat, other)) continue;
      const row = against.get(other.memberId) ?? { wins: 0, losses: 0 };
      if (seat.isWinner) row.wins += 1;
      else row.losses += 1;
      against.set(other.memberId, row);
    }
  }
  const rival = [...against]
    .filter(([, r]) => r.wins + r.losses >= MIN_RIVALRY_GAMES)
    .sort(
      ([, x], [, y]) =>
        y.wins + y.losses - (x.wins + x.losses) ||
        Math.abs(x.wins - x.losses) - Math.abs(y.wins - y.losses),
    )
    .flatMap(([id, record]) => person(id).map((p) => ({ ...p, ...record })))[0];

  // The game they rated highest; without ratings, the one they played most.
  const rated = new Map<string, number[]>();
  for (const r of options.ratings) {
    rated.set(r.gameId, [...(rated.get(r.gameId) ?? []), r.rating]);
  }
  const best = [...rated]
    .map(([id, all]) => ({ ...game(id), average: averageRating(all)!, times: all.length }))
    .sort(
      (a, b) => b.average - a.average || b.times - a.times || a.name.localeCompare(b.name),
    )[0];
  const myPlays = new Map<string, number>();
  for (const { session } of [...myGames, ...myCoop]) add(myPlays, session.gameId);
  const myTop = topOf(myPlays, 2);

  const after = computeRatings([...earlier, ...sessions]).byMember.get(memberId);
  const before = computeRatings(earlier).byMember.get(memberId);
  // Rounded first, so the change always matches the two numbers people see.
  const skillNow = after ? Math.round(after.rating) : 0;

  return {
    year,
    totalGames: sessions.length,
    nights: nights.size,
    differentGames: plays.size,
    mostWins: topWins
      ? { wins: topWins.value, people: topWins.keys.flatMap(person) }
      : null,
    mostPlayed: topPlays
      ? { times: topPlays.value, games: topPlays.keys.map(game) }
      : null,
    biggestNight: topNight(nights, 2),
    rivalry:
      closest && rivals.length === 2
        ? { a: rivals[0]!, b: rivals[1]!, aWins: closest.aWins, bWins: closest.bWins }
        : null,
    coop:
      coop.length >= 2
        ? {
            played: coop.length,
            won: coop.filter((s) => s.players.some((p) => p.isWinner)).length,
          }
        : null,
    highlights: sessions
      .filter((s) => s.highlightImageKey || s.highlightNote?.trim())
      .map((s) => ({
        id: s.id,
        gameName: s.gameNameSnapshot,
        playedAt: s.playedAt,
        note: s.highlightNote?.trim() || null,
        imageKey: s.highlightImageKey,
      })),
    you: {
      played: myGames.length,
      wins: myGames.filter((g) => g.seat.isWinner).length,
      coopPlayed: myCoop.length,
      coopWon: myCoop.filter((g) => g.seat.isWinner).length,
      bestNight: topNight(myNights, 2),
      favorite: best ? { id: best.id, name: best.name, average: best.average } : null,
      mostPlayed: myTop ? { times: myTop.value, games: myTop.keys.map(game) } : null,
      rival: rival ?? null,
      skill:
        after && !after.provisional && myGames.length > 0
          ? {
              now: skillNow,
              // In their first year, from the number everyone starts with.
              change: skillNow - Math.round(before?.rating ?? START_RATING),
            }
          : null,
    },
  };
}

/** Around New Year, the year worth looking back on: Dec 15 to Jan 31. */
export function recapSeasonYear(now: Date): number | null {
  if (now.getMonth() === 11 && now.getDate() >= 15) return now.getFullYear();
  if (now.getMonth() === 0) return now.getFullYear() - 1;
  return null;
}

/** "2026 so far" until the year is over. */
export function yearLabel(year: number, now: Date) {
  return year === now.getFullYear() ? `${year} so far` : String(year);
}

/** "Ana", "Ana & Ben", "Ana, Ben & 3 more". */
export function shortList(names: string[], max = 3) {
  const shown = names.length > max ? names.slice(0, max - 1) : names;
  const last = names.length > max ? `${names.length - shown.length} more` : null;
  const all = last ? [...shown, last] : shown;
  return all.length <= 1 ? (all[0] ?? "") : `${all.slice(0, -1).join(", ")} & ${all.at(-1)}`;
}

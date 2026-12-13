/** Filtering and sorting for the Games page (shared by server and client). */

export const GAME_SORTS = {
  name: "Name (A–Z)",
  played: "Most played",
  recent: "Recently played",
  stale: "Not played lately",
  mine: "My rating",
  bgg: "BGG rating",
  players: "Fewest players needed",
  time: "Shortest play time",
  weight: "Lightest first",
} as const;
export type GameSort = keyof typeof GAME_SORTS;

export type GameFilterValues = {
  q: string;
  show: "" | "all";
  category: string;
  players: string;
  coop: "" | "1";
  time: "" | "short" | "medium" | "long";
  sort: GameSort;
  view: "" | "compact";
  /** Comma-separated member ids. */
  people: string;
  /** "" = games all of them have played; "new" = games none of them have. */
  peopleMode: "" | "new";
};

export const PLAY_TIMES = {
  short: "Under 30 min",
  medium: "30–60 min",
  long: "Over an hour",
} as const;

export function parseGameFilters(params: Record<string, string | undefined>): GameFilterValues {
  const sort = params.sort && params.sort in GAME_SORTS ? (params.sort as GameSort) : "name";
  return {
    q: params.q?.trim() ?? "",
    // Old links used ?all=1 for the full catalog.
    show: params.show === "all" || params.all === "1" ? "all" : "",
    category: params.category?.trim() ?? "",
    players: /^[1-8]$/.test(params.players ?? "") ? params.players! : "",
    coop: params.coop === "1" ? "1" : "",
    time:
      params.time === "short" || params.time === "medium" || params.time === "long"
        ? params.time
        : "",
    sort,
    view: params.view === "compact" ? "compact" : "",
    people: (params.people ?? "")
      .split(",")
      .map((id) => id.trim())
      .filter((id) => /^[a-z0-9]+$/i.test(id))
      .join(","),
    peopleMode: params.peopleMode === "new" ? "new" : "",
  };
}

type ListGame = {
  id: string;
  name: string;
  category: string;
  minPlayers: number | null;
  maxPlayers: number | null;
  minPlaytime: number | null;
  maxPlaytime: number | null;
  bggRating: number | null;
  bggWeight: number | null;
  isCooperative: boolean | null;
};

/** True when the game is known to support n players ("8" means 8 or more). */
export function fitsPlayers(game: ListGame, n: number) {
  const { minPlayers: min, maxPlayers: max } = game;
  if (min == null && max == null) return false;
  if (n >= 8) return (max ?? min ?? 0) >= 8;
  return (min ?? 1) <= n && n <= (max ?? Infinity);
}

/** Typical length: the box's upper play time, else its lower one. */
function typicalPlaytime(game: ListGame) {
  return game.maxPlaytime ?? game.minPlaytime;
}

export function fitsPlayTime(game: ListGame, band: "short" | "medium" | "long") {
  const t = typicalPlaytime(game);
  if (t == null) return false;
  if (band === "short") return t <= 30;
  if (band === "medium") return t > 30 && t <= 60;
  return t > 60;
}

export function filterAndSortGames<T extends ListGame>(
  games: T[],
  values: GameFilterValues,
  ctx: {
    plays: (id: string) => number;
    lastPlayed: (id: string) => Date | null;
    myRating: (id: string) => number | null;
    /** Member ids who have played the game (in this group). */
    playedBy?: (id: string) => Set<string>;
  },
): T[] {
  const n = Number(values.players);
  const people = values.people ? values.people.split(",") : [];
  const fitsPeople = (id: string) => {
    if (people.length === 0 || !ctx.playedBy) return true;
    const who = ctx.playedBy(id);
    return values.peopleMode === "new"
      ? people.every((m) => !who.has(m))
      : people.every((m) => who.has(m));
  };
  const list = games.filter(
    (g) =>
      (!values.category || g.category === values.category) &&
      (!values.players || fitsPlayers(g, n)) &&
      (!values.coop || g.isCooperative === true) &&
      (!values.time || fitsPlayTime(g, values.time)) &&
      fitsPeople(g.id),
  );

  // Missing values sort last, whatever the direction.
  const by =
    (get: (g: T) => number | null | undefined, dir: 1 | -1) =>
    (a: T, b: T) => {
      const va = get(a);
      const vb = get(b);
      if (va == null && vb == null) return 0;
      if (va == null) return 1;
      if (vb == null) return -1;
      return (va - vb) * dir;
    };
  const name = (a: T, b: T) => a.name.localeCompare(b.name);

  const primary: Record<GameSort, ((a: T, b: T) => number) | null> = {
    name: null,
    played: by((g) => ctx.plays(g.id) || null, -1),
    recent: by((g) => ctx.lastPlayed(g.id)?.getTime(), -1),
    // Longest since last played first; never-played games go last.
    stale: by((g) => ctx.lastPlayed(g.id)?.getTime(), 1),
    mine: by((g) => ctx.myRating(g.id), -1),
    bgg: by((g) => g.bggRating, -1),
    players: by((g) => g.minPlayers, 1),
    time: by((g) => g.minPlaytime ?? g.maxPlaytime, 1),
    weight: by((g) => g.bggWeight, 1),
  };
  const first = primary[values.sort];
  return list.sort((a, b) => (first ? first(a, b) : 0) || name(a, b));
}

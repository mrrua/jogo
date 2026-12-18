import Link from "next/link";
import { createGameFormAction } from "@/lib/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { prisma } from "@/lib/db";
import { requireGroupAccess } from "@/lib/session";
import { getGroupGameSummaries } from "@/lib/stats";
import { GAME_CATEGORIES } from "@/lib/validations";
import { getGroupDuplicateSuggestions, visibleGamesWhere } from "@/lib/games";
import { isBggConfigured } from "@/lib/bgg";
import { AddGameFromBgg } from "@/components/games/bgg-search";
import { GamesFilters } from "@/components/games/games-filters";
import { GameCard, GameRow, GameRowHeader } from "@/components/games/game-card";
import { getMemberFavouriteGames } from "@/lib/game-ratings";
import { filterAndSortGames, parseGameFilters } from "@/lib/game-list";

export const metadata = { title: "Games" };

export default async function GamesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { group, isOwner, membership } = await requireGroupAccess();
  const params = await searchParams;
  const filters = parseGameFilters(params);
  const q = filters.q.toLowerCase();
  const showAll = filters.show === "all";

  const [statsMap, duplicates, myRatings, members] = await Promise.all([
    getGroupGameSummaries(group.id),
    isOwner ? getGroupDuplicateSuggestions(group.id) : Promise.resolve([]),
    getMemberFavouriteGames(membership.id),
    prisma.member.findMany({
      where: { groupId: group.id },
      select: {
        id: true,
        avatarColor: true,
        displayName: true,
        retiredAt: true,
        isGuest: true,
      },
      orderBy: { displayName: "asc" },
    }),
  ]);
  const colors = new Map(members.map((m) => [m.id, m.avatarColor]));
  const myRatingById = new Map(myRatings.map((r) => [r.gameId, r.average]));

  const scope = showAll
    ? visibleGamesWhere(group.id)
    : { id: { in: [...statsMap.keys()] } };
  const games = await prisma.game.findMany({
    where: q
      ? { AND: [scope, { nameNormalized: { contains: q } }] }
      : scope,
    orderBy: { name: "asc" },
  });

  const visibleGames = filterAndSortGames(games, filters, {
    plays: (id) => statsMap.get(id)?.timesPlayed ?? 0,
    lastPlayed: (id) => statsMap.get(id)?.lastPlayedAt ?? null,
    myRating: (id) => myRatingById.get(id) ?? null,
    playedBy: (id) =>
      new Set(statsMap.get(id)?.players.map((p) => p.memberId) ?? []),
  });
  // Current members first, guests after; retired players aren't offered.
  const filterMembers = members
    .filter((m) => !m.retiredAt)
    .sort((a, b) => Number(a.isGuest) - Number(b.isGuest))
    .map((m) => ({ id: m.id, name: m.displayName, color: m.avatarColor }));
  const categories = [
    ...new Set([...GAME_CATEGORIES, ...games.map((g) => g.category)]),
  ];

  return (
    <div className="space-y-8">
      <header>
        <h1 className="font-[family-name:var(--font-display)] text-4xl tracking-tight">
          Games
        </h1>
        <p className="mt-2 text-[var(--color-muted)]">
          {showAll
            ? "Browsing BoardGameGeek games in Jogo plus everything your group has added or played."
            : "Games this group has played. Switch Show to Full catalog to browse everything."}
        </p>
      </header>

      {params.deleted === "1" && (
        <p className="rounded-2xl border border-[var(--color-teal)]/40 bg-[var(--color-panel)] px-4 py-3 text-sm">
          Game deleted.
        </p>
      )}

      {duplicates.length > 0 && (
        <section className="rounded-3xl border border-[var(--color-amber)]/40 bg-[var(--color-panel)] p-5 space-y-3">
          <div>
            <h2 className="font-[family-name:var(--font-display)] text-xl">
              Possible duplicates
            </h2>
            <p className="text-sm text-[var(--color-muted)]">
              These look like the same game entered twice. Merging puts all
              the plays under one name.
            </p>
          </div>
          <ul className="divide-y divide-[var(--color-divider)]">
            {duplicates.map(({ keep, merge }) => (
              <li
                key={`${merge.id}-${keep.id}`}
                className="flex items-center justify-between gap-3 py-2.5"
              >
                <span className="min-w-0 text-sm">
                  <strong>{merge.name}</strong>{" "}
                  <span className="text-[var(--color-muted)]">
                    ({merge.plays}) → 
                  </span>{" "}
                  <strong>{keep.name}</strong>{" "}
                  <span className="text-[var(--color-muted)]">({keep.plays})</span>
                </span>
                <Link
                  href={`/games/${merge.id}?merge=${keep.id}#merge`}
                  className="shrink-0 text-sm font-semibold text-[var(--color-teal)]"
                >
                  Review →
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <details className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] p-5 group">
        <summary className="cursor-pointer font-medium list-none flex items-center justify-between">
          Add a game
          <span className="text-[var(--color-muted)] group-open:rotate-45 transition">
            +
          </span>
        </summary>
{isBggConfigured() ? (
          <div className="mt-4 space-y-4">
            <p className="text-sm text-[var(--color-muted)]">
              Find it on BoardGameGeek to fill in players, play time, and box
              art automatically.
            </p>
            <AddGameFromBgg />
            <details className="rounded-2xl border border-[var(--color-border)] p-4">
              <summary className="cursor-pointer text-sm font-medium">
                Not on BoardGameGeek? Add it by hand
              </summary>
                      <form action={createGameFormAction} className="mt-3 space-y-3">
          <div>
            <Label htmlFor="name">Name</Label>
            <Input id="name" name="name" required />
          </div>
          <div>
            <Label htmlFor="category">Category</Label>
            <select
              id="category"
              name="category"
              className="w-full h-11 rounded-xl border border-[var(--color-border)] px-3 bg-[var(--color-panel)]"
              defaultValue="Board game"
            >
              {GAME_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label htmlFor="description">Description</Label>
            <Input id="description" name="description" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="minPlayers">Min players</Label>
              <Input id="minPlayers" name="minPlayers" type="number" min={1} />
            </div>
            <div>
              <Label htmlFor="maxPlayers">Max players</Label>
              <Input id="maxPlayers" name="maxPlayers" type="number" min={1} />
            </div>
          </div>
          <Button type="submit">Save game</Button>
        </form>
            </details>
          </div>
        ) : (
                  <form action={createGameFormAction} className="mt-4 space-y-3">
          <div>
            <Label htmlFor="name">Name</Label>
            <Input id="name" name="name" required />
          </div>
          <div>
            <Label htmlFor="category">Category</Label>
            <select
              id="category"
              name="category"
              className="w-full h-11 rounded-xl border border-[var(--color-border)] px-3 bg-[var(--color-panel)]"
              defaultValue="Board game"
            >
              {GAME_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label htmlFor="description">Description</Label>
            <Input id="description" name="description" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="minPlayers">Min players</Label>
              <Input id="minPlayers" name="minPlayers" type="number" min={1} />
            </div>
            <div>
              <Label htmlFor="maxPlayers">Max players</Label>
              <Input id="maxPlayers" name="maxPlayers" type="number" min={1} />
            </div>
          </div>
          <Button type="submit">Save game</Button>
        </form>
        )}
      </details>

      <GamesFilters
        values={filters}
        categories={categories}
        shownCount={visibleGames.length}
        members={filterMembers}
      />

      {visibleGames.length === 0 ? (
        <p className="text-[var(--color-muted)]">
          {games.length > 0
            ? "No games match these filters."
            : showAll || q
              ? "No games match that search."
              : "No games played yet. Record one, or switch Show to Full catalog."}
        </p>
      ) : filters.view === "compact" ? (
        <div className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] overflow-hidden">
          <GameRowHeader />
          <ul className="divide-y divide-[var(--color-divider)] border-t border-[var(--color-divider)]">
            {visibleGames.map((game) => (
              <li key={game.id}>
                <GameRow
                  game={game}
                  summary={statsMap.get(game.id) ?? null}
                  myRating={myRatingById.get(game.id) ?? null}
                />
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <ul className="space-y-3">
          {visibleGames.map((game) => (
            <li key={game.id}>
              <GameCard
                game={game}
                summary={statsMap.get(game.id) ?? null}
                myRating={myRatingById.get(game.id) ?? null}
                colors={colors}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

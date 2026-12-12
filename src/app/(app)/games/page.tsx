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

export const metadata = { title: "Games" };

export default async function GamesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; all?: string; deleted?: string }>;
}) {
  const { group, isOwner } = await requireGroupAccess();
  const params = await searchParams;
  const q = params.q?.trim().toLowerCase() ?? "";
  const showAll = params.all === "1" || q.length > 0;

  const [statsMap, duplicates] = await Promise.all([
    getGroupGameSummaries(group.id),
    isOwner ? getGroupDuplicateSuggestions(group.id) : Promise.resolve([]),
  ]);

  const games = await prisma.game.findMany({
    where: q
      ? {
          AND: [
            visibleGamesWhere(group.id),
            {
              OR: [
                { nameNormalized: { contains: q } },
                { category: { contains: params.q!.trim() } },
              ],
            },
          ],
        }
      : showAll
        ? visibleGamesWhere(group.id)
        : { id: { in: [...statsMap.keys()] } },
    orderBy: { name: "asc" },
  });

  const visibleGames = games;

  return (
    <div className="space-y-8">
      <header>
        <h1 className="font-[family-name:var(--font-display)] text-4xl tracking-tight">
          Games
        </h1>
        <p className="mt-2 text-[var(--color-muted)]">
          {showAll
            ? "Browsing BoardGameGeek games in Jogo plus everything your group has added or played."
            : "Games this group has played. Search or browse the full catalog anytime."}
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
          <ul className="divide-y divide-white/5">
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

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <form className="flex flex-1 gap-2">
          <Input
            name="q"
            defaultValue={params.q ?? ""}
            placeholder="Search catalog…"
            className="max-w-md"
          />
          <Button type="submit" variant="secondary">
            Search
          </Button>
        </form>
        {!q && (
          <Link
            href={showAll ? "/games" : "/games?all=1"}
            className="text-sm font-medium text-[var(--color-teal)] whitespace-nowrap"
          >
            {showAll ? "Show played only" : "Browse full catalog"}
          </Link>
        )}
      </div>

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

      {visibleGames.length === 0 ? (
        <p className="text-[var(--color-muted)]">
          {q
            ? "No games match that search."
            : "No games played yet — record one, or browse the full catalog."}
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {visibleGames.map((game) => {
            const stats = statsMap.get(game.id);
            const played = stats?.timesPlayed ?? 0;
            return (
              <li key={game.id}>
                <Link
                  href={`/games/${game.id}`}
                  className="block rounded-3xl border border-[var(--color-border)] p-5 bg-[var(--color-panel)] hover:border-[var(--color-teal)]/50 transition"
                >
                  <div className="flex items-start justify-between gap-3">
                    {game.thumbnailUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={game.thumbnailUrl}
                        alt=""
                        loading="lazy"
                        className="h-14 w-14 shrink-0 rounded-xl border border-[var(--color-border)] bg-[var(--color-sand-deep)] object-cover"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-lg">{game.name}</p>
                      <p className="text-sm text-[var(--color-teal)]">
                        {game.category}
                      </p>
                    </div>
                    <span className="text-sm tabular-nums text-[var(--color-muted)]">
                      {played} played
                    </span>
                  </div>
                  {game.description && (
                    <p className="mt-2 text-sm text-[var(--color-ink-soft)] line-clamp-2">
                      {game.description}
                    </p>
                  )}
                  {stats && stats.topWinners.length > 0 && (
                    <p className="mt-3 text-sm text-[var(--color-muted)]">
                      Top winner
                      {stats.topWinners.length > 1 ? "s" : ""}:{" "}
                      {stats.topWinners.map((w) => w.name).join(" · ")} (
                      {stats.topWinners[0]!.wins})
                    </p>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

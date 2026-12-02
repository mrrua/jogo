import { createGameFormAction } from "@/lib/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { prisma } from "@/lib/db";
import { requireFamilyAccess } from "@/lib/session";
import { getGameStats } from "@/lib/stats";
import { GAME_CATEGORIES } from "@/lib/validations";

export const metadata = { title: "Games" };

export default async function GamesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; highlight?: string }>;
}) {
  const { family } = await requireFamilyAccess();
  const params = await searchParams;
  const q = params.q?.trim().toLowerCase() ?? "";

  const games = await prisma.game.findMany({
    where: q
      ? {
          OR: [
            { nameNormalized: { contains: q } },
            { category: { contains: params.q!.trim() } },
          ],
        }
      : undefined,
    orderBy: { name: "asc" },
  });

  const statsByGame = await Promise.all(
    games.map(async (game) => ({
      gameId: game.id,
      stats: await getGameStats(family.id, game.id),
    })),
  );
  const statsMap = new Map(statsByGame.map((s) => [s.gameId, s.stats]));

  return (
    <div className="space-y-8">
      <header>
        <h1 className="font-[family-name:var(--font-display)] text-4xl tracking-tight">
          Games
        </h1>
        <p className="mt-2 text-[var(--color-muted)]">
          Shared catalog for every family on Jogo.
        </p>
      </header>

      <form className="flex gap-2">
        <Input
          name="q"
          defaultValue={params.q ?? ""}
          placeholder="Search games…"
          className="max-w-md"
        />
        <Button type="submit" variant="secondary">
          Search
        </Button>
      </form>

      <details className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] p-5 group">
        <summary className="cursor-pointer font-medium list-none flex items-center justify-between">
          Add a game
          <span className="text-[var(--color-muted)] group-open:rotate-45 transition">
            +
          </span>
        </summary>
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
      </details>

      <ul className="grid gap-3 sm:grid-cols-2">
        {games.map((game) => {
          const stats = statsMap.get(game.id);
          const highlighted = params.highlight === game.id;
          return (
            <li
              key={game.id}
              id={game.id}
              className={`rounded-3xl border p-5 bg-[var(--color-panel)] ${
                highlighted
                  ? "border-[var(--color-teal)] shadow-[var(--glow-lime)]"
                  : "border-[var(--color-border)]"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-medium text-lg">{game.name}</p>
                  <p className="text-sm text-[var(--color-teal)]">
                    {game.category}
                  </p>
                </div>
                <span className="text-sm tabular-nums text-[var(--color-muted)]">
                  {stats?.timesPlayed ?? 0} played
                </span>
              </div>
              {game.description && (
                <p className="mt-2 text-sm text-[var(--color-ink-soft)]">
                  {game.description}
                </p>
              )}
              {stats?.mostFrequentWinner && (
                <p className="mt-3 text-sm text-[var(--color-muted)]">
                  Top winner: {stats.mostFrequentWinner.name} (
                  {stats.mostFrequentWinner.wins})
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

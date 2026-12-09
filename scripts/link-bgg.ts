/**
 * Link existing catalog games to BoardGameGeek.
 *
 *   npx tsx scripts/link-bgg.ts          # dry run: lists suggested matches
 *   npx tsx scripts/link-bgg.ts --apply  # links them
 *
 * Uses DATABASE_URL and BGG_API_TOKEN from .env. Only games with no BGG link are
 * considered, and only exact-name matches are suggested (the most-rated one when
 * several share the name). Games with no exact match are listed so an owner can
 * link them by hand from the game's page.
 *
 * Box art isn't downloaded here (this may not run on the server that stores
 * it). Linked games are marked as never synced, so the server fetches their art
 * and fresh data the first time someone opens each game's page.
 */
import "dotenv/config";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../src/generated/prisma/client";
import { bestBggMatch, bggGameColumns } from "../src/lib/bgg-core";
import { getMysqlConfig } from "../src/lib/db-config";

async function main() {
  const apply = process.argv.includes("--apply");
  if (!process.env.BGG_API_TOKEN?.trim()) {
    throw new Error("Set BGG_API_TOKEN in .env first.");
  }
  const prisma = new PrismaClient({ adapter: new PrismaMariaDb(getMysqlConfig()) });

  const games = await prisma.game.findMany({
    where: { bggId: null },
    select: {
      id: true,
      name: true,
      description: true,
      minPlayers: true,
      maxPlayers: true,
      imageUrl: true,
      thumbnailUrl: true,
      _count: { select: { sessions: true } },
    },
    orderBy: { name: "asc" },
  });
  const taken = new Set(
    (
      await prisma.game.findMany({
        where: { bggId: { not: null } },
        select: { bggId: true },
      })
    ).map((g) => g.bggId!),
  );

  console.log(`${games.length} unlinked game(s). ${apply ? "Linking…" : "Dry run."}\n`);
  let linked = 0;
  const unmatched: string[] = [];

  for (const game of games) {
    let match;
    try {
      match = await bestBggMatch(game.name);
    } catch (error) {
      console.log(`  ! ${game.name}: ${(error as Error).message}`);
      continue;
    }
    if (!match) {
      unmatched.push(`${game.name} (${game._count.sessions} plays)`);
      continue;
    }
    if (taken.has(match.bggId)) {
      console.log(
        `  = ${game.name} → BGG #${match.bggId} is already linked to another game (merge them in Jogo)`,
      );
      continue;
    }
    console.log(
      `  ✓ ${game.name} → ${match.name}${match.year ? ` (${match.year})` : ""} · BGG #${match.bggId} · ${match.usersRated} ratings`,
    );
    if (apply) {
      await prisma.game.update({
        where: { id: game.id },
        data: { ...bggGameColumns(match, game, null), bggSyncedAt: null },
      });
      taken.add(match.bggId);
      linked++;
    }
  }

  if (unmatched.length > 0) {
    console.log(`\nNo exact BoardGameGeek match (link these by hand):`);
    for (const line of unmatched) console.log(`  - ${line}`);
  }
  console.log(apply ? `\nLinked ${linked} game(s).` : `\nRun with --apply to link.`);
  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

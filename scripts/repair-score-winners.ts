/**
 * Fix score games saved with the wrong winner.
 *
 *   npx tsx scripts/repair-score-winners.ts          # dry run: lists changes
 *   npx tsx scripts/repair-score-winners.ts --apply  # writes them
 *
 * Uses DATABASE_URL from .env. "High score" games whose winner was hand-picked
 * as the lowest scorer become "Low score" games; "Low score" games get the
 * lowest scorer as winner. Games whose winner is neither the best nor the worst
 * score are listed for review and not changed.
 */
import "dotenv/config";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../src/generated/prisma/client";
import { getMysqlConfig } from "../src/lib/db-config";
import { planScoreRepairs } from "../src/lib/score-repair";

async function main() {
  const apply = process.argv.includes("--apply");
  const prisma = new PrismaClient({ adapter: new PrismaMariaDb(getMysqlConfig()) });

  const sessions = await prisma.gameSession.findMany({
    where: { outcomeMode: { in: ["score", "low_score"] } },
    select: {
      id: true,
      outcomeMode: true,
      gameNameSnapshot: true,
      playedAt: true,
      group: { select: { name: true } },
      players: {
        select: {
          id: true,
          memberId: true,
          memberNameSnapshot: true,
          score: true,
          placement: true,
          isWinner: true,
        },
      },
    },
  });
  const byId = new Map(sessions.map((s) => [s.id, s]));
  const { repairs, needsReview } = planScoreRepairs(sessions);

  console.log(`Checked ${sessions.length} score games.`);
  for (const r of repairs) {
    const s = byId.get(r.sessionId)!;
    const winners = r.players
      .filter((p) => p.isWinner)
      .map((p) => s.players.find((x) => x.id === p.id)!.memberNameSnapshot);
    console.log(
      `  fix  ${s.playedAt.toISOString().slice(0, 10)}  ${s.group.name} · ${s.gameNameSnapshot}` +
        `  [${s.outcomeMode} → ${r.newMode}]  winner: ${winners.join(", ")}  (${r.reason})`,
    );
  }
  for (const id of needsReview) {
    const s = byId.get(id)!;
    console.log(
      `  review  ${s.playedAt.toISOString().slice(0, 10)}  ${s.group.name} · ${s.gameNameSnapshot}  /history/${id}`,
    );
  }

  if (!apply) {
    console.log(`\nDry run: ${repairs.length} to fix, ${needsReview.length} to review. Re-run with --apply to write.`);
  } else {
    for (const r of repairs) {
      await prisma.$transaction([
        prisma.gameSession.update({
          where: { id: r.sessionId },
          data: { outcomeMode: r.newMode },
        }),
        ...r.players.map((p) =>
          prisma.gameSessionPlayer.update({
            where: { id: p.id },
            data: { isWinner: p.isWinner, placement: p.placement },
          }),
        ),
      ]);
    }
    console.log(`\nFixed ${repairs.length} games. ${needsReview.length} left for review.`);
    console.log("Achievements already unlocked are kept.");
  }
  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

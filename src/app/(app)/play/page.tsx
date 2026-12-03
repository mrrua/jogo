import { RecordGameForm } from "@/components/play/record-game-form";
import { prisma } from "@/lib/db";
import { requireFamilyAccess } from "@/lib/session";
import { getQuickPickGames } from "@/lib/stats";

export const metadata = { title: "Record a game" };

export default async function PlayPage() {
  const { family } = await requireFamilyAccess();

  const [games, members, quickPickGames] = await Promise.all([
    prisma.game.findMany({ orderBy: { name: "asc" } }),
    prisma.familyMember.findMany({
      where: { familyId: family.id, retiredAt: null },
      orderBy: { displayName: "asc" },
    }),
    getQuickPickGames(family.id),
  ]);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header>
        <h1 className="font-[family-name:var(--font-display)] text-4xl tracking-tight">
          Record a game
        </h1>
        <p className="mt-2 text-[var(--color-muted)]">
          Quick log after game night — pick the game, who played, and who won.
        </p>
      </header>

      {members.length < 2 ? (
        <div className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] p-6">
          <p className="text-[var(--color-ink-soft)]">
            Add at least two members before recording a game.
          </p>
          <a
            href="/members"
            className="mt-3 inline-block text-sm font-medium text-[var(--color-teal)]"
          >
            Go to Members →
          </a>
        </div>
      ) : (
        <RecordGameForm
          games={games.map((g) => ({
            id: g.id,
            name: g.name,
            category: g.category,
          }))}
          quickPickGames={quickPickGames}
          members={members.map((m) => ({
            id: m.id,
            displayName: m.displayName,
            avatarColor: m.avatarColor,
          }))}
        />
      )}
    </div>
  );
}

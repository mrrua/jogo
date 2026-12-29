import Link from "next/link";
import { ImportForm } from "@/components/history/import-form";
import { PastImports } from "@/components/history/past-imports";
import { prisma } from "@/lib/db";
import { ANY_IMPORT_PREFIX, importedAt } from "@/lib/import-batch";
import { requireGroupAccess } from "@/lib/session";
import { ArrowLeft } from "@/components/ui/icons";

export const metadata = { title: "Import games" };

export default async function ImportPage() {
  const { group, isOwner } = await requireGroupAccess();

  // One entry per import that still has games, newest first.
  const imported = isOwner
    ? await prisma.gameSession.findMany({
        where: { groupId: group.id, clientRequestId: { startsWith: ANY_IMPORT_PREFIX } },
        select: { clientRequestId: true },
      })
    : [];
  const counts = new Map<string, number>();
  for (const { clientRequestId } of imported) {
    const batch = clientRequestId!.split(":")[1]!;
    counts.set(batch, (counts.get(batch) ?? 0) + 1);
  }
  const pastImports = [...counts]
    .sort(([a], [b]) => importedAt(b).getTime() - importedAt(a).getTime())
    .map(([batch, games]) => ({
      batch,
      games,
      when: importedAt(batch).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      }),
    }));

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link href="/history" className="inline-flex min-h-11 items-center text-sm font-medium text-[var(--color-teal)]">
          <ArrowLeft />History
        </Link>
        <h1 className="mt-1 font-[family-name:var(--font-display)] text-4xl tracking-tight">
          Import games
        </h1>
        <p className="mt-2 text-[var(--color-muted)]">
          Bring past game nights into {group.name} from a spreadsheet. A file
          exported from Reports uses the same columns.
        </p>
      </div>

      {isOwner ? (
        <ImportForm />
      ) : (
        <p className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-panel)] p-4 text-[var(--color-muted)]">
          Only group owners can import games.
        </p>
      )}

      <PastImports imports={pastImports} />

      <section className="space-y-4 text-sm text-[var(--color-ink-soft)]">
        <div className="space-y-2">
          <h2 className="font-semibold text-[var(--color-ink)]">
            Start from the example
          </h2>
          <p>
            Open the example in a spreadsheet, replace its rows with your own
            nights, and save it as a CSV file. It shows every column with real
            values.
          </p>
          <a
            href="/examples/jogo-import-example.csv"
            download
            className="inline-flex min-h-11 items-center font-semibold text-[var(--color-teal)]"
          >
            Download example file (.csv)
          </a>
        </div>

        <div className="space-y-2">
          <h2 className="font-semibold text-[var(--color-ink)]">Columns</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              <code>playedAt</code> (or <code>date</code>): when the game was
              played, such as 2026-11-28 20:15. Required.
            </li>
            <li>
              <code>game</code>: the game’s name. Required.
            </li>
            <li>
              <code>players</code>: who played, separated by <code>;</code>.
              Required. Names are matched to members of this group.
            </li>
            <li>
              <code>outcomeMode</code>: how the game was decided. Leave it blank
              for a plain winner. Use <code>score</code> for high score wins,{" "}
              <code>low_score</code> for low score wins, <code>place</code> for
              finishing places, <code>team</code> for teams, or{" "}
              <code>coop</code> for everyone against the game.
            </li>
            <li>
              <code>winners</code>: who won, separated by <code>;</code>. For
              co-op games, list everyone if the group won.
            </li>
            <li>
              <code>scores</code>: each player’s score, as{" "}
              <code>Name: value</code>, separated by <code>;</code>.
            </li>
            <li>
              <code>placements</code>: each player’s finishing place, as{" "}
              <code>Name: place</code>.
            </li>
            <li>
              <code>teams</code>: each player’s team number, as{" "}
              <code>Name: team</code>.
            </li>
            <li>
              <code>notes</code> and <code>highlightNote</code>: optional
              text about the night.
            </li>
          </ul>
        </div>

        <p>
          Jogo lists each row it can’t import, with its line number and the
          reason, such as an unreadable date or an unknown player. The other
          rows still import. Games already recorded at the same
          minute are skipped, so you can import the same file twice safely.
        </p>
      </section>
    </div>
  );
}

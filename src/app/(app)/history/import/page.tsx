import Link from "next/link";
import { ImportForm } from "@/components/history/import-form";
import { requireGroupAccess } from "@/lib/session";

export const metadata = { title: "Import games" };

const SAMPLE = `playedAt,game,outcomeMode,players,winners,scores,placements,teams,notes
2026-11-28 20:15,Azul,score,Ana; Bo; Cy,Ana,Ana: 74; Bo: 61; Cy: 58,,,
2026-11-28 21:30,Codenames,team,Ana; Bo; Cy; Di,Ana; Di,,,Ana: 1; Bo: 2; Cy: 2; Di: 1,
2026-11-29,Pandemic,coop,Ana; Bo; Cy,Ana; Bo; Cy,,,,Cured all four`;

export default async function ImportPage() {
  const { group, isOwner } = await requireGroupAccess();

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link href="/history" className="text-sm font-medium text-[var(--color-teal)]">
          ← History
        </Link>
        <h1 className="mt-3 font-[family-name:var(--font-display)] text-4xl tracking-tight">
          Import games
        </h1>
        <p className="mt-2 text-[var(--color-muted)]">
          Bring past game nights into {group.name} from a spreadsheet. The
          export on Reports uses the same format.
        </p>
      </div>

      {isOwner ? (
        <ImportForm />
      ) : (
        <p className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-panel)] p-4 text-[var(--color-muted)]">
          Only group owners can import games.
        </p>
      )}

      <section className="space-y-2 text-sm text-[var(--color-ink-soft)]">
        <h2 className="font-semibold text-[var(--color-ink)]">File format</h2>
        <p>
          Required columns: <code>playedAt</code> (or <code>date</code>),{" "}
          <code>game</code>, <code>players</code>. Optional:{" "}
          <code>outcomeMode</code> (winner, score, low_score, place, team, coop),{" "}
          <code>winners</code>, <code>scores</code>, <code>placements</code>,{" "}
          <code>teams</code>, <code>notes</code>, <code>highlightNote</code>.
        </p>
        <p>
          Separate names with <code>;</code> and give per-player values as{" "}
          <code>Name: value</code>. Players are matched to members by name.
          For co-op games, list the players as winners if the group won.
        </p>
        <pre className="overflow-x-auto rounded-2xl border border-[var(--color-border)] bg-[var(--color-panel)] p-3 text-xs">
          {SAMPLE}
        </pre>
      </section>
    </div>
  );
}

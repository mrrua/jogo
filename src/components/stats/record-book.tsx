import Link from "next/link";
import { format } from "date-fns";
import { Avatar } from "@/components/ui/avatar";
import type { RecordBook } from "@/lib/records";
import type { People } from "@/components/stats/team-stats";

function Holders({ ids, people }: { ids: string[]; people: People }) {
  if (ids.length === 0) return null;
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
      <span className="flex shrink-0 gap-0.5">
        {ids.slice(0, 4).map((id) => {
          const p = people.get(id);
          return (
            <Avatar
              key={id}
              name={p?.name ?? "?"}
              color={p?.color ?? "#39ff14"}
              size="sm"
            />
          );
        })}
      </span>
      <span className="min-w-0 break-words font-semibold">
        {ids.map((id) => people.get(id)?.name ?? "Player").join(" & ")}
      </span>
    </span>
  );
}

export function RecordBookView({
  book,
  people,
}: {
  book: RecordBook;
  people: People;
}) {
  if (book.records.length === 0 && book.scoreRecords.length === 0) {
    return (
      <p className="text-[var(--color-muted)]">
        Records appear as the group plays: streaks, big nights, upsets, and
        score records. Record a few more games to start the book.
      </p>
    );
  }

  return (
    <div className="space-y-8">
      {book.records.length > 0 && (
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {book.records.map((r) => {
            const body = (
              <>
                <p className="text-xs font-bold uppercase tracking-wide text-[var(--color-muted)]">
                  {r.title}
                </p>
                <p className="mt-1 font-[family-name:var(--font-display)] text-3xl text-[var(--color-amber)]">
                  {r.value}
                </p>
                <div className="mt-3 flex items-center justify-between gap-3">
                  {r.holderIds.length > 0 ? (
                    <Holders ids={r.holderIds} people={people} />
                  ) : (
                    <span />
                  )}
                </div>
                <p className="mt-1 text-sm text-[var(--color-muted)]">{r.detail}</p>
              </>
            );
            return r.href ? (
              <Link
                key={r.id}
                href={r.href}
                className="block neon-panel rounded-3xl p-5 hover:border-[var(--color-amber)]/50 transition"
              >
                {body}
              </Link>
            ) : (
              <div key={r.id} className="neon-panel rounded-3xl p-5">
                {body}
              </div>
            );
          })}
        </section>
      )}

      {book.scoreRecords.length > 0 && (
        <section>
          <h2 className="font-[family-name:var(--font-display)] text-2xl mb-1 text-[var(--color-cyan)]">
            Score records
          </h2>
          <p className="text-sm text-[var(--color-muted)] mb-4">
            Best single score in each game: highest, or lowest where low score
            wins.
          </p>
          <ul className="divide-y divide-[var(--color-divider)] rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] overflow-hidden">
            {book.scoreRecords.map((r) => (
              <li key={`${r.gameId}-${r.direction}`}>
                <Link
                  href={`/history/${r.sessionId}`}
                  className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-[var(--color-tint)]"
                >
                  <div className="min-w-0">
                    <p className="break-words font-semibold">
                      {r.gameName}
                      <span className="ml-2 text-xs font-normal text-[var(--color-muted)]">
                        {r.direction === "low" ? "lowest" : "highest"} of{" "}
                        {r.timesScored}
                      </span>
                    </p>
                    <div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[var(--color-muted)]">
                      <Holders ids={r.holderIds} people={people} />
                      <span className="shrink-0">{format(r.playedAt, "MMM d, yyyy")}</span>
                    </div>
                  </div>
                  <span className="stat-number text-2xl text-[var(--color-teal)] shrink-0">
                    {Number.isInteger(r.score) ? r.score : r.score.toFixed(1)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

"use client";

import { useFilters } from "@/components/ui/use-filters";

const fieldClass =
  "h-11 w-full min-w-0 rounded-xl border border-[var(--color-field-border)] bg-[var(--color-sand-deep)] px-3 text-[var(--color-ink)] outline-none focus:border-[var(--color-teal)] focus:shadow-[var(--glow-lime)]";
const labelClass = "mb-1 block text-sm font-medium text-[var(--color-ink-soft)]";

function Updating({ pending }: { pending: boolean }) {
  return (
    <span role="status" className="text-sm text-[var(--color-muted)]">
      {pending ? "Updating…" : ""}
    </span>
  );
}

/** Your stats: one group, or all of them. */
export function StatsGroupFilter({
  group,
  groups,
}: {
  group: string;
  groups: { id: string; name: string }[];
}) {
  const { current, pending, apply } = useFilters({ tab: "you", group });
  return (
    <div className="flex flex-wrap items-end gap-3" aria-busy={pending}>
      <div className="max-w-full">
        <label htmlFor="stats-group" className={labelClass}>
          Group filter
        </label>
        <select
          id="stats-group"
          value={current.group}
          onChange={(e) => apply({ group: e.target.value })}
          className={fieldClass}
        >
          <option value="">Overall (all groups)</option>
          {groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>
      </div>
      <Updating pending={pending} />
    </div>
  );
}

/** Group report: the dates it covers. */
export function ReportDateFilter({
  year,
  from,
  to,
}: {
  year: string;
  from: string;
  to: string;
}) {
  const { current, pending, apply } = useFilters({ tab: "group", year, from, to });
  return (
    <div className="space-y-2" aria-busy={pending}>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="report-from" className={labelClass}>
            From
          </label>
          <input
            id="report-from"
            type="date"
            value={current.from}
            onChange={(e) => apply({ from: e.target.value })}
            className={fieldClass}
          />
        </div>
        <div>
          <label htmlFor="report-to" className={labelClass}>
            To
          </label>
          <input
            id="report-to"
            type="date"
            value={current.to}
            onChange={(e) => apply({ to: e.target.value })}
            className={fieldClass}
          />
        </div>
      </div>
      {(current.from || current.to || pending) && (
        <div className="flex items-center gap-4">
          {(current.from || current.to) && (
            <button
              type="button"
              onClick={() => apply({ from: "", to: "" })}
              className="min-h-11 text-sm font-semibold text-[var(--color-teal)]"
            >
              Clear filters
            </button>
          )}
          <Updating pending={pending} />
        </div>
      )}
    </div>
  );
}

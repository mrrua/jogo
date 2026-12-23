"use client";

import { DateInput } from "@/components/ui/date-input";
import { ChevronDown } from "@/components/ui/icons";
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
        <div className="relative">
          <select
            id="stats-group"
            value={current.group}
            onChange={(e) => apply({ group: e.target.value })}
            className={`${fieldClass} appearance-none pr-10`}
          >
            <option value="">Overall (all groups)</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-muted)]" />
        </div>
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
          <DateInput
            id="report-from"
            value={current.from}
            onChange={(e) => apply({ from: e.target.value })}
            emptyLabel="Any date"
          />
        </div>
        <div>
          <label htmlFor="report-to" className={labelClass}>
            To
          </label>
          <DateInput
            id="report-to"
            value={current.to}
            onChange={(e) => apply({ to: e.target.value })}
            emptyLabel="Any date"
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

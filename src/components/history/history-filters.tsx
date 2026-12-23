"use client";

import { DateInput } from "@/components/ui/date-input";
import {
  FilterPanel,
  NoMatches,
  PeopleFilter,
  filterFieldClass,
  type ActiveFilter,
} from "@/components/ui/filter-panel";
import { useFilters } from "@/components/ui/use-filters";

type Option = { id: string; name: string };
type Person = { id: string; name: string; color: string };

export type HistoryFilterValues = {
  q: string;
  game: string;
  /** Comma-separated member ids. */
  member: string;
  /** "" = all of them played; "won" = one of them won. */
  who: "" | "won";
  mode: "" | "competitive" | "team" | "coop";
  from: string;
  to: string;
};

const KINDS = {
  competitive: "Head-to-head",
  team: "Teams",
  coop: "Co-op",
} as const;

const NONE: HistoryFilterValues = {
  q: "",
  game: "",
  member: "",
  who: "",
  mode: "",
  from: "",
  to: "",
};

/** "2026-12-18" → "Dec 18, 2026" */
function shortDate(value: string) {
  return new Date(`${value}T00:00:00Z`).toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function HistoryFilters({
  games,
  members,
  values,
  total,
}: {
  games: Option[];
  members: Person[];
  values: HistoryFilterValues;
  /** How many games match. */
  total: number;
}) {
  const { current, q, pending, apply, onSearch } = useFilters(values);
  const picked = current.member ? current.member.split(",") : [];

  function togglePerson(id: string) {
    const next = picked.includes(id)
      ? picked.filter((p) => p !== id)
      : [...picked, id];
    // "Won" is about the people picked, so it goes when the last one does.
    apply({ member: next.join(","), ...(next.length === 0 ? { who: "" } : {}) });
  }

  const active: ActiveFilter[] = [
    ...(current.game
      ? [
          {
            key: "game",
            label: games.find((g) => g.id === current.game)?.name ?? "One game",
            remove: () => apply({ game: "" }),
          },
        ]
      : []),
    ...(current.mode
      ? [
          {
            key: "mode",
            label: KINDS[current.mode],
            remove: () => apply({ mode: "" }),
          },
        ]
      : []),
    ...(current.from
      ? [
          {
            key: "from",
            label: `From ${shortDate(current.from)}`,
            remove: () => apply({ from: "" }),
          },
        ]
      : []),
    ...(current.to
      ? [
          {
            key: "to",
            label: `To ${shortDate(current.to)}`,
            remove: () => apply({ to: "" }),
          },
        ]
      : []),
    ...picked.map((id) => ({
      key: id,
      label: `${members.find((m) => m.id === id)?.name ?? "Someone"} ${
        current.who === "won" ? "won" : "played"
      }`,
      remove: () => togglePerson(id),
    })),
  ];

  return (
    <>
      <FilterPanel
        q={q}
        onSearch={onSearch}
        searchPlaceholder="Game, notes, highlights…"
        active={active}
        onClear={() => apply(NONE)}
        pending={pending}
        resultLabel={`${total} game${total === 1 ? "" : "s"}`}
        fieldsClassName="sm:grid-cols-2 lg:grid-cols-4"
      >
        <label className="text-sm">
          <span className="text-[var(--color-muted)]">Game</span>
          <select
            value={current.game}
            onChange={(e) => apply({ game: e.target.value })}
            className={filterFieldClass}
          >
            <option value="">All games</option>
            {games.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="text-[var(--color-muted)]">Kind of game</span>
          <select
            value={current.mode}
            onChange={(e) =>
              apply({ mode: e.target.value as HistoryFilterValues["mode"] })
            }
            className={filterFieldClass}
          >
            <option value="">Any kind</option>
            {Object.entries(KINDS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="text-[var(--color-muted)]">From</span>
          <span className="mt-1 block">
            <DateInput
              value={current.from}
              onChange={(e) => apply({ from: e.target.value })}
              emptyLabel="Any date"
            />
          </span>
        </label>
        <label className="text-sm">
          <span className="text-[var(--color-muted)]">To</span>
          <span className="mt-1 block">
            <DateInput
              value={current.to}
              onChange={(e) => apply({ to: e.target.value })}
              emptyLabel="Any date"
            />
          </span>
        </label>
        {members.length > 0 && (
          <div role="group" aria-label="People" className="col-span-full space-y-2">
            <div className="flex min-h-11 flex-wrap items-center gap-2 text-sm">
              <span className="text-[var(--color-muted)]">People</span>
              {picked.length > 0 && (
                <select
                  value={current.who}
                  onChange={(e) =>
                    apply({ who: e.target.value as HistoryFilterValues["who"] })
                  }
                  className="h-11 rounded-lg border border-[var(--color-field-border)] bg-[var(--color-panel)] px-2"
                  aria-label="Show games they played or won"
                >
                  <option value="">
                    {picked.length > 1 ? "all played" : "played"}
                  </option>
                  <option value="won">
                    {picked.length > 1 ? "one of them won" : "won"}
                  </option>
                </select>
              )}
            </div>
            <PeopleFilter people={members} picked={picked} onToggle={togglePerson} />
          </div>
        )}
      </FilterPanel>
      {total === 0 && !pending && (
        <NoMatches onClear={() => apply(NONE)}>
          No games match these filters.
        </NoMatches>
      )}
    </>
  );
}

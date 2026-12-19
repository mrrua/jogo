"use client";

import {
  FilterPanel,
  NoMatches,
  PeopleFilter,
  filterFieldClass,
  type ActiveFilter,
} from "@/components/ui/filter-panel";
import { useFilters } from "@/components/ui/use-filters";
import {
  GAME_SORTS,
  PLAY_TIMES,
  type GameFilterValues,
  type GameSort,
} from "@/lib/game-list";

/** What "Clear filters" undoes. Show, Sort and the layout stay as they are. */
const NO_FILTERS: Partial<GameFilterValues> = {
  q: "",
  category: "",
  players: "",
  coop: "",
  time: "",
  people: "",
  peopleMode: "",
};

const worksWith = (n: string) => `Works with ${n === "8" ? "8+" : n}`;

export function GamesFilters({
  values,
  categories,
  shownCount,
  members,
}: {
  values: GameFilterValues;
  categories: string[];
  shownCount: number;
  members: { id: string; name: string; color: string }[];
}) {
  const { current, q, pending, apply, onSearch } = useFilters(values, {
    sort: "name",
  });
  const picked = current.people ? current.people.split(",") : [];

  function togglePerson(id: string) {
    const next = picked.includes(id)
      ? picked.filter((p) => p !== id)
      : [...picked, id];
    apply({
      people: next.join(","),
      ...(next.length === 0 ? { peopleMode: "" } : {}),
    });
  }

  const active: ActiveFilter[] = [
    ...(current.players
      ? [
          {
            key: "players",
            label: worksWith(current.players),
            remove: () => apply({ players: "" }),
          },
        ]
      : []),
    ...(current.time
      ? [
          {
            key: "time",
            label: PLAY_TIMES[current.time],
            remove: () => apply({ time: "" }),
          },
        ]
      : []),
    ...(current.category
      ? [
          {
            key: "category",
            label: current.category,
            remove: () => apply({ category: "" }),
          },
        ]
      : []),
    ...(current.coop
      ? [{ key: "coop", label: "Co-op only", remove: () => apply({ coop: "" }) }]
      : []),
    ...picked.map((id) => ({
      key: id,
      label: `${members.find((m) => m.id === id)?.name ?? "Someone"} ${
        current.peopleMode === "new" ? "hasn’t played" : "has played"
      }`,
      remove: () => togglePerson(id),
    })),
  ];

  return (
    <>
      <FilterPanel
        q={q}
        onSearch={onSearch}
        searchPlaceholder="Game name…"
        active={active}
        onClear={() => apply(NO_FILTERS)}
        pending={pending}
        resultLabel={`${shownCount} game${shownCount === 1 ? "" : "s"}`}
        fieldsClassName="grid-cols-2 lg:grid-cols-5"
        footer={
          <div
            role="group"
            aria-label="Layout"
            className="ml-auto inline-flex overflow-hidden rounded-xl border border-[var(--color-field-border)]"
          >
            {(
              [
                ["", "Cards"],
                ["compact", "List"],
              ] as const
            ).map(([view, label]) => (
              <button
                key={label}
                type="button"
                aria-pressed={current.view === view}
                onClick={() => apply({ view })}
                className={
                  current.view === view
                    ? "min-h-11 px-4 font-semibold bg-[var(--color-teal)] text-[var(--color-on-primary)]"
                    : "min-h-11 px-4 text-[var(--color-muted)] hover:text-[var(--color-ink)]"
                }
              >
                {label}
              </button>
            ))}
          </div>
        }
      >
        <label className="text-sm">
          <span className="text-[var(--color-muted)]">Show</span>
          <select
            value={current.show}
            onChange={(e) =>
              apply({ show: e.target.value as GameFilterValues["show"] })
            }
            className={filterFieldClass}
          >
            <option value="">Played by us</option>
            <option value="all">Full catalog</option>
          </select>
        </label>
        <label className="text-sm">
          <span className="text-[var(--color-muted)]">Sort</span>
          <select
            value={current.sort}
            onChange={(e) => apply({ sort: e.target.value as GameSort })}
            className={filterFieldClass}
          >
            {Object.entries(GAME_SORTS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="text-[var(--color-muted)]">Players</span>
          <select
            value={current.players}
            onChange={(e) => apply({ players: e.target.value })}
            className={filterFieldClass}
          >
            <option value="">Any number</option>
            {["1", "2", "3", "4", "5", "6", "7", "8"].map((n) => (
              <option key={n} value={n}>
                {worksWith(n)}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="text-[var(--color-muted)]">Play time</span>
          <select
            value={current.time}
            onChange={(e) =>
              apply({ time: e.target.value as GameFilterValues["time"] })
            }
            className={filterFieldClass}
          >
            <option value="">Any length</option>
            {Object.entries(PLAY_TIMES).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="text-[var(--color-muted)]">Category</span>
          <select
            value={current.category}
            onChange={(e) => apply({ category: e.target.value })}
            className={filterFieldClass}
          >
            <option value="">All</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 self-end text-sm lg:col-span-full lg:justify-self-start">
          <input
            type="checkbox"
            checked={current.coop === "1"}
            onChange={(e) => apply({ coop: e.target.checked ? "1" : "" })}
            className="h-5 w-5 accent-[var(--color-teal)]"
          />
          Co-op only
        </label>
        {members.length > 0 && (
          <div role="group" aria-label="People" className="col-span-full space-y-2">
            <div className="flex min-h-11 flex-wrap items-center gap-2 text-sm">
              <span className="text-[var(--color-muted)]">People</span>
              {picked.length > 0 ? (
                <select
                  value={current.peopleMode}
                  onChange={(e) =>
                    apply({
                      peopleMode: e.target.value as GameFilterValues["peopleMode"],
                    })
                  }
                  className="h-11 rounded-lg border border-[var(--color-field-border)] bg-[var(--color-panel)] px-2"
                  aria-label="Show games they have or haven’t played"
                >
                  <option value="">have all played</option>
                  <option value="new">have never played</option>
                </select>
              ) : (
                <span className="text-xs text-[var(--color-muted)]">
                  Tap people to filter, such as who’s here tonight.
                </span>
              )}
            </div>
            <PeopleFilter people={members} picked={picked} onToggle={togglePerson} />
          </div>
        )}
      </FilterPanel>
      {shownCount === 0 && !pending && (active.length > 0 || q.trim() !== "") && (
        <NoMatches onClear={() => apply(NO_FILTERS)}>
          {active.length > 0
            ? "No games match these filters."
            : "No games match that search."}
        </NoMatches>
      )}
    </>
  );
}

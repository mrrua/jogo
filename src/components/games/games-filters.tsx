"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import {
  GAME_SORTS,
  PLAY_TIMES,
  type GameFilterValues,
  type GameSort,
} from "@/lib/game-list";

const fieldClass =
  "mt-1 w-full h-10 rounded-xl border border-[var(--color-border)] px-2 bg-[var(--color-panel)]";

/** Games page filters: apply as they change (search waits for a pause). */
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
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const [current, setCurrent] = useState(values);
  const [q, setQ] = useState(values.q);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  function apply(next: GameFilterValues) {
    setCurrent(next);
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(next)) {
      if (key === "sort" && value === "name") continue;
      if (value.trim()) params.set(key, value.trim());
    }
    const qs = params.toString();
    startTransition(() => {
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    });
  }

  function onSearch(value: string) {
    setQ(value);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => apply({ ...current, q: value }), 350);
  }

  const filtered =
    current.q ||
    current.category ||
    current.players ||
    current.coop ||
    current.time ||
    current.people;
  const picked = current.people ? current.people.split(",") : [];

  function togglePerson(id: string) {
    const next = picked.includes(id) ? picked.filter((p) => p !== id) : [...picked, id];
    apply({ ...current, q, people: next.join(",") });
  }

  return (
    <div
      className="grid gap-3 grid-cols-2 lg:grid-cols-7 rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] p-4"
      aria-busy={pending}
    >
      <label className="text-sm col-span-2">
        <span className="text-[var(--color-muted)]">Search</span>
        <input
          type="search"
          value={q}
          onChange={(e) => onSearch(e.target.value)}
          placeholder="Game name…"
          className={fieldClass}
        />
      </label>
      <label className="text-sm">
        <span className="text-[var(--color-muted)]">Show</span>
        <select
          value={current.show}
          onChange={(e) =>
            apply({ ...current, q, show: e.target.value as GameFilterValues["show"] })
          }
          className={fieldClass}
        >
          <option value="">Played by us</option>
          <option value="all">Full catalog</option>
        </select>
      </label>
      <label className="text-sm">
        <span className="text-[var(--color-muted)]">Sort</span>
        <select
          value={current.sort}
          onChange={(e) => apply({ ...current, q, sort: e.target.value as GameSort })}
          className={fieldClass}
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
          onChange={(e) => apply({ ...current, q, players: e.target.value })}
          className={fieldClass}
        >
          <option value="">Any number</option>
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
            <option key={n} value={n}>
              Works with {n === 8 ? "8+" : n}
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm">
        <span className="text-[var(--color-muted)]">Play time</span>
        <select
          value={current.time}
          onChange={(e) =>
            apply({ ...current, q, time: e.target.value as GameFilterValues["time"] })
          }
          className={fieldClass}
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
          onChange={(e) => apply({ ...current, q, category: e.target.value })}
          className={fieldClass}
        >
          <option value="">All</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </label>
      {members.length > 0 && (
        <div className="col-span-2 lg:col-span-7 space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-[var(--color-muted)]">People</span>
            <select
              value={current.peopleMode}
              onChange={(e) =>
                apply({
                  ...current,
                  q,
                  peopleMode: e.target.value as GameFilterValues["peopleMode"],
                })
              }
              className="h-8 rounded-lg border border-[var(--color-border)] bg-[var(--color-panel)] px-2"
              aria-label="People filter mode"
            >
              <option value="">have all played</option>
              <option value="new">have never played</option>
            </select>
            {picked.length === 0 && (
              <span className="text-xs text-[var(--color-muted)]">
                Tap people to filter, e.g. who&apos;s here tonight.
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {members.map((m) => {
              const on = picked.includes(m.id);
              return (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => togglePerson(m.id)}
                  title={m.name}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border py-0.5 pl-0.5 pr-2.5 text-xs transition",
                    on
                      ? "border-[var(--color-teal)] bg-[var(--color-teal)]/10 font-semibold"
                      : "border-[var(--color-border)] text-[var(--color-muted)] opacity-80 hover:opacity-100",
                  )}
                >
                  <Avatar name={m.name} color={m.color} className="h-6 w-6 text-[10px]" />
                  {m.name}
                </button>
              );
            })}
          </div>
        </div>
      )}
      <div className="col-span-2 lg:col-span-7 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <label className="inline-flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={current.coop === "1"}
            onChange={(e) => apply({ ...current, q, coop: e.target.checked ? "1" : "" })}
            className="h-4 w-4 accent-[var(--color-teal)]"
          />
          Co-op only
        </label>
        <span className="text-[var(--color-muted)]">
          {pending ? "Updating…" : `${shownCount} game${shownCount === 1 ? "" : "s"}`}
        </span>
        {filtered && (
          <button
            type="button"
            onClick={() => {
              setQ("");
              apply({
                ...current,
                q: "",
                category: "",
                players: "",
                coop: "",
                time: "",
                people: "",
                peopleMode: "",
              });
            }}
            className="font-semibold text-[var(--color-teal)]"
          >
            Clear filters
          </button>
        )}
        <div
          role="group"
          aria-label="Layout"
          className="ml-auto inline-flex overflow-hidden rounded-xl border border-[var(--color-border)]"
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
              onClick={() => apply({ ...current, q, view })}
              className={
                current.view === view
                  ? "px-3 py-1.5 font-semibold bg-[var(--color-teal)] text-[var(--color-on-primary)]"
                  : "px-3 py-1.5 text-[var(--color-muted)] hover:text-[var(--color-ink)]"
              }
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

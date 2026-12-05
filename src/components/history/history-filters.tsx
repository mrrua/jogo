"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";

type Option = { id: string; name: string };

export type HistoryFilterValues = {
  q: string;
  game: string;
  member: string;
  from: string;
  to: string;
};

const fieldClass =
  "mt-1 w-full h-10 rounded-xl border border-[var(--color-border)] px-2 bg-[var(--color-panel)]";

/** Filters apply as soon as they change (text search waits for a pause in typing). */
export function HistoryFilters({
  games,
  members,
  values,
}: {
  games: Option[];
  members: Option[];
  values: HistoryFilterValues;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const [current, setCurrent] = useState(values);
  const [q, setQ] = useState(values.q);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function apply(next: HistoryFilterValues) {
    setCurrent(next);
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(next)) {
      if (value.trim()) params.set(key, value.trim());
    }
    const qs = params.toString();
    startTransition(() => {
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    });
  }

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  function onSearchChange(value: string) {
    setQ(value);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => apply({ ...current, q: value }), 350);
  }

  const hasFilters = Object.values(current).some((v) => v.trim() !== "");

  return (
    <div
      className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] p-4"
      aria-busy={pending}
    >
      <label className="text-sm sm:col-span-2 lg:col-span-1">
        <span className="text-[var(--color-muted)]">Search</span>
        <input
          type="search"
          value={q}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Game, notes, highlights…"
          className={fieldClass}
        />
      </label>
      <label className="text-sm">
        <span className="text-[var(--color-muted)]">Game</span>
        <select
          value={current.game}
          onChange={(e) => apply({ ...current, q, game: e.target.value })}
          className={fieldClass}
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
        <span className="text-[var(--color-muted)]">Player</span>
        <select
          value={current.member}
          onChange={(e) => apply({ ...current, q, member: e.target.value })}
          className={fieldClass}
        >
          <option value="">Everyone</option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm">
        <span className="text-[var(--color-muted)]">From</span>
        <input
          type="date"
          value={current.from}
          onChange={(e) => apply({ ...current, q, from: e.target.value })}
          className={fieldClass}
        />
      </label>
      <label className="text-sm">
        <span className="text-[var(--color-muted)]">To</span>
        <input
          type="date"
          value={current.to}
          onChange={(e) => apply({ ...current, q, to: e.target.value })}
          className={fieldClass}
        />
      </label>
      {hasFilters && (
        <div className="sm:col-span-2 lg:col-span-5 flex items-center gap-3 text-sm">
          <button
            type="button"
            onClick={() => {
              setQ("");
              apply({ q: "", game: "", member: "", from: "", to: "" });
            }}
            className="font-semibold text-[var(--color-teal)]"
          >
            Clear filters
          </button>
          {pending && (
            <span className="text-[var(--color-muted)]">Updating…</span>
          )}
        </div>
      )}
    </div>
  );
}

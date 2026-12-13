"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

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

const fieldClass =
  "mt-1 w-full h-10 rounded-xl border border-[var(--color-border)] px-2 bg-[var(--color-panel)]";

/** Filters apply as soon as they change (text search waits for a pause in typing). */
export function HistoryFilters({
  games,
  members,
  values,
}: {
  games: Option[];
  members: Person[];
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
  const picked = current.member ? current.member.split(",") : [];

  function togglePerson(id: string) {
    const next = picked.includes(id)
      ? picked.filter((p) => p !== id)
      : [...picked, id];
    apply({ ...current, q, member: next.join(",") });
  }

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
        <span className="text-[var(--color-muted)]">Kind of game</span>
        <select
          value={current.mode}
          onChange={(e) =>
            apply({
              ...current,
              q,
              mode: e.target.value as HistoryFilterValues["mode"],
            })
          }
          className={fieldClass}
        >
          <option value="">All games</option>
          <option value="competitive">Head-to-head</option>
          <option value="team">Teams</option>
          <option value="coop">Co-op</option>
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
      {members.length > 0 && (
        <div className="sm:col-span-2 lg:col-span-5 space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-[var(--color-muted)]">People</span>
            <select
              value={current.who}
              onChange={(e) =>
                apply({
                  ...current,
                  q,
                  who: e.target.value as HistoryFilterValues["who"],
                })
              }
              className="h-8 rounded-lg border border-[var(--color-border)] bg-[var(--color-panel)] px-2"
              aria-label="People filter mode"
            >
              <option value="">
                {picked.length > 1 ? "all played" : "played"}
              </option>
              <option value="won">
                {picked.length > 1 ? "one of them won" : "won"}
              </option>
            </select>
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
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border py-0.5 pl-0.5 pr-2.5 text-xs transition",
                    on
                      ? "border-[var(--color-teal)] bg-[var(--color-teal)]/10 font-semibold"
                      : "border-[var(--color-border)] text-[var(--color-muted)] opacity-80 hover:opacity-100",
                  )}
                >
                  <Avatar
                    name={m.name}
                    color={m.color}
                    className="h-6 w-6 text-[10px]"
                  />
                  {m.name}
                </button>
              );
            })}
          </div>
        </div>
      )}
      {hasFilters && (
        <div className="sm:col-span-2 lg:col-span-5 flex items-center gap-3 text-sm">
          <button
            type="button"
            onClick={() => {
              setQ("");
              apply({
                q: "",
                game: "",
                member: "",
                who: "",
                mode: "",
                from: "",
                to: "",
              });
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

"use client";

import { useId, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Tick } from "@/components/ui/choice";
import { cn } from "@/lib/utils";

export const filterFieldClass =
  "mt-1 w-full min-w-0 h-11 rounded-xl border border-[var(--color-field-border)] px-2 bg-[var(--color-panel)]";

export type ActiveFilter = { key: string; label: string; remove: () => void };

/**
 * Search plus filters. On phones the filters fold away behind a button, with
 * the active ones listed so each can be taken off.
 */
export function FilterPanel({
  q,
  onSearch,
  searchPlaceholder,
  active,
  onClear,
  pending,
  resultLabel,
  fieldsClassName,
  footer,
  children,
}: {
  q: string;
  onSearch: (value: string) => void;
  searchPlaceholder: string;
  active: ActiveFilter[];
  onClear: () => void;
  pending: boolean;
  /** What's listed now, such as "12 games". */
  resultLabel: string;
  fieldsClassName?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const fieldsId = useId();
  const canClear = active.length > 0 || q.trim() !== "";

  return (
    <div
      className="space-y-3 rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] p-4"
      aria-busy={pending}
    >
      <div className="flex gap-2">
        <input
          type="search"
          value={q}
          onChange={(e) => onSearch(e.target.value)}
          placeholder={searchPlaceholder}
          aria-label="Search"
          className="h-11 w-full min-w-0 flex-1 rounded-xl border border-[var(--color-field-border)] bg-[var(--color-panel)] px-3"
        />
        <button
          type="button"
          aria-expanded={open}
          aria-controls={fieldsId}
          onClick={() => setOpen((v) => !v)}
          className={cn(
            "inline-flex min-h-11 shrink-0 items-center rounded-xl border px-4 text-sm font-semibold sm:hidden",
            active.length > 0
              ? "border-[var(--color-teal)] bg-[var(--color-teal)]/10"
              : "border-[var(--color-field-border)]",
          )}
        >
          Filters{active.length > 0 ? ` (${active.length})` : ""}
        </button>
      </div>

      {active.length > 0 && (
        <ul className="flex flex-wrap gap-2 sm:hidden" aria-label="Active filters">
          {active.map((f) => (
            <li key={f.key} className="max-w-full">
              <button
                type="button"
                onClick={f.remove}
                aria-label={`Remove filter: ${f.label}`}
                className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-full border border-[var(--color-teal)] bg-[var(--color-teal)]/10 px-3.5 text-sm font-medium"
              >
                <span className="truncate">{f.label}</span>
                <svg
                  aria-hidden
                  width="12"
                  height="12"
                  viewBox="0 0 14 14"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  className="shrink-0"
                >
                  <path d="M2 2l10 10M12 2L2 12" />
                </svg>
              </button>
            </li>
          ))}
        </ul>
      )}

      <div
        id={fieldsId}
        className={cn("grid gap-3", !open && "max-sm:hidden", fieldsClassName)}
      >
        {children}
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="col-span-full min-h-11 rounded-xl border border-[var(--color-cyan)]/40 px-4 text-sm font-semibold sm:hidden"
        >
          {pending ? "Updating…" : `Show ${resultLabel}`}
        </button>
      </div>

      {/* The count is always read out; it shows where the page doesn't have it. */}
      <div
        className={cn(
          "flex flex-wrap items-center gap-x-4 gap-y-1 text-sm",
          !(footer || canClear || pending) && "sr-only",
        )}
      >
          <span
            role="status"
            className={footer || pending ? "text-[var(--color-muted)]" : "sr-only"}
          >
            {pending ? "Updating…" : resultLabel}
          </span>
          {canClear && (
            <button
              type="button"
              onClick={onClear}
              className="min-h-11 font-semibold text-[var(--color-teal)]"
            >
              Clear filters
            </button>
          )}
          {footer}
      </div>
    </div>
  );
}

/** People to filter by, each one on or off. */
export function PeopleFilter({
  people,
  picked,
  onToggle,
}: {
  people: { id: string; name: string; color: string }[];
  picked: string[];
  onToggle: (id: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {people.map((m) => {
        const on = picked.includes(m.id);
        return (
          <button
            key={m.id}
            type="button"
            aria-pressed={on}
            onClick={() => onToggle(m.id)}
            className={cn(
              "inline-flex min-h-11 max-w-full items-center gap-2 rounded-full border py-1 pl-2 pr-3.5 text-sm transition",
              on
                ? "border-[var(--color-teal)] bg-[var(--color-teal)]/15 font-semibold text-[var(--color-ink)]"
                : "border-[var(--color-field-border)] text-[var(--color-ink-soft)] hover:border-[var(--color-teal)]",
            )}
          >
            <Avatar name={m.name} color={m.color} size="xs" />
            <span className="truncate">{m.name}</span>
            {on && <Tick />}
          </button>
        );
      })}
    </div>
  );
}

/** Nothing matches: say so, with the way out right there. */
export function NoMatches({
  children,
  onClear,
}: {
  children: React.ReactNode;
  onClear: () => void;
}) {
  return (
    <div className="space-y-3 rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] p-6 text-center">
      <p className="text-[var(--color-ink-soft)]">{children}</p>
      <button
        type="button"
        onClick={onClear}
        className="min-h-11 rounded-xl border border-[var(--color-teal)] px-4 text-sm font-semibold text-[var(--color-teal)]"
      >
        Clear filters
      </button>
    </div>
  );
}

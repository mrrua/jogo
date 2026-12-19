"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

const SEARCH_PAUSE_MS = 350;

/**
 * Filters kept in the page address. Every page with filters uses this, so they
 * all apply as soon as they change (a text search waits for a pause in typing).
 *
 * `omit` names a value that's the default and stays out of the address.
 */
export function useFilters<T extends Record<string, string>>(
  values: T,
  omit: Partial<T> = {},
) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const [current, setCurrent] = useState(values);
  const [q, setQ] = useState(values.q ?? "");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Follow the address when something else changes it (a link to this page),
  // but not when it's only catching up with what was just picked here.
  const key = JSON.stringify(values);
  const [known, setKnown] = useState({ seen: key, sent: [key] });
  if (key !== known.seen) {
    const ours = known.sent.includes(key);
    const settled = !ours || key === known.sent.at(-1);
    setKnown({ seen: key, sent: settled ? [key] : known.sent });
    if (!ours) {
      setCurrent(values);
      setQ(values.q ?? "");
    }
  }

  function stopTimer() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  /** Change some filters and show the result. */
  function apply(changes: Partial<T>) {
    stopTimer();
    const next: T = { ...current, ...("q" in current ? { q } : {}), ...changes };
    if ("q" in next) (next as Record<string, string>).q = next.q.trim();
    setCurrent(next);
    if (changes.q !== undefined && changes.q !== q.trim()) setQ(changes.q);
    setKnown((k) => ({ ...k, sent: [...k.sent, JSON.stringify(next)] }));

    const params = new URLSearchParams();
    for (const [name, value] of Object.entries(next)) {
      if (value && value !== omit[name]) params.set(name, value);
    }
    const qs = params.toString();
    startTransition(() => {
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    });
  }

  // The timer runs the latest version, so it can't undo a filter picked since.
  const latestApply = useRef(apply);
  useEffect(() => {
    latestApply.current = apply;
  });

  function onSearch(value: string) {
    setQ(value);
    stopTimer();
    timer.current = setTimeout(
      () => latestApply.current({ q: value } as unknown as Partial<T>),
      SEARCH_PAUSE_MS,
    );
  }

  return { current, q, pending, apply, onSearch };
}

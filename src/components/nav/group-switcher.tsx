"use client";

import { useEffect, useId, useRef, useState } from "react";
import { setActiveGroupAction } from "@/lib/actions";

type GroupOption = {
  groupId: string;
  name: string;
};

/** Which group you're looking at; a small menu when you belong to several. */
export function GroupSwitcher({
  activeGroupId,
  activeGroupName,
  groups,
}: {
  activeGroupId: string;
  activeGroupName: string;
  groups: GroupOption[];
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    }
    function onPointer(e: PointerEvent) {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  if (groups.length <= 1) {
    return (
      <p className="text-sm text-[var(--color-cyan)] truncate max-w-28 sm:max-w-40 font-medium">
        {activeGroupName}
      </p>
    );
  }

  return (
    <div
      ref={box}
      className="relative"
      // Tabbing out of the menu closes it.
      onBlur={(e) => {
        if (!box.current?.contains(e.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <button
        ref={trigger}
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex min-h-11 max-w-32 items-center gap-1 text-sm font-medium text-[var(--color-cyan)] transition hover:text-[var(--color-teal)] sm:max-w-44"
        aria-expanded={open}
        aria-controls={menuId}
      >
        <span className="sr-only">Group: </span>
        <span className="truncate">{activeGroupName}</span>
        <svg
          aria-hidden
          viewBox="0 0 16 16"
          className={`h-3.5 w-3.5 shrink-0 transition ${open ? "rotate-180" : ""}`}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m4 6 4 4 4-4" />
        </svg>
      </button>
      {open && (
        <ul
          id={menuId}
          className="absolute right-0 top-full z-50 mt-1 min-w-[12rem] rounded-xl border border-[var(--color-border)] bg-[var(--color-panel)] p-1 shadow-lg"
        >
          {groups.map((group) =>
            group.groupId === activeGroupId ? (
              <li key={group.groupId}>
                <span
                  aria-current="true"
                  className="flex min-h-11 items-center rounded-lg bg-[var(--color-teal)]/15 px-3 text-sm font-semibold text-[var(--color-teal)]"
                >
                  {group.name}
                  <span className="sr-only"> (current)</span>
                </span>
              </li>
            ) : (
              <li key={group.groupId}>
                <form action={setActiveGroupAction.bind(null, group.groupId)}>
                  <button
                    type="submit"
                    className="flex min-h-11 w-full items-center rounded-lg px-3 text-left text-sm font-medium text-[var(--color-ink-soft)] hover:bg-[var(--color-tint)] hover:text-[var(--color-ink)]"
                  >
                    {group.name}
                  </button>
                </form>
              </li>
            ),
          )}
        </ul>
      )}
    </div>
  );
}

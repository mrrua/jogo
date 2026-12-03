"use client";

import { useState } from "react";
import { setActiveFamilyAction } from "@/lib/actions";
import { cn } from "@/lib/utils";

type GroupOption = {
  familyId: string;
  name: string;
};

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

  if (groups.length <= 1) {
    return (
      <p className="text-sm text-[var(--color-cyan)] truncate max-w-28 sm:max-w-40 font-medium">
        {activeGroupName}
      </p>
    );
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="text-sm text-[var(--color-cyan)] truncate max-w-28 sm:max-w-40 font-medium hover:text-[var(--color-teal)] transition"
        aria-expanded={open}
        aria-haspopup="listbox"
      >
        {activeGroupName}
        <span className="ml-1 opacity-70">▾</span>
      </button>
      {open && (
        <>
          <button
            type="button"
            className="fixed inset-0 z-40 cursor-default"
            aria-label="Close group menu"
            onClick={() => setOpen(false)}
          />
          <ul
            role="listbox"
            className="absolute right-0 top-full mt-2 z-50 min-w-[11rem] rounded-xl border border-[var(--color-border)] bg-[var(--color-panel)] p-1 shadow-lg"
          >
            {groups.map((group) => {
              const active = group.familyId === activeGroupId;
              return (
                <li key={group.familyId}>
                  {active ? (
                    <span
                      className={cn(
                        "block rounded-lg px-3 py-2 text-sm font-semibold",
                        "bg-[var(--color-teal)]/15 text-[var(--color-teal)]",
                      )}
                    >
                      {group.name}
                    </span>
                  ) : (
                    <form
                      action={setActiveFamilyAction.bind(null, group.familyId)}
                    >
                      <button
                        type="submit"
                        className="w-full text-left rounded-lg px-3 py-2 text-sm font-medium text-[var(--color-ink-soft)] hover:bg-white/5 hover:text-[var(--color-ink)]"
                        onClick={() => setOpen(false)}
                      >
                        {group.name}
                      </button>
                    </form>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}

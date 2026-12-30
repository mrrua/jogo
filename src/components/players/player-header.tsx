"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

/**
 * A player's name and details. Owners get a small Edit button beside the name,
 * which opens the form underneath.
 */
export function PlayerHeader({
  avatar,
  name,
  children,
  editForm,
}: {
  avatar: React.ReactNode;
  name: string;
  children: React.ReactNode;
  editForm?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  /** Once opened, the form stays on the page so closing it keeps what's typed. */
  const [opened, setOpened] = useState(false);
  return (
    <>
      <div className="mt-4 flex items-center gap-4">
        {avatar}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <h1 className="min-w-0 break-words font-[family-name:var(--font-display)] text-4xl tracking-tight">
              {name}
            </h1>
            {editForm && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="shrink-0"
                aria-expanded={open}
                aria-controls={opened ? "edit-member" : undefined}
                aria-label={open ? "Close editing" : `Edit ${name}`}
                onClick={() => {
                  setOpened(true);
                  setOpen(!open);
                }}
              >
                {open ? "Close" : "Edit"}
              </Button>
            )}
          </div>
          {children}
        </div>
      </div>
      {opened && (
        <section
          id="edit-member"
          hidden={!open}
          className="mt-6 space-y-4 rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] p-5"
        >
          <h2 className="font-[family-name:var(--font-display)] text-2xl">Edit member</h2>
          {editForm}
        </section>
      )}
    </>
  );
}

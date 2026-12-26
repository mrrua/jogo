"use client";

import { useState, useTransition } from "react";
import { LOAD_FAILED, attempt } from "@/lib/attempt";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { FormError } from "@/components/ui/form-message";
import { undoImportAction } from "@/lib/import-actions";

export function PastImports({
  imports,
}: {
  imports: { batch: string; when: string; games: number }[];
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [confirm, confirmDialog] = useConfirm();

  if (imports.length === 0) return null;

  return (
    <section className="space-y-3">
      {confirmDialog}
      <h2 className="font-[family-name:var(--font-display)] text-2xl">Past imports</h2>
      <FormError>{error}</FormError>
      <ul className="space-y-2">
        {imports.map((item) => (
          <li
            key={item.batch}
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-panel)] p-4 text-sm"
          >
            <span>
              {item.games} game{item.games === 1 ? "" : "s"}, imported {item.when}
            </span>
            <Button
              type="button"
              variant="secondary"
              disabled={pending}
              onClick={async () => {
                const ok = await confirm("Those games are removed, along with guests the import created.", {
                  title: "Undo this import?",
                  confirmLabel: "Undo import",
                  danger: true,
                });
                if (!ok) return;
                setError(null);
                startTransition(async () => {
                  const result = await attempt(() => undoImportAction(item.batch));
                  if ("error" in result) setError(result.error ?? LOAD_FAILED);
                });
              }}
            >
              Undo
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}

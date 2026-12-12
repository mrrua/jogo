"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

type ConfirmOptions = {
  title?: string;
  confirmLabel?: string;
  danger?: boolean;
};

type Pending = ConfirmOptions & {
  message: string;
  resolve: (ok: boolean) => void;
};

/**
 * In-app replacement for window.confirm, styled like the rest of Jogo.
 *
 *   const [confirm, confirmDialog] = useConfirm();
 *   if (!(await confirm("Delete this?", { danger: true }))) return;
 *   ...
 *   return <>{confirmDialog}...</>;
 */
export function useConfirm() {
  const [pending, setPending] = useState<Pending | null>(null);

  const confirm = useCallback(
    (message: string, options: ConfirmOptions = {}) =>
      new Promise<boolean>((resolve) => setPending({ ...options, message, resolve })),
    [],
  );

  const close = useCallback(
    (ok: boolean) => {
      pending?.resolve(ok);
      setPending(null);
    },
    [pending],
  );

  const dialog = pending ? <ConfirmDialog pending={pending} onClose={close} /> : null;
  return [confirm, dialog] as const;
}

function ConfirmDialog({
  pending,
  onClose,
}: {
  pending: Pending;
  onClose: (ok: boolean) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (el && !el.open) el.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        onClose(false);
      }}
      className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel-elevated)] p-0 text-[var(--color-ink)] shadow-[var(--glow-cyan)] backdrop:bg-black/60"
    >
      <div className="space-y-4 p-5">
        {pending.title && (
          <h2 className="font-[family-name:var(--font-display)] text-2xl">
            {pending.title}
          </h2>
        )}
        <p className="text-[var(--color-ink-soft)]">{pending.message}</p>
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={() => onClose(false)}>
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            variant={pending.danger ? "danger" : "primary"}
            autoFocus
            onClick={() => onClose(true)}
          >
            {pending.confirmLabel ?? "OK"}
          </Button>
        </div>
      </div>
    </dialog>
  );
}

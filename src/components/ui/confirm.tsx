"use client";

import { createPortal } from "react-dom";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

type ConfirmOptions = {
  title?: string;
  confirmLabel?: string;
  cancelLabel?: string;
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
  const cancelRef = useRef<HTMLButtonElement>(null);
  const okRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const messageId = useId();

  useEffect(() => {
    const el = ref.current;
    if (el && !el.open) el.showModal();
    // For anything destructive, Enter must not be the way to say yes.
    (pending.danger ? cancelRef : okRef).current?.focus();
  }, [pending.danger]);

  // On the body, so it shows even when what asked is folded away.
  return createPortal(
    <dialog
      ref={ref}
      aria-labelledby={pending.title ? titleId : messageId}
      aria-describedby={pending.title ? messageId : undefined}
      onCancel={(e) => {
        e.preventDefault();
        onClose(false);
      }}
      className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel-elevated)] p-0 text-[var(--color-ink)] shadow-[var(--glow-cyan)] backdrop:bg-black/60"
    >
      <div className="space-y-4 p-5">
        {pending.title && (
          <h2 id={titleId} className="font-[family-name:var(--font-display)] text-2xl">
            {pending.title}
          </h2>
        )}
        <p id={messageId} className="text-[var(--color-ink-soft)]">
          {pending.message}
        </p>
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            ref={cancelRef}
            type="button"
            variant="ghost"
            onClick={() => onClose(false)}
          >
            {pending.cancelLabel ?? "Cancel"}
          </Button>
          <Button
            type="button"
            ref={okRef}
            variant={pending.danger ? "danger" : "primary"}
            onClick={() => onClose(true)}
          >
            {pending.confirmLabel ?? "OK"}
          </Button>
        </div>
      </div>
    </dialog>,
    document.body,
  );
}

"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { transferPrimaryOwnershipAction } from "@/lib/actions";
import { attempt } from "@/lib/attempt";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { FormError } from "@/components/ui/form-message";

type CoOwner = {
  id: string;
  displayName: string;
};

export function TransferOwnershipForm({ coOwners }: { coOwners: CoOwner[] }) {
  const router = useRouter();
  const [memberId, setMemberId] = useState(coOwners[0]?.id ?? "");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [confirm, confirmDialog] = useConfirm();

  if (coOwners.length === 0) {
    return (
      <p className="text-sm text-[var(--color-muted)]">
        Promote a linked member to co-owner first, then you can transfer primary
        ownership.
      </p>
    );
  }

  async function onTransfer(e: React.FormEvent) {
    e.preventDefault();
    const selected = coOwners.find((c) => c.id === memberId);
    if (
      !(await confirm("You’ll stay as a co-owner.", {
        title: `Make ${selected?.displayName ?? "this co-owner"} the primary owner?`,
        confirmLabel: "Transfer ownership",
      }))
    ) {
      return;
    }
    setPending(true);
    setError(null);
    setMessage(null);
    const result = await attempt(() => transferPrimaryOwnershipAction(memberId));
    setPending(false);
    if ("error" in result && result.error) {
      setError(result.error);
      return;
    }
    setMessage("Primary ownership transferred.");
    router.refresh();
  }

  return (
    <form onSubmit={onTransfer} className="space-y-3">
      {confirmDialog}
      <select
        value={memberId}
        onChange={(e) => setMemberId(e.target.value)}
        className="w-full h-11 rounded-xl border border-[var(--color-border)] px-3 bg-[var(--color-panel)]"
      >
        {coOwners.map((c) => (
          <option key={c.id} value={c.id}>
            {c.displayName}
          </option>
        ))}
      </select>
      <Button type="submit" variant="secondary" size="sm" disabled={pending}>
        {pending ? "Transferring…" : "Transfer primary ownership"}
      </Button>
      <FormError>{error}</FormError>
      {message && (
        <p role="status" className="text-sm text-[var(--color-teal)]">{message}</p>
      )}
    </form>
  );
}

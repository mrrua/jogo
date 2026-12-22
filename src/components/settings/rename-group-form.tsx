"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { renameGroupAction } from "@/lib/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormError, FormSuccess } from "@/components/ui/form-message";

export function RenameGroupForm({
  groupId,
  initialName,
}: {
  groupId: string;
  initialName: string;
}) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(null);
    setSaved(false);
    const formData = new FormData();
    formData.set("groupId", groupId);
    formData.set("name", name);
    try {
      const result = await renameGroupAction(formData);
      if (result?.error) {
        setError(result.error);
        return;
      }
      setSaved(true);
      router.refresh();
    } catch {
      setError("Couldn’t reach Jogo. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="mt-3 flex flex-wrap items-end gap-2">
      <div className="min-w-[12rem] flex-1">
        <Input
          name="name"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setSaved(false);
          }}
          aria-label="Group name"
          required
        />
      </div>
      <Button type="submit" size="sm" variant="secondary" disabled={pending}>
        {pending ? "Saving…" : "Rename"}
      </Button>
      <div className={saved ? "basis-full" : undefined}>
        <FormSuccess>{saved ? "Group renamed." : null}</FormSuccess>
      </div>
      <FormError className="basis-full">{error}</FormError>
    </form>
  );
}

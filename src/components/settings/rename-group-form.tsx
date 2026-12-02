"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { renameFamilyAction } from "@/lib/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function RenameGroupForm({
  familyId,
  initialName,
}: {
  familyId: string;
  initialName: string;
}) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const formData = new FormData();
    formData.set("familyId", familyId);
    formData.set("name", name);
    const result = await renameFamilyAction(formData);
    setPending(false);
    if (result?.error) {
      setError(result.error);
      return;
    }
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="mt-3 flex flex-wrap items-end gap-2">
      <div className="min-w-[12rem] flex-1">
        <Input
          name="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          aria-label="Group name"
          required
        />
      </div>
      <Button type="submit" size="sm" variant="secondary" disabled={pending}>
        {pending ? "Saving…" : "Rename"}
      </Button>
      {error && <p className="w-full text-sm text-[#ff8fa3]">{error}</p>}
    </form>
  );
}

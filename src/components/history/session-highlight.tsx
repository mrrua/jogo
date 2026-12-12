"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { updateSessionHighlightAction } from "@/lib/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FormError } from "@/components/ui/form-message";

export function SessionHighlight({
  sessionId,
  note,
  imageKey,
  canEdit,
}: {
  sessionId: string;
  note: string | null;
  imageKey: string | null;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const hasContent = Boolean(note || imageKey);

  if (!hasContent && !canEdit) return null;

  return (
    <section className="rounded-3xl border border-[var(--color-amber)]/30 bg-[var(--color-panel)] overflow-hidden">
      <div className="px-4 py-3 border-b border-white/5 flex items-center justify-between gap-3">
        <h2 className="font-[family-name:var(--font-display)] text-xl text-[var(--color-amber)]">
          Highlight
        </h2>
        {canEdit && !editing && (
          <button
            type="button"
            className="text-sm font-semibold text-[var(--color-teal)]"
            onClick={() => setEditing(true)}
          >
            {hasContent ? "Edit" : "Add"}
          </button>
        )}
      </div>

      {!editing ? (
        <div className="p-4 space-y-4">
          {note ? (
            <p className="whitespace-pre-wrap text-[var(--color-ink-soft)]">
              {note}
            </p>
          ) : (
            <p className="text-sm text-[var(--color-muted)]">
              No highlight note yet.
            </p>
          )}
          {imageKey && (
            <div className="relative w-full aspect-[4/3] rounded-2xl overflow-hidden border border-[var(--color-border)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/api/media/${imageKey.split("/").map(encodeURIComponent).join("/")}`}
                alt="Game night highlight"
                className="h-full w-full object-cover"
              />
            </div>
          )}
        </div>
      ) : (
        <form
          className="p-4 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            setError(null);
            const formData = new FormData(e.currentTarget);
            startTransition(async () => {
              const result = await updateSessionHighlightAction(
                sessionId,
                formData,
              );
              if (result?.error) {
                setError(result.error);
                return;
              }
              setEditing(false);
              router.refresh();
            });
          }}
        >
          <div>
            <Label htmlFor="highlightNote">Note</Label>
            <Textarea
              id="highlightNote"
              name="highlightNote"
              defaultValue={note ?? ""}
            />
          </div>
          <div>
            <Label htmlFor="highlightImage">Photo</Label>
            <Input
              id="highlightImage"
              name="highlightImage"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
            />
          </div>
          {imageKey && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="removeImage" value="1" />
              Remove current photo
            </label>
          )}
          <FormError>{error}</FormError>
          <div className="flex gap-2">
            <Button type="submit" disabled={pending} size="sm">
              {pending ? "Saving…" : "Save highlight"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setEditing(false)}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}

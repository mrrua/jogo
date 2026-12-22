"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { updateSessionHighlightAction } from "@/lib/actions";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FormError } from "@/components/ui/form-message";
import { PhotoInput } from "@/components/play/photo-input";
import { Plus } from "@/components/ui/icons";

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
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const hasContent = Boolean(note || imageKey);

  if (!hasContent && !canEdit) return null;

  if (!hasContent && !editing) {
    return (
      <button
        id="highlight"
        type="button"
        className="inline-flex min-h-11 scroll-mt-20 items-center text-sm font-semibold text-[var(--color-teal)]"
        onClick={() => setEditing(true)}
      >
        <Plus />
        Add a highlight
      </button>
    );
  }

  return (
    <section id="highlight" className="scroll-mt-20 rounded-3xl border border-[var(--color-amber)]/30 bg-[var(--color-panel)] overflow-hidden">
      <div className="px-4 py-3 border-b border-[var(--color-divider)] flex items-center justify-between gap-3">
        <h2 className="font-[family-name:var(--font-display)] text-xl text-[var(--color-amber)]">
          Highlight
        </h2>
        {canEdit && !editing && (
          <button
            type="button"
            className="-my-2 min-h-11 px-2 text-sm font-semibold text-[var(--color-teal)]"
            onClick={() => setEditing(true)}
          >
            Edit
          </button>
        )}
      </div>

      {!editing ? (
        <div className="p-4 space-y-4">
          {note && (
            <p className="whitespace-pre-wrap text-[var(--color-ink-soft)]">
              {note}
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
            if (photo) formData.set("highlightImage", photo);
            startTransition(async () => {
              try {
                const result = await updateSessionHighlightAction(
                  sessionId,
                  formData,
                );
                if (result?.error) {
                  setError(result.error);
                  return;
                }
                setPhoto(null);
                setEditing(false);
                router.refresh();
              } catch {
                setError("Couldn’t save. Check your connection and try again.");
              }
            });
          }}
        >
          <div>
            <Label htmlFor="highlightNote">Note</Label>
            <Textarea
              id="highlightNote"
              name="highlightNote"
              defaultValue={note ?? ""}
              autoFocus={!hasContent}
            />
          </div>
          <PhotoInput
            id="highlightImage"
            photo={photo}
            onChange={setPhoto}
            onBusyChange={setPhotoBusy}
          />
          {imageKey && (
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="removeImage"
                value="1"
                className="h-5 w-5 shrink-0 accent-[var(--color-teal)]"
              />
              Remove current photo
            </label>
          )}
          <FormError>{error}</FormError>
          <div className="flex gap-2">
            <Button type="submit" disabled={pending || photoBusy} size="sm">
              {pending ? "Saving…" : "Save highlight"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setPhoto(null);
                setEditing(false);
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { FormError } from "@/components/ui/form-message";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PHOTO_ACCEPT, preparePhoto } from "@/lib/photo";

/** Photo picker that checks and shrinks the photo as soon as it's chosen. */
export function PhotoInput({
  id,
  photo,
  onChange,
  onBusyChange,
  hint,
}: {
  id: string;
  photo: File | null;
  onChange: (photo: File | null) => void;
  /** True while a photo is being prepared, so the form can wait for it. */
  onBusyChange?: (busy: boolean) => void;
  hint?: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const latest = useRef(0);

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  function working(value: boolean) {
    setBusy(value);
    onBusyChange?.(value);
  }

  async function choose(file: File | undefined) {
    const ticket = ++latest.current;
    setError(null);
    setPreview(null);
    onChange(null);
    if (!file) return;
    working(true);
    try {
      const ready = await preparePhoto(file);
      if (ticket !== latest.current) return;
      onChange(ready);
      setPreview(URL.createObjectURL(ready));
    } catch (problem) {
      if (ticket !== latest.current) return;
      setError(problem instanceof Error ? problem.message : "That photo can’t be used.");
      if (inputRef.current) inputRef.current.value = "";
    }
    working(false);
  }

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>Photo</Label>
      <Input
        ref={inputRef}
        id={id}
        type="file"
        accept={PHOTO_ACCEPT}
        className="py-2"
        aria-describedby={hint ? `${id}-hint` : undefined}
        onChange={(e) => void choose(e.target.files?.[0])}
      />
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-[var(--color-muted)]">
          {hint}
        </p>
      )}
      {busy && (
        <p role="status" className="text-sm text-[var(--color-muted)]">
          Getting the photo ready…
        </p>
      )}
      <FormError>{error}</FormError>
      {photo && preview && (
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={preview}
            alt="The photo you picked"
            className="h-20 w-20 rounded-xl border border-[var(--color-border)] object-cover"
          />
          <button
            type="button"
            className="min-h-11 px-2 text-sm font-semibold text-[var(--color-teal)]"
            onClick={() => {
              if (inputRef.current) inputRef.current.value = "";
              void choose(undefined);
            }}
          >
            Remove photo
          </button>
        </div>
      )}
    </div>
  );
}

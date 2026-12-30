"use client";

import { useState, type ComponentProps } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** A password box with its own Show button. */
export function PasswordField({
  id,
  label,
  isNew,
  ...props
}: Omit<ComponentProps<"input">, "type" | "autoComplete" | "minLength"> & {
  id: string;
  label: string;
  /** Choosing a password, so say the rule. */
  isNew: boolean;
}) {
  const [shown, setShown] = useState(false);
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <Label htmlFor={id}>{label}</Label>
        <button
          type="button"
          onClick={() => setShown((s) => !s)}
          aria-controls={id}
          className="min-h-11 px-1 text-sm font-medium text-[var(--color-teal)]"
        >
          {shown ? "Hide" : "Show"} password
        </button>
      </div>
      <Input
        {...props}
        id={id}
        type={shown ? "text" : "password"}
        minLength={8}
        autoComplete={isNew ? "new-password" : "current-password"}
        aria-describedby={isNew ? `${id}-hint` : undefined}
      />
      {isNew && (
        <p id={`${id}-hint`} className="mt-2 text-sm text-[var(--color-muted)]">
          At least 8 characters.
        </p>
      )}
    </div>
  );
}

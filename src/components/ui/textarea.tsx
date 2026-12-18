import { cn } from "@/lib/utils";
import type { TextareaHTMLAttributes } from "react";

export function Textarea({
  className,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        "w-full min-h-24 rounded-xl border border-[var(--color-field-border)] bg-[var(--color-sand-deep)] px-3 py-2.5 text-[var(--color-ink)] placeholder:text-[var(--color-muted)] outline-none focus:border-[var(--color-teal)] focus:shadow-[var(--glow-lime)] focus:ring-0",
        className,
      )}
      {...props}
    />
  );
}

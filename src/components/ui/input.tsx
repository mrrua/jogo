import { cn } from "@/lib/utils";
import type { ComponentProps } from "react";

export function Input({
  className,
  ...props
}: ComponentProps<"input">) {
  return (
    <input
      className={cn(
        "w-full h-11 rounded-xl border border-[var(--color-field-border)] bg-[var(--color-sand-deep)] px-3 text-[var(--color-ink)] placeholder:text-[var(--color-muted)]",
        className,
      )}
      {...props}
    />
  );
}

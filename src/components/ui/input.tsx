import { cn } from "@/lib/utils";
import type { InputHTMLAttributes } from "react";

export function Input({
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "w-full h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-sand-deep)] px-3 text-[var(--color-ink)] placeholder:text-[var(--color-muted)] outline-none focus:border-[var(--color-teal)] focus:shadow-[var(--glow-lime)] focus:ring-0",
        className,
      )}
      {...props}
    />
  );
}

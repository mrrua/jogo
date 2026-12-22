import { cn } from "@/lib/utils";
import type { ComponentProps } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "quiet-danger";
type Size = "sm" | "md" | "lg";

const variants: Record<Variant, string> = {
  primary:
    "bg-[var(--color-teal)] text-[var(--color-on-primary)] hover:brightness-110 shadow-[var(--glow-lime)] font-bold",
  secondary:
    "bg-[var(--color-panel)] text-[var(--color-ink)] border border-[var(--color-cyan)]/40 hover:border-[var(--color-cyan)] hover:shadow-[var(--glow-cyan)]",
  ghost:
    "bg-transparent text-[var(--color-ink-soft)] hover:text-[var(--color-teal)] hover:bg-[var(--color-tint)]",
  danger:
    "bg-[#e11d48] text-white hover:brightness-110",
  /** Opens a destructive step that still asks first. */
  "quiet-danger":
    "bg-transparent text-[var(--color-danger)] hover:bg-[var(--color-danger)]/10",
};

const sizes: Record<Size, string> = {
  sm: "h-11 px-3 text-sm",
  md: "h-11 px-4 text-sm",
  lg: "h-12 px-6 text-base",
};

export function Button({
  className,
  variant = "primary",
  size = "md",
  ...props
}: ComponentProps<"button"> & {
  variant?: Variant;
  size?: Size;
}) {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-xl font-medium transition disabled:opacity-50 disabled:pointer-events-none",
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    />
  );
}

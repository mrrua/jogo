import { cn } from "@/lib/utils";
import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

const variants: Record<Variant, string> = {
  primary:
    "bg-[var(--color-teal)] text-[var(--color-on-primary)] hover:brightness-110 shadow-[var(--glow-lime)] font-bold",
  secondary:
    "bg-[var(--color-panel)] text-[var(--color-ink)] border border-[var(--color-cyan)]/40 hover:border-[var(--color-cyan)] hover:shadow-[var(--glow-cyan)]",
  ghost:
    "bg-transparent text-[var(--color-ink-soft)] hover:text-[var(--color-teal)] hover:bg-black/[0.04]",
  danger:
    "bg-[#e11d48] text-white hover:brightness-110",
};

const sizes: Record<Size, string> = {
  sm: "h-9 px-3 text-sm",
  md: "h-11 px-4 text-sm",
  lg: "h-12 px-6 text-base",
};

export function Button({
  className,
  variant = "primary",
  size = "md",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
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

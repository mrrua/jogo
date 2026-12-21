import { cn } from "@/lib/utils";

/** One look for form errors and confirmations across the app. */
export function FormError({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  if (!children) return null;
  return (
    <p
      role="alert"
      className={cn(
        "rounded-xl border border-[var(--color-danger)]/40 bg-[var(--color-danger)]/10 px-3 py-2 text-sm text-[var(--color-danger)]",
        className,
      )}
    >
      {children}
    </p>
  );
}

export function FormSuccess({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  if (!children) return null;
  return (
    <p role="status" className={cn("text-sm text-[var(--color-teal)]", className)}>
      {children}
    </p>
  );
}

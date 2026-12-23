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

/** Leave it on the page and pass null while there is nothing to say. */
export function FormSuccess({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  // Always on the page, even when empty: screen readers only announce text that
  // arrives in a status they already know about.
  return (
    <div role="status" className="empty:sr-only">
      {children ? (
        <p className={cn("text-sm text-[var(--color-teal)]", className)}>{children}</p>
      ) : null}
    </div>
  );
}

import { cn } from "@/lib/utils";

/** Small pill for team and co-op games; competitive free-for-all games show nothing. */
export function OutcomeBadge({
  mode,
  coopWon,
  className,
}: {
  mode: string;
  coopWon?: boolean;
  className?: string;
}) {
  if (mode !== "coop" && mode !== "team") return null;
  const label =
    mode === "team" ? "Teams" : coopWon ? "Co-op win" : "Co-op loss";
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-bold uppercase tracking-wide",
        mode === "team"
          ? "border-[var(--color-cyan)]/50 text-[var(--color-cyan)]"
          : coopWon
            ? "border-[var(--color-teal)]/60 text-[var(--color-teal)]"
            : "border-[var(--color-border)] text-[var(--color-muted)]",
        className,
      )}
    >
      {label}
    </span>
  );
}

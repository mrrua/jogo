import { cn } from "@/lib/utils";

/** One W or L chip per game. */
export function ResultChip({ won, title }: { won: boolean; title?: string }) {
  return (
    <span
      title={title}
      className={cn(
        "inline-flex h-5 w-5 items-center justify-center rounded-md text-[11px] font-bold",
        won
          ? "bg-[var(--color-teal)] text-[var(--color-on-primary)]"
          : "border border-[var(--color-border)] text-[var(--color-muted)]",
      )}
    >
      {won ? "W" : "L"}
    </span>
  );
}

/**
 * Last results as W/L chips, oldest on the left and latest on the right,
 * with the tally alongside so the row reads on its own.
 */
export function FormDots({
  results,
  className,
}: {
  results: { sessionId: string; gameName: string; isWinner: boolean }[];
  className?: string;
}) {
  if (results.length === 0) return null;
  const ordered = [...results].reverse();
  const wins = results.filter((r) => r.isWinner).length;
  return (
    <span className={cn("inline-flex flex-wrap items-center gap-1", className)}>
      {ordered.map((r) => (
        <ResultChip
          key={r.sessionId}
          won={r.isWinner}
          title={`${r.gameName}: ${r.isWinner ? "won" : "lost"}`}
        />
      ))}
      <span className="ml-1 text-xs tabular-nums text-[var(--color-muted)]">
        {wins}–{results.length - wins}
      </span>
    </span>
  );
}

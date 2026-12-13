import { cn } from "@/lib/utils";

/** Last results as dots, oldest on the left so it reads like a timeline. */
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
    <span
      className={cn("inline-flex items-center gap-1", className)}
      title={`Last ${results.length}: ${wins} won, ${results.length - wins} lost`}
    >
      {ordered.map((r) => (
        <span
          key={r.sessionId}
          title={`${r.gameName}: ${r.isWinner ? "won" : "lost"}`}
          className={cn(
            "h-2.5 w-2.5 rounded-full",
            r.isWinner
              ? "bg-[var(--color-teal)] shadow-[0_0_6px_var(--color-teal)]"
              : "bg-[var(--color-muted)]/40",
          )}
        />
      ))}
      <span className="sr-only">
        Last {results.length} games: {wins} won, {results.length - wins} lost
      </span>
    </span>
  );
}

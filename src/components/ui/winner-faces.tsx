import { Avatar } from "@/components/ui/avatar";
import { Crown } from "@/components/ui/icons";
import { cn } from "@/lib/utils";

export type Face = { id: string; name: string; color: string };

/**
 * People shown as their colored circles instead of names. Names stay in the
 * hover title and for screen readers.
 */
export function Faces({
  people,
  max = 4,
  size = "xs",
  label,
  className,
}: {
  people: Face[];
  max?: number;
  size?: "xs" | "sm";
  /** Read out before the names, e.g. "Won by". */
  label?: string;
  className?: string;
}) {
  if (people.length === 0) return null;
  const shown = people.slice(0, max);
  const extra = people.length - shown.length;
  const names = people.map((p) => p.name).join(", ");
  return (
    <span
      className={cn("inline-flex shrink-0 items-center", className)}
      title={label ? `${label}: ${names}` : names}
    >
      <span className="flex -space-x-1.5">
        {shown.map((p) => (
          <Avatar
            key={p.id}
            name={p.name}
            color={p.color}
            className={cn(
              "ring-2 ring-[var(--color-panel)]",
              size === "xs" ? "h-6 w-6 text-[10px]" : "h-8 w-8 text-xs",
            )}
          />
        ))}
      </span>
      {extra > 0 && (
        <span className="ml-1 text-xs text-[var(--color-muted)]">+{extra}</span>
      )}
      <span className="sr-only">
        {label ? `${label}: ` : ""}
        {names}
      </span>
    </span>
  );
}

/**
 * A game's result as faces: a crown + winners, "Team 2" + winners for team games,
 * or the co-op outcome in words.
 */
export function ResultFaces({
  mode,
  winners,
  teamLabel,
  className,
}: {
  mode: string;
  winners: Face[];
  teamLabel?: string | null;
  className?: string;
}) {
  if (mode === "coop") {
    return (
      <span className={cn("text-sm font-semibold text-[var(--color-amber)]", className)}>
        {winners.length > 0 ? "Won together" : "Lost to the game"}
      </span>
    );
  }
  if (winners.length === 0) return null;
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-sm", className)}>
      <Crown className="h-3 w-[1.125rem]" />
      {teamLabel && (
        <span className="font-semibold text-[var(--color-amber)]">{teamLabel}</span>
      )}
      <Faces people={winners} label="Won by" />
    </span>
  );
}

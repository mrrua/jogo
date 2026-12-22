import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

export type StackPlayer = {
  id: string;
  name: string;
  color: string;
  isWinner: boolean;
};

/** Most circles in one stack, so a big table still fits a phone. */
const MAX_SHOWN = 5;

/** Everyone who played, winners last and ringed. Initials stay readable. */
export function PlayerStack({
  players,
  className,
}: {
  players: StackPlayer[];
  className?: string;
}) {
  if (players.length === 0) return null;

  const winners = players.filter((p) => p.isWinner).slice(0, MAX_SHOWN);
  const others = players
    .filter((p) => !p.isWinner)
    .slice(0, MAX_SHOWN - winners.length);
  const shown = [...others, ...winners];
  const extra = players.length - shown.length;

  return (
    <div
      role="img"
      className={cn("flex shrink-0 items-center gap-0.5", className)}
      aria-label={players.map((p) => p.name).join(", ")}
    >
      {extra > 0 && (
        <span className="mr-0.5 text-xs text-[var(--color-muted)]">+{extra}</span>
      )}
      {shown.map((player) => (
        <span
          key={player.id}
          className={cn(
            "inline-flex rounded-full",
            player.isWinner &&
              "mx-0.5 ring-2 ring-[var(--color-amber)] shadow-[var(--glow-pink)]",
          )}
          title={player.isWinner ? `${player.name} (winner)` : player.name}
        >
          <Avatar name={player.name} color={player.color} size="sm" />
        </span>
      ))}
    </div>
  );
}

import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

export type StackPlayer = {
  id: string;
  name: string;
  color: string;
  isWinner: boolean;
};

export function PlayerStack({
  players,
  className,
}: {
  players: StackPlayer[];
  className?: string;
}) {
  const winners = players.filter((p) => p.isWinner);
  const others = players.filter((p) => !p.isWinner);
  const ordered = [...others, ...winners];

  if (ordered.length === 0) return null;

  return (
    <div
      className={cn("flex items-center shrink-0", className)}
      aria-label={players.map((p) => p.name).join(", ")}
    >
      {ordered.map((player, index) => (
        <span
          key={player.id}
          className={cn(
            "relative inline-flex rounded-full ring-2 ring-[var(--color-panel)]",
            index > 0 && "-ml-2.5",
            player.isWinner &&
              "ring-[var(--color-amber)] shadow-[var(--glow-pink)] z-10 ml-1",
          )}
          style={{ zIndex: player.isWinner ? 20 : index + 1 }}
          title={
            player.isWinner ? `${player.name} (winner)` : player.name
          }
        >
          <Avatar name={player.name} color={player.color} size="sm" />
        </span>
      ))}
    </div>
  );
}

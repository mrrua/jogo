import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

type Winner = { id: string; name: string; color: string; score: number | null };

function Crown({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 48 32" className={className} fill="currentColor">
      <path d="M4 8.5a3 3 0 1 1 3.9 2.86L14 18l7.6-11.1a3.4 3.4 0 1 1 4.8 0L34 18l6.1-6.64A3 3 0 1 1 43 11.4L39.6 27H8.4L5 11.4A3 3 0 0 1 4 8.5Z" />
      <rect x="8.4" y="28.5" width="31.2" height="3" rx="1.5" />
    </svg>
  );
}

function joinNames(names: string[]) {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} & ${names[names.length - 1]}`;
}

/** Who won, big enough to hold up to the table. */
export function ResultBanner({
  mode,
  winners,
  teamName,
  justRecorded,
  children,
}: {
  mode: string;
  winners: Winner[];
  /** The winning team, for team games. */
  teamName: string | null;
  justRecorded: boolean;
  /** The game's title and details. */
  children: React.ReactNode;
}) {
  const coop = mode === "coop";
  const won = winners.length > 0;
  const names = joinNames(winners.map((w) => w.name));
  const headline = coop
    ? won
      ? "The group won"
      : "The game won this time"
    : teamName
      ? `${teamName} won`
      : winners.length > 1
        ? `${names} tied for the win`
        : won
          ? `${names} won`
          : "No winner recorded";
  // A tie-break can leave one winner with a shared best score; ties share it.
  const score = !coop && !teamName ? winners[0]?.score : null;
  const detail = [
    (teamName || (coop && won)) && names,
    score != null && `${score} point${score === 1 ? "" : "s"}`,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <section
      className={cn(
        "neon-panel rounded-3xl px-5 py-6 sm:px-8 sm:py-8",
        won && "neon-panel-hot",
      )}
    >
      {children}
      <div
        className={cn(
          "mt-6 flex flex-wrap items-center gap-x-5 gap-y-4",
          justRecorded && won && "winner-reveal",
        )}
      >
        {won && (
          <div className="relative flex -space-x-3 pt-5">
            <Crown className="winner-crown absolute left-1/2 top-0 h-6 w-9 -translate-x-1/2 text-[var(--color-crown)]" />
            {winners.slice(0, 5).map((w) => (
              <Avatar
                key={w.id}
                name={w.name}
                color={w.color}
                size="xl"
                className="ring-4 ring-[var(--color-panel)]"
              />
            ))}
          </div>
        )}
        <div className="min-w-0 flex-1 basis-56">
          <p
            className={cn(
              "text-balance break-words font-[family-name:var(--font-display)] text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl",
              won ? "text-[var(--color-ink)]" : "text-[var(--color-ink-soft)]",
            )}
          >
            {headline}
          </p>
          {detail && (
            <p className="mt-2 text-lg tabular-nums text-[var(--color-ink-soft)]">
              {detail}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

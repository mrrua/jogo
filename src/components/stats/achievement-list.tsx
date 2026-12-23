import Link from "next/link";
import { format } from "date-fns";
import { Avatar } from "@/components/ui/avatar";
import { Trophy } from "@/components/ui/icons";
import { cn } from "@/lib/utils";

export type AchievementItem = {
  id: string;
  title: string;
  /** What it was for, such as "Won 3 games in a row." */
  description?: string | null;
  /** Who unlocked it, where the page isn't already about one person. */
  person?: { id: string; name: string; color: string };
  /** The group it was unlocked in, where that isn't obvious. */
  groupName?: string;
  date?: Date;
};

/** One look for achievements, wherever they're listed. */
export function AchievementList({
  items,
  className = "sm:grid-cols-2",
}: {
  items: AchievementItem[];
  /** Columns on wider screens. */
  className?: string;
}) {
  return (
    <ul className={cn("grid grid-cols-1 gap-3", className)}>
      {items.map((a) => {
        const meta = [
          a.person?.name,
          a.groupName,
          a.date ? format(a.date, "MMM d, yyyy") : null,
        ].filter(Boolean);
        const body = (
          <>
            {a.person ? (
              <Avatar name={a.person.name} color={a.person.color} />
            ) : (
              <Trophy className="mt-0.5 h-6 w-6" />
            )}
            <div className="min-w-0">
              <p className="font-semibold text-[var(--color-amber)]">{a.title}</p>
              {a.description && (
                <p className="text-sm text-[var(--color-ink-soft)]">{a.description}</p>
              )}
              {meta.length > 0 && (
                <p className="mt-1 text-xs text-[var(--color-muted)]">
                  {meta.join(" · ")}
                </p>
              )}
            </div>
          </>
        );
        const look = "flex h-full items-start gap-3 rounded-2xl neon-panel px-4 py-3";
        return (
          <li key={a.id}>
            {a.person ? (
              <Link
                href={`/players/${a.person.id}`}
                className={cn(look, "transition hover:border-[var(--color-amber)]/50")}
              >
                {body}
              </Link>
            ) : (
              <div className={look}>{body}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

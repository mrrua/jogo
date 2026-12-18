import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import type { HeadToHeadRow } from "@/lib/stats";
import { cn } from "@/lib/utils";

/** A player's record against everyone they've faced, most meetings first. */
export function HeadToHeadList({
  name,
  rows,
  viewerMemberId,
}: {
  name: string;
  rows: HeadToHeadRow[];
  viewerMemberId: string;
}) {
  // The viewer's own row goes first, so "how do I do against them" is easy to find.
  const ordered = [
    ...rows.filter((r) => r.memberId === viewerMemberId),
    ...rows.filter((r) => r.memberId !== viewerMemberId),
  ];
  return (
    <ul className="divide-y divide-[var(--color-divider)] rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] overflow-hidden">
      {ordered.map((row) => {
        const isYou = row.memberId === viewerMemberId;
        const decided = row.yourWins + row.theirWins;
        const share = decided > 0 ? row.yourWins / decided : 0.5;
        return (
          <li key={row.memberId}>
            <Link
              href={`/players/${row.memberId}`}
              className={cn(
                "flex items-center gap-3 px-4 py-3 hover:bg-[var(--color-tint)]",
                isYou && "bg-[var(--color-teal)]/[0.06]",
              )}
            >
              <Avatar name={row.displayName} color={row.avatarColor} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">
                  vs {row.displayName}
                  {isYou && (
                    <span className="ml-1.5 text-xs text-[var(--color-teal)]">(you)</span>
                  )}
                </p>
                <div
                  className="mt-1 h-1.5 overflow-hidden rounded-full bg-[var(--color-amber)]/40"
                  aria-hidden
                >
                  <div
                    className="h-full rounded-full bg-[var(--color-teal)]"
                    style={{ width: `${Math.round(share * 100)}%` }}
                  />
                </div>
              </div>
              <div className="shrink-0 text-right">
                <p className="font-bold tabular-nums">
                  <span className="text-[var(--color-teal)]">{row.yourWins}</span>
                  <span className="text-[var(--color-muted)]">–</span>
                  <span className="text-[var(--color-amber)]">{row.theirWins}</span>
                </p>
                <p className="text-xs text-[var(--color-muted)]">
                  {row.meetings} game{row.meetings === 1 ? "" : "s"}
                </p>
              </div>
              <span className="sr-only">
                {name} has won {row.yourWins}, {row.displayName} has won {row.theirWins}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

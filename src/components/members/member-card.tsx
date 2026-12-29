import Link from "next/link";
import { format } from "date-fns";
import { MemberInvite } from "@/components/members/member-invite";
import { Avatar } from "@/components/ui/avatar";
import { formatGameRating } from "@/lib/game-rating-math";
import type { MemberCardStats } from "@/lib/stats";
import { cn } from "@/lib/utils";
import { ArrowRight, Heart } from "@/components/ui/icons";

type CardMember = {
  id: string;
  displayName: string;
  avatarColor: string;
  isGuest: boolean;
  retiredAt: Date | null;
  email: string | null;
  userId: string | null;
};

function Badge({
  children,
  tone = "muted",
}: {
  children: React.ReactNode;
  tone?: "muted" | "amber" | "teal";
}) {
  return (
    <span
      className={cn(
        "shrink-0 rounded-full border px-2 py-0.5 text-xs font-bold uppercase tracking-wide",
        tone === "amber" &&
          "border-[var(--color-amber)]/40 bg-[var(--color-amber)]/10 text-[var(--color-amber)] light:text-[var(--color-ink)]",
        tone === "teal" &&
          "border-[var(--color-teal)]/40 text-[var(--color-teal)]",
        tone === "muted" &&
          "border-[var(--color-border)] text-[var(--color-muted)]",
      )}
    >
      {children}
    </span>
  );
}

/**
 * Full-width member card. It grows on phones rather than cutting details off.
 * Whether someone has joined with their own login only shows to owners.
 */
export function MemberCard({
  member,
  stats,
  favourite,
  roleLabel,
  isYou,
  showAccountInfo,
}: {
  member: CardMember;
  stats: MemberCardStats | undefined;
  favourite: { name: string; average: number } | null;
  roleLabel: string;
  isYou: boolean;
  showAccountInfo: boolean;
}) {
  const retired = Boolean(member.retiredAt);
  const numbers = stats
    ? [
        stats.skill != null
          ? `Skill ${Math.round(stats.skill)}${stats.provisional ? " · still settling" : ""}`
          : null,
        `${stats.wins} win${stats.wins === 1 ? "" : "s"}`,
        stats.winPct != null ? `${Math.round(stats.winPct * 100)}%` : null,
        `${stats.played} game${stats.played === 1 ? "" : "s"}`,
      ].filter(Boolean)
    : ["No games yet"];

  const account = !showAccountInfo
    ? null
    : member.userId
      ? "joined"
      : member.email
        ? "invite pending"
        : "not joined";

  return (
    <div
      className={cn(
        "relative flex min-h-24 items-center gap-4 rounded-3xl border border-[var(--color-border)] px-4 py-3 transition hover:border-[var(--color-teal)]/50",
        // Quieter than the rest, without fading the words.
        retired ? "border-dashed" : "bg-[var(--color-panel)]",
      )}
    >
      <Avatar name={member.displayName} color={member.avatarColor} size="lg" />
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-center gap-2 overflow-hidden">
          <Link
            href={`/players/${member.id}`}
            className="truncate text-lg font-semibold after:absolute after:inset-0 after:rounded-3xl"
          >
            {member.displayName}
          </Link>
          {isYou && <Badge tone="teal">you</Badge>}
          {member.isGuest && <Badge tone="amber">guest</Badge>}
          {retired && <Badge>retired</Badge>}
          {roleLabel !== "Member" && <Badge>{roleLabel}</Badge>}
        </div>
        <p className="text-sm text-[var(--color-teal)] sm:truncate">
          {numbers.join(" · ")}
        </p>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {account && (
            <Badge tone={account === "invite pending" ? "amber" : "muted"}>
              {account}
            </Badge>
          )}
          {/* Retired members can't join from an email, so there's nothing to send. */}
          {showAccountInfo && !retired && (
            <MemberInvite
              memberId={member.id}
              memberName={member.displayName}
              email={member.email}
              joined={Boolean(member.userId)}
            />
          )}
          <p className="min-w-0 text-xs text-[var(--color-muted)]">
            {favourite && (
              <Heart className="mr-1 h-3 w-3 align-[-0.1em] text-[var(--color-amber)]" />
            )}
            {favourite && <span className="sr-only">Favorite: </span>}
            {[
              favourite
                ? `${favourite.name} ${formatGameRating(favourite.average)}/10`
                : stats?.mostPlayed
                  ? `Most played: ${stats.mostPlayed.name}`
                  : null,
              stats?.lastPlayedAt
                ? `last played ${format(stats.lastPlayedAt, "MMM'\u00a0'd")}`
                : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
      </div>
      <span className="hidden sm:block shrink-0 text-sm font-medium text-[var(--color-teal)]">
        {showAccountInfo ? "Edit" : "View"}
        <ArrowRight />
      </span>
    </div>
  );
}

import { format } from "date-fns";
import { OutcomeBadge } from "@/components/history/outcome-badge";
import { PlayerStack } from "@/components/history/player-stack";
import { ResultFaces } from "@/components/ui/winner-faces";
import { winningTeamLabel } from "@/lib/outcome";

type SummarySession = {
  gameNameSnapshot: string;
  outcomeMode: string;
  playedAt: Date;
  players: {
    id: string;
    memberId: string;
    memberNameSnapshot: string;
    isWinner: boolean;
    team: number | null;
    member: { avatarColor: string };
  }[];
};

/**
 * One recorded game in a list: what was played, when, by whom and who won.
 * The name and the winner each get the full width, so neither is cut short.
 */
export function SessionSummary({ session }: { session: SummarySession }) {
  const winners = session.players.filter((p) => p.isWinner);
  return (
    <>
      <p className="flex items-center gap-2 text-lg font-semibold leading-snug">
        <span className="line-clamp-2 min-w-0 break-words">
          {session.gameNameSnapshot}
        </span>
        <OutcomeBadge mode={session.outcomeMode} coopWon={winners.length > 0} />
      </p>
      <div className="mt-1 flex items-center justify-between gap-4">
        <p className="text-sm text-[var(--color-muted)]">
          {format(session.playedAt, "h:mm a")}
        </p>
        <PlayerStack
          players={session.players.map((p) => ({
            id: p.id,
            name: p.memberNameSnapshot,
            color: p.member.avatarColor,
            isWinner: p.isWinner,
          }))}
        />
      </div>
      {/* The badge already says how a co-op game went. */}
      {session.outcomeMode !== "coop" && (
        <ResultFaces
          className="mt-1"
          mode={session.outcomeMode}
          teamLabel={winningTeamLabel(session)}
          winners={winners.map((p) => ({
            id: p.memberId,
            name: p.memberNameSnapshot,
            color: p.member.avatarColor,
          }))}
        />
      )}
    </>
  );
}

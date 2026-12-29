import { isBggConfigured } from "@/lib/bgg";
import { RecordGameForm } from "@/components/play/record-game-form";
import { prisma } from "@/lib/db";
import { isOutcomeMode, type OutcomeMode } from "@/lib/outcome";
import { requireGroupAccess } from "@/lib/session";
import { getQuickPickGames } from "@/lib/stats";
import { visibleGamesWhere } from "@/lib/games";
import { isValid, parseISO } from "date-fns";
import { ArrowRight } from "@/components/ui/icons";

function isValidDate(value: string) {
  return isValid(parseISO(value));
}

export const metadata = { title: "Record a game" };

export default async function PlayPage({
  searchParams,
}: {
  searchParams: Promise<{
    again?: string;
    keep?: string;
    game?: string;
    date?: string;
  }>;
}) {
  const { group, session } = await requireGroupAccess();
  const { again, keep, game: startGame, date: rawDate } = await searchParams;
  // A night from the History list: record into that date, not today.
  const presetDate =
    rawDate && /^\d{4}-\d{2}-\d{2}$/.test(rawDate) && isValidDate(rawDate)
      ? rawDate
      : undefined;

  // "Play again": start from a previous game's players, mode and teams.
  const previous = again
    ? await prisma.gameSession.findFirst({
        where: { id: again, groupId: group.id },
        select: {
          gameId: true,
          gameNameSnapshot: true,
          outcomeMode: true,
          players: { select: { memberId: true, team: true } },
        },
      })
    : null;

  const [games, members, quickPickGames, recentSessions] = await Promise.all([
    prisma.game.findMany({
      where: visibleGamesWhere(group.id),
      orderBy: { name: "asc" },
    }),
    prisma.member.findMany({
      where: { groupId: group.id, retiredAt: null },
      orderBy: { displayName: "asc" },
    }),
    getQuickPickGames(group.id),
    prisma.gameSession.findMany({
      where: { groupId: group.id },
      select: { gameId: true, outcomeMode: true, playedAt: true },
      orderBy: { playedAt: "desc" },
      take: 200,
    }),
  ]);

  const lastOutcomeByGame: Record<string, OutcomeMode> = {};
  for (const s of recentSessions) {
    if (lastOutcomeByGame[s.gameId]) continue;
    if (isOutcomeMode(s.outcomeMode)) {
      lastOutcomeByGame[s.gameId] = s.outcomeMode;
    }
  }

  const startKey = again ? `${again}-${keep ?? "game"}` : (startGame ?? "new");
  const activeIds = new Set(members.map((m) => m.id));
  const keepGame = keep !== "players";
  const preset = previous
    ? {
        gameId: keepGame ? previous.gameId : undefined,
        memberIds: previous.players
          .map((p) => p.memberId)
          .filter((id) => activeIds.has(id)),
        outcomeMode: keepGame && isOutcomeMode(previous.outcomeMode)
          ? previous.outcomeMode
          : undefined,
        teams: Object.fromEntries(
          previous.players
            .filter((p) => p.team != null && activeIds.has(p.memberId))
            .map((p) => [p.memberId, p.team!]),
        ),
      }
    : startGame && games.some((g) => g.id === startGame)
      ? // From a game's Play button: that game picked, players as usual.
        { gameId: startGame, memberIds: [], teams: {} }
      : undefined;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-[family-name:var(--font-display)] text-4xl tracking-tight">
          {previous ? (keepGame ? "Play again" : "Next game") : "Record a game"}
        </h1>
        <p className="mt-2 text-[var(--color-muted)]">
          {previous
            ? keepGame
              ? `Another round of ${previous.gameNameSnapshot} with the same players. Change anything before saving.`
              : "Same players — pick tonight’s next game."
            : "Record tonight or a past night — pick the game, who played, and who won."}
        </p>
      </header>

      {members.filter((m) => !m.isGuest).length < 2 ? (
        <div className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] p-6">
          <p className="text-[var(--color-ink-soft)]">
            Add at least two members before recording a game.
          </p>
          <a
            href="/members"
            className="mt-1 inline-flex min-h-11 items-center text-sm font-semibold text-[var(--color-teal)]"
          >
            Go to Members<ArrowRight />
          </a>
        </div>
      ) : (
        <RecordGameForm
          games={games.map((g) => ({
            id: g.id,
            name: g.name,
            category: g.category,
            minPlayers: g.minPlayers,
            maxPlayers: g.maxPlayers,
            isCooperative: g.isCooperative,
          }))}
          quickPickGames={quickPickGames}
          bggEnabled={isBggConfigured()}
          preset={preset}
          presetDate={presetDate}
          key={startKey}
          startKey={startKey}
          draftKey={`${session.user.id}:${group.id}`}
          lastOutcomeByGame={lastOutcomeByGame}
          members={members.map((m) => ({
            id: m.id,
            displayName: m.displayName,
            avatarColor: m.avatarColor,
            isGuest: m.isGuest,
          }))}
        />
      )}
    </div>
  );
}

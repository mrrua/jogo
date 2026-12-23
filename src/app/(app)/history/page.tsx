import Link from "next/link";
import { format } from "date-fns";
import { HistoryFilters } from "@/components/history/history-filters";
import { OutcomeBadge } from "@/components/history/outcome-badge";
import { PlayerStack } from "@/components/history/player-stack";
import { prisma } from "@/lib/db";
import { describeResult, winningTeamLabel } from "@/lib/outcome";
import { ResultFaces } from "@/components/ui/winner-faces";
import { requireGroupAccess } from "@/lib/session";
import type { Prisma } from "@/generated/prisma/client";
import { ArrowLeft, ArrowRight } from "@/components/ui/icons";

export const metadata = { title: "History" };

const PAGE_SIZE = 25;

type Params = {
  q?: string;
  game?: string;
  member?: string;
  who?: string;
  mode?: string;
  from?: string;
  to?: string;
  page?: string;
};

function validDate(value?: string) {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : undefined;
}

export default async function HistoryPage({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const { group, isOwner } = await requireGroupAccess();
  const params = await searchParams;
  const q = params.q?.trim().slice(0, 100) ?? "";
  const from = validDate(params.from);
  const to = validDate(params.to);
  const page = Math.max(1, Math.floor(Number(params.page)) || 1);
  const people = (params.member ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter((id) => /^[a-z0-9]+$/i.test(id))
    .slice(0, 20);
  const who = params.who === "won" ? "won" : "";
  const mode =
    params.mode === "competitive" ||
    params.mode === "team" ||
    params.mode === "coop"
      ? params.mode
      : "";

  const where: Prisma.GameSessionWhereInput = {
    groupId: group.id,
    ...(params.game ? { gameId: params.game } : {}),
    ...(from || to
      ? {
          playedAt: {
            ...(from ? { gte: new Date(`${from}T00:00:00`) } : {}),
            ...(to ? { lte: new Date(`${to}T23:59:59`) } : {}),
          },
        }
      : {}),
    ...(mode === "competitive"
      ? { outcomeMode: { notIn: ["coop", "team"] } }
      : mode
        ? { outcomeMode: mode }
        : {}),
    ...(people.length === 0
      ? {}
      : who === "won"
        ? { players: { some: { memberId: { in: people }, isWinner: true } } }
        : {
            AND: people.map((id) => ({ players: { some: { memberId: id } } })),
          }),
    ...(q
      ? {
          OR: [
            { gameNameSnapshot: { contains: q } },
            { notes: { contains: q } },
            { highlightNote: { contains: q } },
          ],
        }
      : {}),
  };

  const [games, members, total, sessions] = await Promise.all([
    prisma.game.findMany({
      where: { sessions: { some: { groupId: group.id } } },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    prisma.member.findMany({
      where: { groupId: group.id },
      orderBy: { displayName: "asc" },
      select: {
        id: true,
        displayName: true,
        avatarColor: true,
        isGuest: true,
        retiredAt: true,
      },
    }),
    prisma.gameSession.count({ where }),
    prisma.gameSession.findMany({
      where,
      include: {
        players: {
          include: { member: { select: { avatarColor: true } } },
        },
      },
      orderBy: { playedAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
  ]);

  const filtered = Boolean(
    q || params.game || people.length > 0 || mode || from || to,
  );
  if (total === 0 && !filtered) {
    return (
      <div className="space-y-6">
        <h1 className="font-[family-name:var(--font-display)] text-4xl tracking-tight">
          Game history
        </h1>
        <div className="space-y-4 rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] p-6">
          <div>
            <p className="text-lg font-semibold">No games yet</p>
            <p className="mt-1 text-[var(--color-muted)]">
              Every game you record is kept here, with who played and who won.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link
              href="/play"
              className="inline-flex h-12 items-center rounded-xl bg-[var(--color-teal)] px-5 font-bold text-[var(--color-on-primary)] shadow-[var(--glow-lime)]"
            >
              Record your first game
            </Link>
            {isOwner && (
              <Link
                href="/history/import"
                className="inline-flex min-h-11 items-center text-sm font-semibold text-[var(--color-teal)]"
              >
                Import from CSV<ArrowRight />
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }

  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  // Group this page's games by the night they were played.
  const nights: { dateKey: string; date: Date; sessions: typeof sessions }[] =
    [];
  for (const session of sessions) {
    const dateKey = format(session.playedAt, "yyyy-MM-dd");
    const last = nights.at(-1);
    if (last?.dateKey === dateKey) last.sessions.push(session);
    else nights.push({ dateKey, date: session.playedAt, sessions: [session] });
  }
  const pageHref = (n: number) => {
    const sp = new URLSearchParams();
    for (const key of [
      "q",
      "game",
      "member",
      "who",
      "mode",
      "from",
      "to",
    ] as const) {
      const v = params[key];
      if (v) sp.set(key, v);
    }
    if (n > 1) sp.set("page", String(n));
    const qs = sp.toString();
    return qs ? `/history?${qs}` : "/history";
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-4xl tracking-tight">
            Game history
          </h1>
          <p className="mt-2 text-[var(--color-muted)]">
            Look back at every night on the table (or couch).
          </p>
        </div>
        {isOwner && (
          <Link
            href="/history/import"
            className="inline-flex min-h-11 items-center text-sm font-semibold text-[var(--color-teal)] whitespace-nowrap"
          >
            Import from CSV<ArrowRight />
          </Link>
        )}
      </header>

      <HistoryFilters
        total={total}
        games={games}
        members={members
          .filter((m) => !m.retiredAt || people.includes(m.id))
          .sort((a, b) => Number(a.isGuest) - Number(b.isGuest))
          .map((m) => ({
            id: m.id,
            name: m.displayName,
            color: m.avatarColor,
          }))}
        values={{
          q,
          game: params.game ?? "",
          member: people.join(","),
          who,
          mode,
          from: from ?? "",
          to: to ?? "",
        }}
      />

      {total > 0 && (
        <>
          <p className="text-sm text-[var(--color-muted)]">
            {total} game{total === 1 ? "" : "s"}
            {pageCount > 1 ? ` · page ${page} of ${pageCount}` : ""}
          </p>
          {nights.map((night) => (
            <section key={night.dateKey} className="space-y-2">
              <h2 className="flex items-baseline justify-between gap-3 px-1">
                <Link
                  href={`/nights/${night.dateKey}`}
                  className="inline-flex min-h-11 items-center font-semibold hover:text-[var(--color-teal)]"
                >
                  {format(night.date, "EEEE, MMM d, yyyy")}
                </Link>
                <span className="text-xs text-[var(--color-muted)]">
                  {night.sessions.length} game
                  {night.sessions.length === 1 ? "" : "s"}
                </span>
              </h2>
              <ul className="divide-y divide-[var(--color-divider)] rounded-3xl border border-[var(--color-border)] bg-[var(--color-panel)] overflow-hidden">
                {night.sessions.map((session) => {
                  const result = describeResult(
                    session.outcomeMode,
                    session.players,
                  );
                  const coopWon = session.players.some((p) => p.isWinner);
                  return (
                    <li key={session.id}>
                      <Link
                        href={`/history/${session.id}`}
                        className="block px-4 py-4 hover:bg-[var(--color-tint)]"
                      >
                        <div className="flex items-center justify-between gap-4">
                          <div className="min-w-0">
                            <p className="font-medium text-lg truncate flex items-center gap-2">
                              <span className="truncate">
                                {session.gameNameSnapshot}
                              </span>
                              <OutcomeBadge
                                mode={session.outcomeMode}
                                coopWon={coopWon}
                              />
                            </p>
                            <p className="text-sm text-[var(--color-muted)]">
                              {format(session.playedAt, "h:mm a")}
                            </p>
                            {result && (
                              <ResultFaces
                                className="mt-1"
                                mode={session.outcomeMode}
                                teamLabel={winningTeamLabel(session)}
                                winners={session.players
                                  .filter((p) => p.isWinner)
                                  .map((p) => ({
                                    id: p.memberId,
                                    name: p.memberNameSnapshot,
                                    color: p.member.avatarColor,
                                  }))}
                              />
                            )}
                          </div>
                          <PlayerStack
                            players={session.players.map((p) => ({
                              id: p.id,
                              name: p.memberNameSnapshot,
                              color: p.member.avatarColor,
                              isWinner: p.isWinner,
                            }))}
                          />
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
          {pageCount > 1 && (
            <nav
              className="flex items-center justify-between text-sm font-semibold"
              aria-label="Pages"
            >
              {page > 1 ? (
                <Link
                  href={pageHref(Math.min(page - 1, pageCount))}
                  className="inline-flex min-h-11 items-center text-[var(--color-teal)]"
                >
                  <ArrowLeft />Newer
                </Link>
              ) : (
                <span />
              )}
              <span className="text-[var(--color-muted)] font-normal">
                Page {page} of {pageCount}
              </span>
              {page < pageCount ? (
                <Link
                  href={pageHref(page + 1)}
                  className="inline-flex min-h-11 items-center text-[var(--color-teal)]"
                >
                  Older<ArrowRight />
                </Link>
              ) : (
                <span />
              )}
            </nav>
          )}
        </>
      )}
    </div>
  );
}

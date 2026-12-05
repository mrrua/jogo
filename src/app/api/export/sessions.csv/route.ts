import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { INCLUDE_GUESTS_COOKIE, parseIncludeGuests } from "@/lib/guests";
import { prisma } from "@/lib/db";
import { requireGroupAccess } from "@/lib/session";
import { parseDateParam } from "@/lib/utils";

export const dynamic = "force-dynamic";

function csvCell(value: unknown) {
  const text = value == null ? "" : String(value);
  // Neutralize spreadsheet formula injection
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export async function GET(request: Request) {
  const { group } = await requireGroupAccess();
  const url = new URL(request.url);
  const from = parseDateParam(url.searchParams.get("from"), "start");
  const to = parseDateParam(url.searchParams.get("to"), "end");
  const includeGuests = parseIncludeGuests(
    (await cookies()).get(INCLUDE_GUESTS_COOKIE)?.value,
  );

  const [sessions, members] = await Promise.all([
    prisma.gameSession.findMany({
      where: {
        groupId: group.id,
        ...(from || to
          ? {
              playedAt: {
                ...(from ? { gte: from } : {}),
                ...(to ? { lte: to } : {}),
              },
            }
          : {}),
      },
      include: { players: true },
      orderBy: { playedAt: "asc" },
    }),
    prisma.member.findMany({
      where: { groupId: group.id },
      select: { id: true, isGuest: true },
    }),
  ]);
  const guestIds = new Set(members.filter((m) => m.isGuest).map((m) => m.id));

  const header = [
    "playedAt",
    "game",
    "outcomeMode",
    "players",
    "winners",
    "scores",
    "placements",
    "teams",
    "notes",
    "highlightNote",
  ];
  const lines = [header.join(",")];

  for (const session of sessions) {
    const players = session.players
      .filter((p) => includeGuests || !guestIds.has(p.memberId))
      .sort((a, b) => a.memberNameSnapshot.localeCompare(b.memberNameSnapshot));
    if (players.length === 0) continue;

    lines.push(
      [
        session.playedAt.toISOString(),
        session.gameNameSnapshot,
        session.outcomeMode,
        players.map((p) => p.memberNameSnapshot).join("; "),
        players
          .filter((p) => p.isWinner)
          .map((p) => p.memberNameSnapshot)
          .join("; "),
        players
          .filter((p) => p.score != null)
          .map((p) => `${p.memberNameSnapshot}: ${p.score}`)
          .join("; "),
        players
          .filter((p) => p.placement != null)
          .map((p) => `${p.memberNameSnapshot}: ${p.placement}`)
          .join("; "),
        players
          .filter((p) => p.team != null)
          .map((p) => `${p.memberNameSnapshot}: ${p.team}`)
          .join("; "),
        session.notes,
        session.highlightNote,
      ]
        .map(csvCell)
        .join(","),
    );
  }

  const stamp = new Date().toISOString().slice(0, 10);
  return new NextResponse(`${lines.join("\r\n")}\r\n`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="jogo-sessions-${stamp}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}

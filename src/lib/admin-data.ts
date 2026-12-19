import "server-only";

import { subDays } from "date-fns";
import { getAccountDeletionImpact } from "@/lib/account";
import { prisma } from "@/lib/db";
import { findDuplicatePairs } from "@/lib/game-similarity";

export const PAGE_SIZE = 50;

function page(raw: string | undefined) {
  const n = Number(raw);
  return Number.isInteger(n) && n > 1 ? n : 1;
}

// --- Overview ---------------------------------------------------------------

export async function getAdminOverview() {
  const now = new Date();
  const d7 = subDays(now, 7);
  const d30 = subDays(now, 30);
  const since = (from: Date) => ({ createdAt: { gte: from } });

  const [
    users,
    users7,
    users30,
    groups,
    groups7,
    groups30,
    plays,
    plays7,
    plays30,
    games,
    suspended,
    publicCards,
    openMessages,
    newestUsers,
    recentActions,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: since(d7) }),
    prisma.user.count({ where: since(d30) }),
    prisma.group.count(),
    prisma.group.count({ where: since(d7) }),
    prisma.group.count({ where: since(d30) }),
    prisma.gameSession.count(),
    prisma.gameSession.count({ where: since(d7) }),
    prisma.gameSession.count({ where: since(d30) }),
    prisma.game.count(),
    prisma.user.count({ where: { bannedAt: { not: null } } }),
    prisma.member.count({
      where: { publicProfile: true, publicHiddenAt: null, retiredAt: null, userId: { not: null } },
    }),
    prisma.contactMessage.count({ where: { doneAt: null } }),
    prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      take: 10,
      select: {
        id: true,
        name: true,
        email: true,
        createdAt: true,
        bannedAt: true,
        _count: { select: { memberships: true } },
      },
    }),
    prisma.adminAction.findMany({ orderBy: { createdAt: "desc" }, take: 8 }),
  ]);

  return {
    tiles: [
      { label: "Accounts", total: users, d7: users7, d30: users30 },
      { label: "Groups", total: groups, d7: groups7, d30: groups30 },
      { label: "Games recorded", total: plays, d7: plays7, d30: plays30 },
    ],
    games,
    suspended,
    publicCards,
    openMessages,
    newestUsers,
    recentActions,
  };
}

// --- Accounts ---------------------------------------------------------------

export async function searchUsers(input: { q?: string; filter?: string; page?: string }) {
  const q = (input.q ?? "").trim();
  const current = page(input.page);
  const where = {
    AND: [
      q
        ? {
            OR: [
              { name: { contains: q } },
              { email: { contains: q } },
              { id: q },
              { memberships: { some: { publicUsername: { contains: q.replace(/^@/, "").toLowerCase() } } } },
            ],
          }
        : {},
      input.filter === "suspended" ? { bannedAt: { not: null } } : {},
    ],
  };
  const [total, users] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (current - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        name: true,
        email: true,
        createdAt: true,
        bannedAt: true,
        memberships: {
          select: { publicUsername: true, publicProfile: true, publicHiddenAt: true },
        },
        _count: { select: { memberships: true, sessions: true } },
      },
    }),
  ]);
  return { q, total, page: current, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)), users };
}

export async function getAdminUser(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      emailVerified: true,
      createdAt: true,
      bannedAt: true,
      bannedReason: true,
      sessions: {
        orderBy: { updatedAt: "desc" },
        select: { id: true, updatedAt: true, expiresAt: true, userAgent: true },
      },
      memberships: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          displayName: true,
          role: true,
          retiredAt: true,
          publicUsername: true,
          publicProfile: true,
          publicHiddenAt: true,
          group: { select: { id: true, name: true, ownerUserId: true } },
          _count: { select: { sessionPlayers: true } },
        },
      },
      _count: { select: { sessionsCreated: true } },
    },
  });
  if (!user) return null;
  const [deletion, history] = await Promise.all([
    getAccountDeletionImpact(user.id),
    prisma.adminAction.findMany({
      where: {
        OR: [
          { targetType: "user", targetId: user.id },
          { targetType: "member", targetId: { in: user.memberships.map((m) => m.id) } },
        ],
      },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
  ]);
  return { user, deletion, history };
}

// --- Games ------------------------------------------------------------------

export async function searchGames(input: { q?: string; filter?: string; page?: string }) {
  const q = (input.q ?? "").trim();
  const current = page(input.page);
  const bggId = /^\d+$/.test(q) ? Number(q) : null;
  const where = {
    AND: [
      q
        ? {
            OR: [
              { name: { contains: q } },
              { id: q },
              ...(bggId ? [{ bggId }] : []),
            ],
          }
        : {},
      input.filter === "unplayed" ? { sessions: { none: {} } } : {},
      input.filter === "no-bgg" ? { bggId: null } : {},
    ],
  };
  const [total, games] = await Promise.all([
    prisma.game.count({ where }),
    prisma.game.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (current - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        name: true,
        category: true,
        bggId: true,
        yearPublished: true,
        createdAt: true,
        ownerGroup: { select: { id: true, name: true } },
        _count: { select: { sessions: true } },
      },
    }),
  ]);
  return { q, total, page: current, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)), games };
}

/** Likely duplicates across the whole catalog (newest 3,000 games). */
export async function getCatalogDuplicates() {
  const games = await prisma.game.findMany({
    orderBy: { createdAt: "desc" },
    take: 3000,
    select: { id: true, name: true, bggId: true, _count: { select: { sessions: true } } },
  });
  return findDuplicatePairs(
    games.map((g) => ({ id: g.id, name: g.name, bggId: g.bggId, plays: g._count.sessions })),
  )
    // Two different BoardGameGeek games with similar names are real games.
    .filter(([a, b]) => !(a.bggId && b.bggId))
    .map(([a, b]) => (a.plays >= b.plays ? { keep: a, merge: b } : { keep: b, merge: a }))
    .slice(0, 100);
}

export async function getAdminGame(gameId: string) {
  const game = await prisma.game.findUnique({
    where: { id: gameId },
    include: { ownerGroup: { select: { id: true, name: true } } },
  });
  if (!game) return null;
  const [byGroup, ratings, catalog, history] = await Promise.all([
    prisma.gameSession.groupBy({
      by: ["groupId"],
      where: { gameId },
      _count: { _all: true },
      _max: { playedAt: true },
    }),
    prisma.gameRating.count({ where: { gameId } }),
    prisma.game.findMany({
      where: { id: { not: gameId } },
      orderBy: { name: "asc" },
      select: { id: true, name: true, yearPublished: true, bggId: true },
    }),
    prisma.adminAction.findMany({
      where: { targetType: "game", targetId: gameId },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
  ]);
  const groups = await prisma.group.findMany({
    where: { id: { in: byGroup.map((g) => g.groupId) } },
    select: { id: true, name: true },
  });
  const groupName = new Map(groups.map((g) => [g.id, g.name]));
  return {
    game,
    plays: byGroup.reduce((sum, g) => sum + g._count._all, 0),
    ratings,
    groups: byGroup
      .map((g) => ({
        id: g.groupId,
        name: groupName.get(g.groupId) ?? "Unknown group",
        plays: g._count._all,
        lastPlayed: g._max.playedAt,
      }))
      .sort((a, b) => b.plays - a.plays),
    catalog,
    history,
  };
}

// --- Groups -----------------------------------------------------------------

export async function searchGroups(input: { q?: string; page?: string }) {
  const q = (input.q ?? "").trim();
  const current = page(input.page);
  const where = q
    ? { OR: [{ name: { contains: q } }, { id: q }, { owner: { email: { contains: q } } }] }
    : {};
  const [total, groups] = await Promise.all([
    prisma.group.count({ where }),
    prisma.group.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (current - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        name: true,
        createdAt: true,
        owner: { select: { id: true, name: true, email: true } },
        _count: { select: { members: true, sessions: true } },
        sessions: { orderBy: { playedAt: "desc" }, take: 1, select: { playedAt: true } },
      },
    }),
  ]);
  return { q, total, page: current, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)), groups };
}

export async function getAdminGroup(groupId: string) {
  const group = await prisma.group.findUnique({
    where: { id: groupId },
    select: {
      id: true,
      name: true,
      createdAt: true,
      ownerUserId: true,
      owner: { select: { id: true, name: true, email: true, bannedAt: true } },
      members: {
        orderBy: [{ retiredAt: "asc" }, { displayName: "asc" }],
        select: {
          id: true,
          displayName: true,
          role: true,
          isGuest: true,
          retiredAt: true,
          userId: true,
          user: {
            select: {
              email: true,
              bannedAt: true,
              sessions: { orderBy: { updatedAt: "desc" }, take: 1, select: { updatedAt: true } },
            },
          },
        },
      },
      _count: { select: { sessions: true } },
      sessions: { orderBy: { playedAt: "desc" }, take: 1, select: { playedAt: true } },
    },
  });
  if (!group) return null;
  const history = await prisma.adminAction.findMany({
    where: { targetType: "group", targetId: groupId },
    orderBy: { createdAt: "desc" },
    take: 20,
  });
  return { group, history };
}

// --- Audit log --------------------------------------------------------------

export async function getAdminLog(input: { page?: string }) {
  const current = page(input.page);
  const [total, entries] = await Promise.all([
    prisma.adminAction.count(),
    prisma.adminAction.findMany({
      orderBy: { createdAt: "desc" },
      skip: (current - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
  ]);
  return { total, page: current, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)), entries };
}

// --- Messages ---------------------------------------------------------------

export async function getAdminMessages(input: { filter?: string; page?: string }) {
  const filter = input.filter === "done" || input.filter === "all" ? input.filter : "open";
  const current = page(input.page);
  const where =
    filter === "open" ? { doneAt: null } : filter === "done" ? { doneAt: { not: null } } : {};
  const [total, messages] = await Promise.all([
    prisma.contactMessage.count({ where }),
    prisma.contactMessage.findMany({
      where,
      // Open messages oldest first, so nothing waits forever; done ones newest first.
      orderBy: { createdAt: filter === "open" ? "asc" : "desc" },
      skip: (current - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { user: { select: { id: true, email: true, bannedAt: true } } },
    }),
  ]);
  return { filter, total, page: current, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)), messages };
}

"use server";

import { revalidatePath } from "next/cache";
import { backfillAchievements } from "@/lib/achievements";
import { IMPORT_MAX_ROWS, parseImport } from "@/lib/csv-import";
import { prisma } from "@/lib/db";
import {
  importBatchPrefix,
  importRequestId,
  importedAt,
  isImportBatch,
  newImportBatch,
} from "@/lib/import-batch";
import { resolveOutcomes } from "@/lib/outcome";
import { similarPlayerName } from "@/lib/similar-names";
import { requireGroupAccess } from "@/lib/session";
import { AVATAR_COLORS, normalizeGameName } from "@/lib/utils";

const MAX_IMPORT_BYTES = 2 * 1024 * 1024;

export type ImportSummary = {
  ready: number;
  imported: number;
  duplicates: number;
  newGames: string[];
  newGuests: string[];
  unknownPlayers: string[];
  /** Each game that will be imported, as it was read. */
  preview: { playedAt: string; game: string; players: string[]; winners: string[] }[];
  /** New names that look like someone already in the group. */
  closeNames: { name: string; existing: string }[];
  /** Set once games are saved; what "Undo this import" removes. */
  batch: string | null;
  errors: { line: number; message: string }[];
};

const minuteKey = (gameName: string, date: Date) =>
  `${normalizeGameName(gameName)}@${Math.floor(date.getTime() / 60000)}`;

/**
 * Check (dryRun) or import a sessions CSV for the active group. Owners only.
 * Rows that match an existing game logged at the same minute are skipped, so
 * re-importing a file is safe.
 */
export async function importSessionsAction(input: {
  csv: string;
  addUnknownAsGuests: boolean;
  dryRun: boolean;
}): Promise<{ error: string } | { summary: ImportSummary }> {
  const { session, group, isOwner } = await requireGroupAccess();
  if (!isOwner) return { error: "Only group owners can import games." };
  if (input.csv.length > MAX_IMPORT_BYTES) {
    return { error: "File is too large (2 MB max)." };
  }

  const parsed = parseImport(input.csv);
  const errors = [...parsed.errors];
  if (parsed.rows.length === 0) {
    return {
      summary: {
        ready: 0,
        imported: 0,
        duplicates: 0,
        newGames: [],
        newGuests: [],
        unknownPlayers: [],
        preview: [],
        closeNames: [],
        batch: null,
        errors,
      },
    };
  }

  const times = parsed.rows.map((r) => r.playedAt.getTime());
  const [members, games, existingSessions] = await Promise.all([
    prisma.member.findMany({
      where: { groupId: group.id },
      orderBy: [{ retiredAt: "asc" }, { createdAt: "asc" }],
    }),
    prisma.game.findMany({
      where: {
        nameNormalized: {
          in: [...new Set(parsed.rows.map((r) => normalizeGameName(r.gameName)))],
        },
      },
    }),
    prisma.gameSession.findMany({
      where: {
        groupId: group.id,
        playedAt: {
          gte: new Date(Math.min(...times) - 60000),
          lte: new Date(Math.max(...times) + 60000),
        },
      },
      select: { gameNameSnapshot: true, playedAt: true },
    }),
  ]);

  const memberByName = new Map<string, (typeof members)[number]>();
  for (const m of members) {
    const key = m.displayName.trim().toLowerCase();
    if (!memberByName.has(key)) memberByName.set(key, m);
  }
  const sharedNames = new Set(
    members
      .map((m) => m.displayName.trim().toLowerCase())
      .filter((n, i, all) => all.indexOf(n) !== i),
  );
  const gameByName = new Map(games.map((g) => [g.nameNormalized, g]));
  const existingKeys = new Set(
    existingSessions.map((s) => minuteKey(s.gameNameSnapshot, s.playedAt)),
  );

  const unknownPlayers = new Set<string>();
  const newGames = new Map<string, string>(); // normalized -> display name
  let duplicates = 0;
  type Planned = (typeof parsed.rows)[number] & {
    winners: Set<string>;
    placementById: Record<string, number | null>;
  };
  const planned: Planned[] = [];
  const seenInFile = new Set<string>();

  for (const row of parsed.rows) {
    const key = minuteKey(row.gameName, row.playedAt);
    if (existingKeys.has(key) || seenInFile.has(key)) {
      duplicates += 1;
      continue;
    }

    const shared = row.players.find((p) => sharedNames.has(p.name.toLowerCase()));
    if (shared) {
      errors.push({
        line: row.line,
        message: `Two players are called ${shared.name}. Rename or merge them first.`,
      });
      continue;
    }

    const rowUnknown = row.players
      .map((p) => p.name)
      .filter((n) => !memberByName.has(n.toLowerCase()));
    rowUnknown.forEach((n) => unknownPlayers.add(n));
    if (rowUnknown.length > 0 && !input.addUnknownAsGuests) {
      errors.push({
        line: row.line,
        message: `Unknown player${rowUnknown.length > 1 ? "s" : ""}: ${rowUnknown.join(", ")}`,
      });
      continue;
    }

    // Outcomes are resolved by lower-cased name; ids are attached on import.
    const ids = row.players.map((p) => p.name.toLowerCase());
    const winnerIds = row.winnerNames.map((n) => n.toLowerCase());
    const teams = Object.fromEntries(
      row.players.map((p) => [p.name.toLowerCase(), p.team]),
    );
    const outcome = resolveOutcomes({
      mode: row.mode,
      participantIds: ids,
      winnerIds,
      scores: Object.fromEntries(
        row.players.map((p) => [p.name.toLowerCase(), p.score]),
      ),
      placements: Object.fromEntries(
        row.players.map((p) => [p.name.toLowerCase(), p.placement]),
      ),
      teams,
      winningTeam:
        row.mode === "team"
          ? (teams[winnerIds.find((id) => teams[id] != null) ?? ""] ?? null)
          : null,
      coopWon: row.mode === "coop" ? winnerIds.length > 0 : null,
    });
    if (outcome.error) {
      errors.push({ line: row.line, message: outcome.error });
      continue;
    }

    const gameKey = normalizeGameName(row.gameName);
    if (!gameByName.has(gameKey) && !newGames.has(gameKey)) {
      newGames.set(gameKey, row.gameName.trim());
    }
    seenInFile.add(key);
    planned.push({ ...row, ...outcome });
  }

  const summary: ImportSummary = {
    ready: planned.length,
    imported: 0,
    duplicates,
    newGames: [...newGames.values()],
    newGuests: input.addUnknownAsGuests ? [...unknownPlayers] : [],
    unknownPlayers: [...unknownPlayers],
    preview: planned.map((row) => ({
      playedAt: row.playedAt.toISOString(),
      game: row.gameName,
      players: row.players.map((p) => p.name),
      winners: row.players.filter((p) => row.winners.has(p.name.toLowerCase())).map((p) => p.name),
    })),
    closeNames: [...unknownPlayers].flatMap((name) => {
      const existing = similarPlayerName(name, members.map((m) => m.displayName));
      return existing ? [{ name, existing }] : [];
    }),
    batch: null,
    errors: errors.sort((a, b) => a.line - b.line).slice(0, 50),
  };
  if (input.dryRun || planned.length === 0) return { summary };

  // Create missing guests and games, then the sessions.
  const batch = newImportBatch();
  summary.batch = batch;
  let colorIndex = members.length;
  for (const name of summary.newGuests) {
    const guest = await prisma.member.create({
      data: {
        groupId: group.id,
        displayName: name.trim().slice(0, 60),
        isGuest: true,
        avatarColor: AVATAR_COLORS[colorIndex++ % AVATAR_COLORS.length]!,
      },
    });
    memberByName.set(name.toLowerCase(), guest);
  }
  for (const [nameNormalized, name] of newGames) {
    const game = await prisma.game.upsert({
      where: { nameNormalized },
      update: {},
      create: {
        name: name.slice(0, 120),
        nameNormalized,
        category: "Other",
        ownerGroupId: group.id,
      },
    });
    gameByName.set(nameNormalized, game);
  }

  for (const [index, row] of planned.slice(0, IMPORT_MAX_ROWS).entries()) {
    const game = gameByName.get(normalizeGameName(row.gameName))!;
    await prisma.gameSession.create({
      data: {
        groupId: group.id,
        gameId: game.id,
        gameNameSnapshot: game.name,
        playedAt: row.playedAt,
        outcomeMode: row.mode,
        notes: row.notes || null,
        highlightNote: row.highlightNote || null,
        createdByUserId: session.user.id,
        clientRequestId: importRequestId(batch, index),
        players: {
          create: row.players.map((p) => {
            const key = p.name.toLowerCase();
            const member = memberByName.get(key)!;
            return {
              memberId: member.id,
              memberNameSnapshot: member.displayName,
              score: p.score,
              isWinner: row.winners.has(key),
              placement: row.placementById[key] ?? null,
              team: row.mode === "team" ? p.team : null,
            };
          }),
        },
      },
    });
    summary.imported += 1;
  }

  await backfillAchievements(group.id);

  revalidatePath("/", "layout");
  return { summary };
}

/**
 * Remove every game from one import, and the guests it created who haven't
 * played since. Games added to the catalog stay.
 */
export async function undoImportAction(
  batch: string,
): Promise<{ error: string } | { removed: number }> {
  const { group, isOwner } = await requireGroupAccess();
  if (!isOwner) return { error: "Only group owners can undo an import." };
  if (!isImportBatch(batch)) return { error: "That import wasn’t found." };

  const where = {
    groupId: group.id,
    clientRequestId: { startsWith: importBatchPrefix(batch) },
  };
  const ran = importedAt(batch).getTime();
  const removed = await prisma.$transaction(async (tx) => {
    // Unlocks only lose their link when a game goes, so they are removed first.
    await tx.achievementUnlock.deleteMany({ where: { session: where } });
    const { count } = await tx.gameSession.deleteMany({ where });
    if (count > 0) {
      await tx.member.deleteMany({
        where: {
          groupId: group.id,
          isGuest: true,
          userId: null,
          email: null,
          createdAt: { gte: new Date(ran - 5000), lte: new Date(ran + 5 * 60_000) },
          sessionPlayers: { none: {} },
        },
      });
    }
    return count;
  });
  if (removed === 0) return { error: "That import has already been undone." };

  revalidatePath("/", "layout");
  return { removed };
}

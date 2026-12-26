import { asOutcomeMode, isOutcomeMode, type OutcomeMode } from "@/lib/outcome";

/**
 * Parsing for the session CSV import. Accepts the same columns the export
 * writes; only `playedAt` (or `date`), `game` and `players` are required.
 * Lists inside a cell are separated by ";" and per-player values use
 * "Name: value", e.g. scores = "Ana: 42; Bo: 37".
 */

export const IMPORT_MAX_ROWS = 2000;

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;
  const input = text.replace(/^﻿/, "");

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i]!;
    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }
    if (ch === '"') inQuotes = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && input[i + 1] === "\n") i += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

/** Undo the export's spreadsheet-formula guard ('=..., '+..., etc.). */
function clean(value: string | undefined) {
  const v = (value ?? "").trim();
  return /^'[=+\-@]/.test(v) ? v.slice(1) : v;
}

function list(value: string | undefined) {
  return clean(value)
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean);
}

function pairs(value: string | undefined) {
  const map = new Map<string, string>();
  for (const item of list(value)) {
    const idx = item.lastIndexOf(":");
    if (idx <= 0) continue;
    map.set(item.slice(0, idx).trim().toLowerCase(), item.slice(idx + 1).trim());
  }
  return map;
}

export function parsePlayedAt(raw: string): Date | null {
  const v = raw.trim();
  if (!v) return null;
  // Date only → assume an evening game night.
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return new Date(`${v}T19:00:00`);
  const d = new Date(v.replace(" ", "T"));
  if (Number.isNaN(d.getTime())) return null;
  // Other date-only formats, such as 12/21/2026, get the same evening time.
  if (!/\d:\d/.test(v)) d.setHours(19, 0, 0, 0);
  return d;
}

export type ImportRow = {
  line: number;
  playedAt: Date;
  gameName: string;
  mode: OutcomeMode;
  players: {
    name: string;
    score: number | null;
    placement: number | null;
    team: number | null;
  }[];
  winnerNames: string[];
  notes: string;
  highlightNote: string;
};

export type ImportParseResult = {
  rows: ImportRow[];
  errors: { line: number; message: string }[];
};

export function parseImport(text: string): ImportParseResult {
  const table = parseCsv(text);
  const errors: ImportParseResult["errors"] = [];
  if (table.length < 2) {
    return { rows: [], errors: [{ line: 1, message: "No data rows found." }] };
  }
  const header = table[0]!.map((h) => h.trim().toLowerCase());
  const col = (...names: string[]) =>
    names.map((n) => header.indexOf(n.toLowerCase())).find((i) => i >= 0) ?? -1;
  const idx = {
    playedAt: col("playedAt", "date", "played_at"),
    game: col("game", "gameName"),
    mode: col("outcomeMode", "mode"),
    players: col("players"),
    winners: col("winners", "winner"),
    scores: col("scores"),
    placements: col("placements", "places"),
    teams: col("teams"),
    notes: col("notes"),
    highlight: col("highlightNote", "highlight"),
  };
  const missing = (["playedAt", "game", "players"] as const).filter(
    (k) => idx[k] < 0,
  );
  if (missing.length > 0) {
    return {
      rows: [],
      errors: [
        {
          line: 1,
          message: `Missing column${missing.length > 1 ? "s" : ""}: ${missing.join(", ")}`,
        },
      ],
    };
  }

  const dataRows = table.slice(1);
  if (dataRows.length > IMPORT_MAX_ROWS) {
    errors.push({
      line: IMPORT_MAX_ROWS + 2,
      message: `Only the first ${IMPORT_MAX_ROWS} rows are imported.`,
    });
  }

  const rows: ImportRow[] = [];
  dataRows.slice(0, IMPORT_MAX_ROWS).forEach((cells, i) => {
    const line = i + 2;
    const get = (k: keyof typeof idx) => (idx[k] >= 0 ? cells[idx[k]] : "");
    const playedAt = parsePlayedAt(clean(get("playedAt")));
    const gameName = clean(get("game"));
    const names = list(get("players"));
    if (!playedAt) return errors.push({ line, message: "Unreadable date." });
    if (!gameName) return errors.push({ line, message: "Missing game." });
    if (names.length === 0) return errors.push({ line, message: "No players." });

    const scores = pairs(get("scores"));
    const places = pairs(get("placements"));
    const teams = pairs(get("teams"));
    const rawMode = clean(get("mode")).toLowerCase();
    const mode: OutcomeMode = isOutcomeMode(rawMode)
      ? rawMode
      : teams.size > 0
        ? "team"
        : places.size > 0
          ? "place"
          : scores.size > 0
            ? "score"
            : asOutcomeMode("winner");
    // A CSV "mode" of "score" means high score wins; use "low_score" for low wins.

    const num = (v: string | undefined) => {
      if (v == null || v === "") return null;
      const n = Number(v);
      return Number.isFinite(n) ? n : null;
    };

    rows.push({
      line,
      playedAt,
      gameName,
      mode,
      players: names.map((name) => {
        const key = name.toLowerCase();
        const team = num(teams.get(key));
        const placement = num(places.get(key));
        return {
          name,
          score: num(scores.get(key)),
          placement: placement != null && placement >= 1 ? Math.floor(placement) : null,
          team: team != null && team >= 1 ? Math.floor(team) : null,
        };
      }),
      winnerNames: list(get("winners")),
      notes: clean(get("notes")).slice(0, 1000),
      highlightNote: clean(get("highlight")).slice(0, 2000),
    });
  });

  return { rows, errors };
}

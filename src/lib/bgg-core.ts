import fs from "node:fs/promises";
import path from "node:path";
import { ensureDataSubdir } from "@/lib/data-dir";

/**
 * BoardGameGeek XML API2 client. Import it through "@/lib/bgg" in app code
 * (which is server-only); scripts import this file directly. The token never
 * reaches a browser. BGG's terms allow non-commercial use and ask for credit wherever
 * their data is shown ("Game data from BoardGameGeek").
 */

const BGG_API = "https://boardgamegeek.com/xmlapi2";
const IMAGE_HOST = "cf.geekdo-images.com";
const COOPERATIVE_MECHANIC_ID = "2023";
const CACHE_MS = 60 * 60 * 1000;
const MIN_GAP_MS = 1000;

export type BggSearchHit = {
  bggId: number;
  name: string;
  year: number | null;
};

export type BggGame = {
  bggId: number;
  type: string;
  name: string;
  year: number | null;
  minPlayers: number | null;
  maxPlayers: number | null;
  minPlaytime: number | null;
  maxPlaytime: number | null;
  minAge: number | null;
  description: string | null;
  image: string | null;
  thumbnail: string | null;
  rating: number | null;
  weight: number | null;
  usersRated: number;
  isCooperative: boolean;
  categories: string[];
};

export function isBggConfigured() {
  return Boolean(process.env.BGG_API_TOKEN?.trim());
}

// --- tiny XML helpers (BGG's XML is flat and regular) ----------------------

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
  mdash: "—", ndash: "–", hellip: "…", rsquo: "’", lsquo: "‘",
  rdquo: "”", ldquo: "“", bull: "•", times: "×", eacute: "é",
  egrave: "è", aacute: "á", oacute: "ó", uuml: "ü", ouml: "ö",
  auml: "ä", ntilde: "ñ", ccedil: "ç", szlig: "ß", deg: "°",
};

export function decodeEntities(text: string) {
  // BGG double-encodes some descriptions (&amp;#10;), so decode twice.
  let out = text;
  for (let pass = 0; pass < 2; pass++) {
    out = out
      .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
      .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
      .replace(/&([a-z]+);/gi, (m, name) => NAMED_ENTITIES[name.toLowerCase()] ?? m);
  }
  return out;
}

function attr(tag: string, name: string) {
  const m = tag.match(new RegExp(`\\b${name}="([^"]*)"`));
  return m ? decodeEntities(m[1]!) : null;
}

function valueOf(xml: string, element: string) {
  const m = xml.match(new RegExp(`<${element}\\b[^>]*\\bvalue="([^"]*)"`));
  return m ? decodeEntities(m[1]!) : null;
}

function intOf(xml: string, element: string) {
  const n = Number(valueOf(xml, element));
  return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
}

function floatOf(xml: string, element: string) {
  const n = Number(valueOf(xml, element));
  return Number.isFinite(n) && n > 0 ? n : null;
}

function textOf(xml: string, element: string) {
  const m = xml.match(new RegExp(`<${element}>([\\s\\S]*?)</${element}>`));
  return m ? decodeEntities(m[1]!).trim() : null;
}

function items(xml: string) {
  return xml.match(/<item\b[^>]*>[\s\S]*?<\/item>/g) ?? [];
}

// --- HTTP with caching, spacing, and retries ------------------------------

const cache = new Map<string, { at: number; body: string }>();
let nextCall = 0;

/** Wait for a turn, at least a second after the one before, as BGG asks. */
async function bggTurn() {
  const turn = Math.max(Date.now(), nextCall);
  nextCall = turn + MIN_GAP_MS;
  await new Promise((r) => setTimeout(r, turn - Date.now()));
}

async function bggFetch(pathAndQuery: string): Promise<string> {
  const token = process.env.BGG_API_TOKEN?.trim();
  if (!token) throw new Error("BoardGameGeek isn't set up (BGG_API_TOKEN).");

  const hit = cache.get(pathAndQuery);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.body;

  for (let attempt = 0; attempt < 4; attempt++) {
    await bggTurn();

    const res = await fetch(`${BGG_API}${pathAndQuery}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/xml" },
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
    // 202 = BGG queued the request; 429/5xx = busy. Back off and retry.
    if (res.status === 202 || res.status === 429 || res.status >= 500) {
      await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
      continue;
    }
    if (!res.ok) throw new Error(`BoardGameGeek request failed (${res.status}).`);
    const body = await res.text();
    if (cache.size > 500) cache.clear();
    cache.set(pathAndQuery, { at: Date.now(), body });
    return body;
  }
  throw new Error("BoardGameGeek is busy. Try again in a moment.");
}

// --- API -------------------------------------------------------------------

export async function searchBgg(query: string, opts: { exact?: boolean } = {}) {
  const q = query.trim();
  if (q.length < 2) return [];
  const xml = await bggFetch(
    `/search?type=boardgame&query=${encodeURIComponent(q)}${opts.exact ? "&exact=1" : ""}`,
  );
  const seen = new Set<number>();
  const hits: BggSearchHit[] = [];
  for (const item of items(xml)) {
    const id = Number(attr(item.match(/<item\b[^>]*>/)![0], "id"));
    if (!Number.isInteger(id) || seen.has(id)) continue;
    seen.add(id);
    const nameTag = item.match(/<name\b[^>]*>/)?.[0];
    const name = nameTag ? attr(nameTag, "value") : null;
    if (!name) continue;
    hits.push({ bggId: id, name, year: intOf(item, "yearpublished") });
  }
  return hits;
}

export async function getBggGames(ids: number[]): Promise<BggGame[]> {
  const unique = [...new Set(ids)].filter((id) => Number.isInteger(id) && id > 0);
  const out: BggGame[] = [];
  // BGG allows up to 20 ids per request.
  for (let i = 0; i < unique.length; i += 20) {
    const batch = unique.slice(i, i + 20);
    const xml = await bggFetch(`/thing?stats=1&id=${batch.join(",")}`);
    for (const item of items(xml)) {
      const head = item.match(/<item\b[^>]*>/)![0];
      const primary = item.match(/<name\b[^>]*type="primary"[^>]*>/)?.[0];
      const links = item.match(/<link\b[^>]*>/g) ?? [];
      out.push({
        bggId: Number(attr(head, "id")),
        type: attr(head, "type") ?? "boardgame",
        name: (primary && attr(primary, "value")) || "Untitled",
        year: intOf(item, "yearpublished"),
        minPlayers: intOf(item, "minplayers"),
        maxPlayers: intOf(item, "maxplayers"),
        minPlaytime: intOf(item, "minplaytime"),
        maxPlaytime: intOf(item, "maxplaytime"),
        minAge: intOf(item, "minage"),
        description: textOf(item, "description"),
        image: textOf(item, "image"),
        thumbnail: textOf(item, "thumbnail"),
        rating: floatOf(item, "average"),
        weight: floatOf(item, "averageweight"),
        usersRated: intOf(item, "usersrated") ?? 0,
        isCooperative: links.some(
          (l) =>
            attr(l, "type") === "boardgamemechanic" &&
            attr(l, "id") === COOPERATIVE_MECHANIC_ID,
        ),
        categories: links
          .filter((l) => attr(l, "type") === "boardgamecategory")
          .map((l) => attr(l, "value") ?? "")
          .filter(Boolean),
      });
    }
  }
  return out;
}

export async function getBggGame(id: number) {
  return (await getBggGames([id]))[0] ?? null;
}

/**
 * Search, then rank: exact name matches first, then names starting with the
 * query, then the rest; within each, the most-rated (best known) games first.
 * Returns full details for the top results so the picker can show box art.
 */
export async function searchBggRanked(query: string, limit = 8) {
  const hits = await searchBgg(query);
  if (hits.length === 0) return [];
  const q = query.trim().toLowerCase();
  const tier = (name: string) => {
    const n = name.toLowerCase();
    return n === q ? 0 : n.startsWith(q) ? 1 : 2;
  };
  // Details for a generous slice, then rank by tier and popularity.
  const pool = hits
    .map((h, i) => ({ h, i }))
    .sort((a, b) => tier(a.h.name) - tier(b.h.name) || a.i - b.i)
    .slice(0, 20)
    .map(({ h }) => h.bggId);
  const games = await getBggGames(pool);
  return games
    .sort(
      (a, b) =>
        tier(a.name) - tier(b.name) ||
        b.usersRated - a.usersRated,
    )
    .slice(0, limit);
}

/** Jogo category for a BGG game. */
export function jogoCategoryFor(game: BggGame) {
  const cats = game.categories.map((c) => c.toLowerCase());
  if (cats.includes("party game")) return "Party game";
  if (cats.includes("card game")) return "Card game";
  return "Board game";
}

// --- Box art ---------------------------------------------------------------

const ART_DIR = "game-art";

export function gameArtUrl(file: string) {
  return `/api/game-art/${file}`;
}

async function download(url: string) {
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" || parsed.hostname !== IMAGE_HOST) {
    throw new Error("Unexpected image host.");
  }
  const res = await fetch(parsed, { signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`Image download failed (${res.status}).`);
  const length = Number(res.headers.get("content-length") ?? 0);
  if (length > 25 * 1024 * 1024) throw new Error("Image too large.");
  return Buffer.from(await res.arrayBuffer());
}

type SharpFn = (input: Buffer) => {
  resize: (opts: { width: number; height: number; fit: "inside"; withoutEnlargement: boolean }) => {
    webp: (opts: { quality: number }) => { toBuffer: () => Promise<Buffer> };
  };
};

async function loadSharp(): Promise<SharpFn | null> {
  try {
    const mod = (await import("sharp")) as unknown as { default: SharpFn };
    return mod.default;
  } catch {
    return null;
  }
}

/**
 * Save a game's box art on Jogo's own server so pages never wait on BGG.
 * Makes a ~600px cover and a ~200px thumbnail (WebP via sharp when available;
 * otherwise BGG's own small thumbnail is used for both).
 */
export async function cacheBoxArt(game: BggGame) {
  if (!game.image && !game.thumbnail) return null;
  const dir = await ensureDataSubdir(ART_DIR);
  const sharp = await loadSharp();

  if (sharp && game.image) {
    try {
      const original = await download(game.image);
      const cover = await sharp(original)
        .resize({ width: 600, height: 600, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 80 })
        .toBuffer();
      const thumb = await sharp(original)
        .resize({ width: 200, height: 200, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 75 })
        .toBuffer();
      await fs.writeFile(path.join(dir, `${game.bggId}.webp`), cover);
      await fs.writeFile(path.join(dir, `${game.bggId}-thumb.webp`), thumb);
      return {
        imageUrl: gameArtUrl(`${game.bggId}.webp`),
        thumbnailUrl: gameArtUrl(`${game.bggId}-thumb.webp`),
      };
    } catch (error) {
      console.error("[bgg-art]", error);
    }
  }

  const source = game.thumbnail ?? game.image!;
  try {
    const bytes = await download(source);
    const ext = /\.png(\b|$)/i.test(new URL(source).pathname) ? "png" : "jpg";
    const file = `${game.bggId}-thumb.${ext}`;
    await fs.writeFile(path.join(dir, file), bytes);
    return { imageUrl: gameArtUrl(file), thumbnailUrl: gameArtUrl(file) };
  } catch (error) {
    console.error("[bgg-art]", error);
    return null;
  }
}

/**
 * Columns to write from BGG data. BGG facts are always refreshed; the game's
 * own details (description, player counts) are only filled in when empty, and
 * the name is never changed. Pass art from cacheBoxArt, or null to keep the
 * game's current art.
 */
export function bggGameColumns(
  bgg: BggGame,
  existing: {
    description: string | null;
    minPlayers: number | null;
    maxPlayers: number | null;
    imageUrl: string | null;
    thumbnailUrl: string | null;
  } | null,
  art: { imageUrl: string; thumbnailUrl: string } | null,
) {
  return {
    bggId: bgg.bggId,
    yearPublished: bgg.year,
    minPlaytime: bgg.minPlaytime,
    maxPlaytime: bgg.maxPlaytime,
    minAge: bgg.minAge,
    bggRating: bgg.rating,
    bggWeight: bgg.weight,
    isCooperative: bgg.isCooperative,
    imageUrl: art?.imageUrl ?? existing?.imageUrl ?? null,
    thumbnailUrl: art?.thumbnailUrl ?? existing?.thumbnailUrl ?? null,
    bggSyncedAt: new Date(),
    description: existing?.description || bgg.description,
    minPlayers: existing?.minPlayers ?? bgg.minPlayers,
    maxPlayers: existing?.maxPlayers ?? bgg.maxPlayers,
  };
}

/**
 * Best BGG match for a game name: exact-name hits, most-rated first.
 * Null when nothing matches the name exactly.
 */
export async function bestBggMatch(name: string) {
  const hits = await searchBgg(name, { exact: true });
  if (hits.length === 0) return null;
  const games = await getBggGames(hits.slice(0, 20).map((h) => h.bggId));
  const wanted = name.trim().toLowerCase();
  return (
    games
      .filter((g) => g.type === "boardgame" || g.name.toLowerCase() === wanted)
      .sort((a, b) => b.usersRated - a.usersRated)[0] ?? null
  );
}

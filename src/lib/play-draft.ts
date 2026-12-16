import { isOutcomeMode, type OutcomeMode } from "@/lib/outcome";

/**
 * A half-entered game, kept in this browser so a reload, a stray tap on the
 * menu or the phone closing Jogo doesn't lose it. Photos can't be kept.
 */
export type PlayDraft = {
  savedAt: number;
  /** Which start the draft came from: "new", a game, or a "Play again". */
  startKey: string;
  requestId: string;
  game: {
    id: string;
    name: string;
    category: string;
    minPlayers?: number | null;
    maxPlayers?: number | null;
    isCooperative?: boolean | null;
  } | null;
  outcomeMode: OutcomeMode;
  selected: string[];
  scores: Record<string, string>;
  order: string[];
  tied: string[];
  winnerIds: string[];
  teams: Record<string, number>;
  teamCount: number;
  winningTeam: number | null;
  coopResult: "won" | "lost" | null;
  playedAt: string;
  notes: string;
  highlightNote: string;
  hadPhoto: boolean;
};

const MAX_AGE_MS = 12 * 60 * 60 * 1000;
const PREFIX = "jogo:play-draft:v1:";

// Storage can be off (private browsing, full disk): recording still works.
export function readDraft(key: string): PlayDraft | null {
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    if (!raw) return null;
    const draft = JSON.parse(raw) as PlayDraft;
    if (
      typeof draft?.savedAt !== "number" ||
      Date.now() - draft.savedAt > MAX_AGE_MS ||
      !isOutcomeMode(draft.outcomeMode) ||
      !Array.isArray(draft.selected) ||
      !Array.isArray(draft.order) ||
      !Array.isArray(draft.tied) ||
      !Array.isArray(draft.winnerIds)
    ) {
      window.localStorage.removeItem(PREFIX + key);
      return null;
    }
    return draft;
  } catch {
    return null;
  }
}

export function writeDraft(key: string, draft: PlayDraft) {
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(draft));
  } catch {
    /* ignore */
  }
}

export function clearDraft(key: string) {
  try {
    window.localStorage.removeItem(PREFIX + key);
  } catch {
    /* ignore */
  }
}

/** Sent with every attempt to save a form, so a retry can't record it twice. */
export function newRequestId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

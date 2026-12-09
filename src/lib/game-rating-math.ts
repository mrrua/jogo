/** Game ratings are whole numbers from 1 to 10 (BoardGameGeek uses the same scale). */
export const GAME_RATING_MIN = 1;
export const GAME_RATING_MAX = 10;

export function isValidRating(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= GAME_RATING_MIN &&
    value <= GAME_RATING_MAX
  );
}

/**
 * A player's rating of a game is the plain average of the plays they rated.
 * Plays they didn't rate don't count. Null when nothing is rated.
 */
export function averageRating(ratings: number[]): number | null {
  if (ratings.length === 0) return null;
  return ratings.reduce((sum, r) => sum + r, 0) / ratings.length;
}

/** "8", "6.5", "7.3" — one decimal, trailing .0 dropped. */
export function formatGameRating(value: number) {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export type RatingSaveResult =
  | { error: string }
  | { ok: true; overall: { average: number; count: number } | null };

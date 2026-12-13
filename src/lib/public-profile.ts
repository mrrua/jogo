/** Rules for public player-card usernames (client-safe). */

export const USERNAME_MIN = 3;
export const USERNAME_MAX = 24;

/** Lowercase letters, numbers, - and _; starts and ends with a letter or number. */
const USERNAME_RE = /^[a-z0-9](?:[a-z0-9_-]*[a-z0-9])?$/;

const RESERVED = new Set([
  "admin", "administrator", "api", "app", "help", "jogo", "login", "logout",
  "me", "moderator", "official", "root", "settings", "signup", "staff",
  "support", "system", "u", "www",
]);

export function normalizeUsername(value: string) {
  return value.trim().replace(/^@/, "").toLowerCase();
}

/** Returns an error message, or null when the username is acceptable. */
export function usernameProblem(username: string): string | null {
  if (username.length < USERNAME_MIN) return `Use at least ${USERNAME_MIN} characters.`;
  if (username.length > USERNAME_MAX) return `Use at most ${USERNAME_MAX} characters.`;
  if (!USERNAME_RE.test(username)) {
    return "Use letters, numbers, - and _, starting and ending with a letter or number.";
  }
  if (RESERVED.has(username)) return "That username is reserved. Try another.";
  return null;
}

export type PublicCardSettings = {
  memberId: string;
  enabled: boolean;
  username: string;
  showSkill: boolean;
  showWinRate: boolean;
  showFavourites: boolean;
  showRival: boolean;
  showAchievements: boolean;
};

export type PublicCardSaveResult = { error: string } | { ok: true; username: string | null };

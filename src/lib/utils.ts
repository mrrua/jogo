import { clsx, type ClassValue } from "clsx";

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

export function normalizeGameName(name: string) {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

/** "1 game", "2 games". */
export function count(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

export function formatWinPct(wins: number, played: number) {
  if (played === 0) return "—";
  return `${Math.round((wins / played) * 100)}%`;
}

/** Names screen readers say for each avatar color, in AVATAR_COLORS order. */
export const AVATAR_COLOR_NAMES = [
  "Lime",
  "Magenta",
  "Cyan",
  "Orange",
  "Yellow",
  "Violet",
  "Mint",
  "Coral",
  "Blue",
  "Pink",
  "Amber",
  "Sky",
] as const;

export const AVATAR_COLORS = [
  "#39ff14",
  "#ff2bd6",
  "#2de2e6",
  "#ff6b35",
  "#facc15",
  "#a78bfa",
  "#34d399",
  "#fb7185",
  "#60a5fa",
  "#f472b6",
  "#fbbf24",
  "#22d3ee",
] as const;

/** The first color nobody has, or the one the fewest players share. */
export function freeAvatarColor(used: string[]): string {
  const count = (color: string) =>
    used.filter((u) => u.toLowerCase() === color).length;
  return [...AVATAR_COLORS].sort((a, b) => count(a) - count(b))[0]!;
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}

/** Primary owner, then co-owners, active before retired, then name. */
export function sortMembers<
  T extends {
    role: string;
    displayName: string;
    userId?: string | null;
    retiredAt?: Date | null;
  },
>(members: T[], primaryOwnerUserId?: string | null): T[] {
  return [...members].sort((a, b) => {
    const aPrimary = Boolean(
      primaryOwnerUserId && a.userId && a.userId === primaryOwnerUserId,
    );
    const bPrimary = Boolean(
      primaryOwnerUserId && b.userId && b.userId === primaryOwnerUserId,
    );
    if (aPrimary !== bPrimary) return aPrimary ? -1 : 1;
    if (a.role === "owner" && b.role !== "owner") return -1;
    if (b.role === "owner" && a.role !== "owner") return 1;
    const aRetired = Boolean(a.retiredAt);
    const bRetired = Boolean(b.retiredAt);
    if (aRetired !== bRetired) return aRetired ? 1 : -1;
    return a.displayName.localeCompare(b.displayName);
  });
}

export function memberRoleLabel(
  member: {
    role: string;
    userId?: string | null;
    retiredAt?: Date | string | null;
  },
  primaryOwnerUserId?: string | null,
) {
  if (member.retiredAt) {
    return member.userId ? "Retired" : "Ex-member";
  }
  if (primaryOwnerUserId && member.userId === primaryOwnerUserId) {
    return "Owner";
  }
  if (member.role === "owner") return "Co-owner";
  return "Member";
}

/** Parse a yyyy-MM-dd query value into a local Date (start or end of day). */
export function parseDateParam(
  value: string | string[] | null | undefined,
  edge: "start" | "end",
): Date | null {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
  const [y, m, d] = raw.split("-").map(Number);
  const date =
    edge === "start"
      ? new Date(y!, m! - 1, d!, 0, 0, 0, 0)
      : new Date(y!, m! - 1, d!, 23, 59, 59, 999);
  return Number.isNaN(date.getTime()) ? null : date;
}

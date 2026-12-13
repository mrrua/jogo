/** Sorting for the Members page (shared by server and client). */
import type { MemberCardStats } from "@/lib/stats";

export const MEMBER_SORTS = {
  roster: "Roster order",
  name: "Name (A–Z)",
  wins: "Most wins",
  skill: "Highest skill",
  winrate: "Best win rate",
  games: "Most games",
  recent: "Recently active",
} as const;
export type MemberSort = keyof typeof MEMBER_SORTS;

export function parseMemberSort(value: string | undefined): MemberSort {
  return value && value in MEMBER_SORTS ? (value as MemberSort) : "roster";
}

/** Win rate only counts once someone has a few competitive games. */
export const WIN_RATE_MIN_GAMES = 3;

export function sortMemberCards<T extends { id: string; displayName: string }>(
  members: T[],
  sort: MemberSort,
  stats: (id: string) => MemberCardStats | undefined,
): T[] {
  if (sort === "roster") return members;
  const value = (m: T): number | null => {
    const s = stats(m.id);
    if (!s) return null;
    switch (sort) {
      case "wins":
        return s.wins;
      case "skill":
        return s.skill;
      case "winrate":
        return s.competitive >= WIN_RATE_MIN_GAMES ? s.winPct : null;
      case "games":
        return s.played;
      case "recent":
        return s.lastPlayedAt?.getTime() ?? null;
      default:
        return null;
    }
  };
  return [...members].sort((a, b) => {
    if (sort !== "name") {
      const va = value(a);
      const vb = value(b);
      if (va != null || vb != null) {
        if (va == null) return 1;
        if (vb == null) return -1;
        if (vb !== va) return vb - va;
      }
    }
    return a.displayName.localeCompare(b.displayName);
  });
}

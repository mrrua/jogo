import "server-only";
import { getMemberAchievements } from "@/lib/achievements";
import { prisma } from "@/lib/db";
import { getMemberFavouriteGames } from "@/lib/game-ratings";
import { normalizeUsername } from "@/lib/public-profile";
import { getHeadToHead, getPlayerStats } from "@/lib/stats";
import { initials } from "@/lib/utils";

export type PublicCardData = {
  username: string;
  name: string;
  color: string;
  played: number;
  wins: number;
  winPct: number | null;
  skill: { value: number; peak: number; provisional: boolean } | null;
  /** Skill after each competitive game, oldest first (empty when Skill is hidden). */
  skillHistory: number[];
  achievements: { id: string; title: string; description: string; unlockedAt: Date }[];
  streak: number;
  form: boolean[];
  bestGame: { name: string; wins: number; played: number } | null;
  favourites: { name: string; average: number }[];
  /** Rival shown by initials only: they didn't choose to be on this card. */
  rival: { initials: string; color: string; wins: number; losses: number; meetings: number } | null;
};

/** Everything a public card shows, or null when it isn't (or is no longer) public. */
export async function getPublicCard(rawUsername: string): Promise<PublicCardData | null> {
  const username = normalizeUsername(decodeURIComponent(rawUsername));
  const member = await prisma.member.findUnique({
    where: { publicUsername: username },
  });
  if (
    !member ||
    !member.publicProfile ||
    member.publicHiddenAt ||
    member.retiredAt ||
    !member.userId
  ) {
    return null;
  }

  const [stats, h2h, favourites, unlocked] = await Promise.all([
    getPlayerStats(member.id),
    member.publicShowRival
      ? getHeadToHead(member.groupId, member.id, { includeGuests: false })
      : Promise.resolve([]),
    member.publicShowFavourites ? getMemberFavouriteGames(member.id) : Promise.resolve([]),
    member.publicShowAchievements ? getMemberAchievements(member.id) : Promise.resolve([]),
  ]);
  if (!stats) return null;

  const rival = h2h[0];
  const best = stats.bestGames[0];
  return {
    username,
    name: member.displayName,
    color: member.avatarColor,
    played: stats.played,
    wins: stats.wins,
    winPct: member.publicShowWinRate && stats.played > 0 ? stats.wins / stats.played : null,
    skill:
      member.publicShowSkill && stats.rating
        ? {
            value: Math.round(stats.rating.rating),
            peak: Math.round(stats.rating.peak),
            provisional: stats.rating.provisional,
          }
        : null,
    skillHistory: member.publicShowSkill ? stats.ratingHistory : [],
    achievements: unlocked
      .filter((a) => a.rule)
      .map((a) => ({
        id: a.id,
        title: a.rule!.title,
        description: a.rule!.description.replace(" in this group", ""),
        unlockedAt: a.unlockedAt,
      })),
    streak: stats.currentStreak,
    form: [...stats.form].reverse().map((r) => r.isWinner),
    bestGame: best ? { name: best.name, wins: best.wins, played: best.played } : null,
    favourites: favourites.slice(0, 3).map((f) => ({ name: f.name, average: f.average })),
    rival: rival
      ? {
          initials: initials(rival.displayName),
          color: rival.avatarColor,
          wins: rival.yourWins,
          losses: rival.theirWins,
          meetings: rival.meetings,
        }
      : null,
  };
}

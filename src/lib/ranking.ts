/** Competition ranking: ties share a place; next place skips (1,1,3). */
export function competitionRank(
  index: number,
  scores: number[],
): { rank: number; isTieContinuation: boolean } {
  if (index === 0) return { rank: 1, isTieContinuation: false };
  if (scores[index] === scores[index - 1]) {
    // Walk back to the start of this tie group for the shared rank.
    let start = index;
    while (start > 0 && scores[start] === scores[start - 1]) start -= 1;
    return { rank: start + 1, isTieContinuation: true };
  }
  return { rank: index + 1, isTieContinuation: false };
}

export function rankLabel(rank: number, isTieContinuation: boolean) {
  if (isTieContinuation) return "—";
  return `#${rank}`;
}

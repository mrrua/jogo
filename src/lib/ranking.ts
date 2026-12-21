/**
 * Competition ranking: ties share a place; next place skips (1,1,3).
 * `isTied` is true for every member of a tie, including the first.
 */
export function competitionRank(
  index: number,
  scores: number[],
): { rank: number; isTieContinuation: boolean; isTied: boolean } {
  const tiedAbove = index > 0 && scores[index] === scores[index - 1];
  const tiedBelow =
    index < scores.length - 1 && scores[index] === scores[index + 1];
  const isTied = tiedAbove || tiedBelow;

  if (index === 0) return { rank: 1, isTieContinuation: false, isTied };
  if (tiedAbove) {
    // Walk back to the start of this tie group for the shared rank.
    let start = index;
    while (start > 0 && scores[start] === scores[start - 1]) start -= 1;
    return { rank: start + 1, isTieContinuation: true, isTied };
  }
  return { rank: index + 1, isTieContinuation: false, isTied };
}

/** Tied places read "T2" so a shared place never looks like missing data. */
export function rankLabel(rank: number, isTied: boolean) {
  return isTied ? `T${rank}` : `#${rank}`;
}

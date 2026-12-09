/**
 * Loose matching for spotting the same game entered twice ("Ticket to Ride" vs
 * "Ticket To Ride!", "Catan" vs "The Settlers of Catan" won't match, "Carcassone"
 * vs "Carcassonne" will).
 */
export function similarityKey(name: string) {
  return name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/&/g, "and")
    .replace(/^the\s+/, "")
    .replace(/[^a-z0-9]/g, "");
}

function editDistance(a: string, b: string) {
  if (a === b) return 0;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(
        prev[j]! + 1,
        cur[j - 1]! + 1,
        prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    prev = cur;
  }
  return prev[b.length]!;
}

export function isLikelyDuplicate(a: string, b: string) {
  const ka = similarityKey(a);
  const kb = similarityKey(b);
  if (!ka || !kb) return false;
  if (ka === kb) return true;
  const shorter = Math.min(ka.length, kb.length);
  // Short names ("Uno", "Go") are too easy to confuse; demand an exact match.
  if (shorter < 5) return false;
  // Allow a typo or two, scaled to length.
  return editDistance(ka, kb) <= (shorter >= 12 ? 2 : 1);
}

/** Pairs of likely duplicates among the given games, each pair once. */
export function findDuplicatePairs<T extends { id: string; name: string }>(
  games: T[],
): [T, T][] {
  const pairs: [T, T][] = [];
  for (let i = 0; i < games.length; i++) {
    for (let j = i + 1; j < games.length; j++) {
      if (isLikelyDuplicate(games[i]!.name, games[j]!.name)) {
        pairs.push([games[i]!, games[j]!]);
      }
    }
  }
  return pairs;
}

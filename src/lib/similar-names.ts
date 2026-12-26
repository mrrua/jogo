/** Letters and digits only, lowercased. */
const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/** True when one edit (add, drop, change or swap a letter) turns a into b. */
function oneEditApart(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i += 1;
  const rest = (x: number, y: number) => a.slice(x) === b.slice(y);
  return (
    rest(i + 1, i + 1) ||
    rest(i + 1, i) ||
    rest(i, i + 1) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && rest(i + 2, i + 2))
  );
}

/** The existing player a new name was probably meant to be, if any. */
export function similarPlayerName(name: string, existing: string[]) {
  const wanted = plain(name);
  return (
    existing.find((other) => {
      const have = plain(other);
      const firstName = plain(other.trim().split(/\s+/)[0] ?? "");
      return (
        have === wanted ||
        firstName === wanted ||
        (Math.min(have.length, wanted.length) >= 3 && oneEditApart(wanted, have))
      );
    }) ?? null
  );
}

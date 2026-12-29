const KEYS = ["q", "game", "member", "who", "mode", "from", "to"];

/**
 * The History filters and page in an address, and nothing else. Results carry
 * this so their back link returns to the same place in the list.
 */
export function historyQuery(params: URLSearchParams, page = Number(params.get("page"))) {
  const kept = new URLSearchParams();
  for (const key of KEYS) {
    const value = params.get(key);
    if (value) kept.set(key, value);
  }
  if (Number.isInteger(page) && page > 1) kept.set("page", String(page));
  return kept.toString();
}

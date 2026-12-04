export const INCLUDE_GUESTS_COOKIE = "jogo_include_guests";

export function parseIncludeGuests(value: string | undefined | null) {
  return value === "1" || value === "true";
}

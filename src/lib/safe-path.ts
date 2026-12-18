/** Where pages hand the current address to the sign-in redirect. */
export const PATH_HEADER = "x-jogo-path";

/**
 * A path inside Jogo to return to after signing in, or null. Anything that
 * could lead off the site (//host, /\host, a scheme) or back to sign-in is
 * refused.
 */
export function safeNextPath(raw: string | null | undefined): string | null {
  if (!raw || raw.length > 512) return null;
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) return null;
  if (/[\u0000-\u001f\u007f]/.test(raw)) return null;
  const path = raw.split(/[?#]/)[0]!;
  if (/^\/(login|signup|forgot-password|reset-password|api)(\/|$)/.test(path)) return null;
  if (path === "/" || path === "/dashboard") return null;
  return raw;
}

import { isIP } from "node:net";

/** Set on requests to the sign-in API by our own code, never taken from outside. */
export const CLIENT_IP_HEADER = "x-jogo-client-ip";

/** Addresses inside a host's own network, and the one Cloudflare Workers share. */
function isInternal(ip: string) {
  return (
    /^(::ffff:)?(10\.|127\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/i.test(ip) ||
    /^(::1$|f[cd][0-9a-f]{2}:|fe80:)/i.test(ip) ||
    ip.toLowerCase() === "2a06:98c0:3600::103"
  );
}

/**
 * The visitor's address and where it came from. Every limit counted per
 * address uses this, so they all agree.
 *
 * Cloudflare writes cf-connecting-ip itself and replaces anything a visitor
 * sends. Without it, the last public address in x-forwarded-for is the one the
 * nearest proxy saw; earlier ones can be made up. CLIENT_IP_SOURCE names one
 * header to trust instead, for a host that works differently.
 */
export function clientIp(headers: Headers): { ip: string; source: string } | null {
  const only = process.env.CLIENT_IP_SOURCE?.trim().toLowerCase();
  for (const source of only ? [only] : ["cf-connecting-ip", "x-forwarded-for", "x-real-ip"]) {
    const ip = (headers.get(source) ?? "")
      .split(",")
      .map((part) => part.trim())
      .filter((part) => isIP(part) && !isInternal(part))
      .at(-1);
    if (ip) return { ip, source };
  }
  return null;
}

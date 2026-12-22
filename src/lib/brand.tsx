/** Shared brand values and the card "J" mark used by generated icons and previews. */

import { CardIcon } from "@/lib/logo";

export const BRAND = {
  name: "Jogo",
  title: "Jogo — Game Night Tracker",
  description:
    "Track game nights, record winners, and discover friendly rivalries over time — for family, friends, work, or any group.",
  background: "#07071a",
  neon: "#39ff14",
  pink: "#ff2bd6",
  cyan: "#22d3ee",
  /** Initials on a player's color; same as --color-on-avatar. */
  onAvatar: "#041206",
};

/** The card J on the app background. `inset` shrinks it for maskable icons (safe zone). */
export function BrandMark({
  size,
  radius = 0,
  inset = 0,
}: {
  size: number;
  radius?: number;
  inset?: number;
}) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: BRAND.background,
        borderRadius: radius,
      }}
    >
      {/* The glow muddies the edge at favicon sizes. */}
      <CardIcon size={size - inset * 2} card={BRAND.neon} j={BRAND.background} glow={size >= 64} />
    </div>
  );
}

/** Shared brand values and the neon "J" mark used by generated icons and previews. */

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

/** Square neon J. `inset` shrinks the glyph for maskable icons (safe zone). */
export function BrandMark({
  size,
  radius = 0,
  inset = 0,
}: {
  size: number;
  radius?: number;
  inset?: number;
}) {
  const glyph = (size - inset * 2) * 0.66;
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
      <div
        style={{
          fontSize: glyph,
          fontWeight: 800,
          color: BRAND.neon,
          letterSpacing: -glyph / 30,
          lineHeight: 1,
          textShadow: `0 0 ${glyph / 5}px rgba(57,255,20,0.95), 0 0 ${glyph / 2.5}px rgba(57,255,20,0.55)`,
        }}
      >
        J
      </div>
    </div>
  );
}

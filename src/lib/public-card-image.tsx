import { ImageResponse } from "next/og";
import { BRAND, BrandMark } from "@/lib/brand";
import { formatGameRating } from "@/lib/game-rating-math";
import type { PublicCardData } from "@/lib/public-card";
import { initials } from "@/lib/utils";

export const CARD_IMAGE_SIZE = { width: 1200, height: 630 };

function Stat({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <div style={{ fontSize: 22, color: "#9a9ac0", textTransform: "uppercase", letterSpacing: 2 }}>
        {label}
      </div>
      <div style={{ fontSize: 64, fontWeight: 800, color: color ?? "#f4f4ff" }}>{value}</div>
    </div>
  );
}

/** The shareable player card as a 1200×630 PNG (link previews and downloads). */
export function renderPublicCardImage(card: PublicCardData, headers?: HeadersInit) {
  const stats: { label: string; value: string; color?: string }[] = [
    ...(card.skill
      ? [{ label: card.skill.provisional ? "Skill*" : "Skill", value: String(card.skill.value), color: BRAND.neon }]
      : []),
    { label: "Wins", value: String(card.wins) },
    ...(card.winPct != null ? [{ label: "Win rate", value: `${Math.round(card.winPct * 100)}%` }] : []),
    { label: "Games", value: String(card.played) },
  ];
  const facts: string[] = [];
  if (card.bestGame) facts.push(`Best at ${card.bestGame.name} (${card.bestGame.wins}/${card.bestGame.played})`);
  if (card.favourites[0]) {
    facts.push(`Favourite: ${card.favourites[0].name} ${formatGameRating(card.favourites[0].average)}/10`);
  }
  if (card.rival) facts.push(`Top rival: ${card.rival.wins}–${card.rival.losses}`);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 64,
          background: `radial-gradient(circle at 85% 10%, rgba(255,43,214,0.25), transparent 45%), radial-gradient(circle at 5% 95%, rgba(57,255,20,0.16), transparent 50%), ${BRAND.background}`,
          color: "#f4f4ff",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 32 }}>
          <div
            style={{
              width: 150,
              height: 150,
              borderRadius: 999,
              background: card.color,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 60,
              fontWeight: 800,
              color: "white",
              border: `4px solid ${BRAND.neon}`,
            }}
          >
            {initials(card.name)}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8, flex: 1 }}>
            <div style={{ fontSize: 76, fontWeight: 800, letterSpacing: -2, lineHeight: 1 }}>
              {card.name.length > 22 ? `${card.name.slice(0, 21)}…` : card.name}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 26, color: "#9a9ac0" }}>
              <span>@{card.username}</span>
              {card.form.length > 0 && <span style={{ marginLeft: 16 }}>Form</span>}
              {card.form.map((won, i) => (
                <div
                  key={i}
                  style={{
                    width: 18,
                    height: 18,
                    borderRadius: 999,
                    background: won ? BRAND.neon : "rgba(154,154,192,0.35)",
                  }}
                />
              ))}
            </div>
          </div>
        </div>
        <div style={{ display: "flex", gap: 64 }}>
          {stats.map((s) => (
            <Stat key={s.label} {...s} />
          ))}
        </div>
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 24 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 8, fontSize: 28, color: "#d6d6f0" }}>
            {facts.slice(0, 3).map((f) => (
              <div key={f}>{f.length > 48 ? `${f.slice(0, 47)}…` : f}</div>
            ))}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{ width: 56, height: 56, display: "flex", borderRadius: 14, overflow: "hidden" }}>
              <BrandMark size={56} radius={14} />
            </div>
            <div style={{ fontSize: 40, fontWeight: 800, color: BRAND.neon }}>Jogo</div>
          </div>
        </div>
      </div>
    ),
    { ...CARD_IMAGE_SIZE, headers },
  );
}

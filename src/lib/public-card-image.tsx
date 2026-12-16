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

/** Skill history as a small line, oldest on the left. */
function SkillLine({ values }: { values: number[] }) {
  const w = 300;
  const h = 100;
  const min = Math.min(...values);
  const span = Math.max(...values) - min || 1;
  const d = values
    .map((v, i) => {
      const x = 4 + (i / (values.length - 1)) * (w - 8);
      const y = 4 + (1 - (v - min) / span) * (h - 8);
      return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6 }}>
      <div style={{ fontSize: 20, color: "#9a9ac0", textTransform: "uppercase", letterSpacing: 2 }}>
        Skill over time
      </div>
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
        <path d={d} fill="none" stroke={BRAND.neon} strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" />
      </svg>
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
  if (card.achievements.length > 0) {
    facts.push(
      `${card.achievements.length} achievement${card.achievements.length === 1 ? "" : "s"}, latest: ${card.achievements[0]!.title}`,
    );
  }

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
              color: BRAND.onAvatar,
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
              {card.form.length > 0 && <span style={{ marginLeft: 16 }}>Last {card.form.length}</span>}
              {card.form.map((won, i) => (
                <div
                  key={i}
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 6,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 18,
                    color: won ? BRAND.background : "#9a9ac0",
                    background: won ? BRAND.neon : "transparent",
                    border: won ? "none" : "2px solid rgba(154,154,192,0.4)",
                  }}
                >
                  {won ? "W" : "L"}
                </div>
              ))}
            </div>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 40 }}>
          <div style={{ display: "flex", gap: 56 }}>
            {stats.map((s) => (
              <Stat key={s.label} {...s} />
            ))}
          </div>
          {card.skillHistory.length >= 2 && <SkillLine values={card.skillHistory} />}
        </div>
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 24 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 8, fontSize: 28, color: "#d6d6f0" }}>
            {facts.slice(0, 4).map((f) => (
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

import { ImageResponse } from "next/og";
import { BRAND, BrandMark } from "@/lib/brand";

export const alt = "Jogo — track game nights, winners, and rivalries";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const chips = ["Winners & streaks", "Team & co-op games", "Skill & ratings", "Rivalries"];

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: `radial-gradient(circle at 85% 15%, rgba(255,43,214,0.28), transparent 45%), radial-gradient(circle at 10% 90%, rgba(57,255,20,0.18), transparent 50%), ${BRAND.background}`,
          color: "#f4f4ff",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
          <div
            style={{
              width: 120,
              height: 120,
              display: "flex",
              borderRadius: 28,
              overflow: "hidden",
              border: `3px solid ${BRAND.neon}`,
              boxShadow: "0 0 40px rgba(57,255,20,0.35)",
            }}
          >
            <BrandMark size={114} radius={25} />
          </div>
          <div
            style={{
              fontSize: 96,
              fontWeight: 800,
              letterSpacing: -3,
              color: BRAND.neon,
              textShadow: "0 0 30px rgba(57,255,20,0.7)",
            }}
          >
            Jogo
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ fontSize: 64, fontWeight: 800, lineHeight: 1.05, letterSpacing: -1.5 }}>
            Who really owns game night?
          </div>
          <div style={{ fontSize: 30, color: "#b9b9d9" }}>
            Log every game, crown champions, and settle rivalries — for family,
            friends, or any group.
          </div>
        </div>
        <div style={{ display: "flex", gap: 16 }}>
          {chips.map((chip) => (
            <div
              key={chip}
              style={{
                display: "flex",
                padding: "10px 22px",
                borderRadius: 999,
                border: `2px solid ${BRAND.cyan}`,
                color: BRAND.cyan,
                fontSize: 24,
                fontWeight: 700,
              }}
            >
              {chip}
            </div>
          ))}
        </div>
      </div>
    ),
    size,
  );
}

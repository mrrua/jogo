import { ImageResponse } from "next/og";
import { BRAND } from "@/lib/brand";
import { Wordmark } from "@/lib/logo";
import { count, initials } from "@/lib/utils";

const MUTED = "#9a9ac0";
const INK = "#f4f4ff";
/** Portrait, so it fills a phone in a group chat. */
const SIZE = { width: 1080, height: 1350 };

const cut = (text: string, max: number) =>
  text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;

export type RecapPicture = {
  eyebrow: string;
  title: string;
  stats: { label: string; value: string }[];
  /** The headline: who won the most, with their faces. */
  hero?: {
    label: string;
    names: string;
    detail: string;
    faces: { name: string; color: string }[];
  } | null;
  rows: { label: string; value: string }[];
};

/** Lines of rows that fit under the headline; a long value takes two. */
const MAX_LINES = 7;
const ONE_LINE = 30;

function rowsThatFit(rows: RecapPicture["rows"]) {
  const lines = (list: RecapPicture["rows"]) =>
    list.reduce((sum, row) => sum + (row.value.length > ONE_LINE ? 1.5 : 1), 0);
  if (lines(rows) <= MAX_LINES) return rows;
  // Leaves room for the "and 3 more" line.
  let fit = rows.length;
  while (lines(rows.slice(0, fit)) > MAX_LINES - 1) fit -= 1;
  return rows.slice(0, fit);
}

/** A shareable PNG of a game night or a year. Only ever sent to group members. */
export function renderRecapPicture(picture: RecapPicture, filename: string) {
  const { hero } = picture;
  const rows = rowsThatFit(picture.rows);
  const hidden = picture.rows.length - rows.length;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          padding: 72,
          gap: 44,
          background: `radial-gradient(circle at 90% 5%, rgba(255,43,214,0.28), transparent 45%), radial-gradient(circle at 5% 95%, rgba(57,255,20,0.16), transparent 50%), ${BRAND.background}`,
          color: INK,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "flex", fontSize: 32, color: BRAND.cyan }}>
            {cut(picture.eyebrow, 52)}
          </div>
          <div style={{ display: "flex", fontSize: 76, letterSpacing: -2, lineHeight: 1.1, color: BRAND.neon }}>
            {cut(picture.title, 44)}
          </div>
        </div>

        <div style={{ display: "flex", gap: 72 }}>
          {picture.stats.map((s) => (
            <div key={s.label} style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", fontSize: 88, lineHeight: 1.1 }}>{s.value}</div>
              <div style={{ display: "flex", fontSize: 30, color: MUTED }}>{s.label}</div>
            </div>
          ))}
        </div>

        {hero && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 32,
              padding: 36,
              borderRadius: 36,
              border: "3px solid rgba(255,43,214,0.55)",
              background: "rgba(255,255,255,0.05)",
            }}
          >
            {hero.faces.length > 0 && (
              <div style={{ display: "flex", gap: 12 }}>
                {hero.faces.slice(0, 3).map((f, i) => (
                  <div
                    key={i}
                    style={{
                      width: 112,
                      height: 112,
                      borderRadius: 999,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 44,
                      background: f.color,
                      color: BRAND.onAvatar,
                    }}
                  >
                    {initials(f.name)}
                  </div>
                ))}
              </div>
            )}
            <div style={{ display: "flex", flexDirection: "column", flex: 1, gap: 4 }}>
              <div style={{ display: "flex", fontSize: 28, color: MUTED }}>{hero.label}</div>
              <div style={{ display: "flex", fontSize: 50, lineHeight: 1.15 }}>{cut(hero.names, 44)}</div>
              <div style={{ display: "flex", fontSize: 34, color: "#ff7ae5" }}>{hero.detail}</div>
            </div>
          </div>
        )}

        <div style={{ display: "flex", flexDirection: "column" }}>
          {rows.map((row, i) => (
            <div
              key={i}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 32,
                minHeight: 76,
                fontSize: 34,
                borderTop: i > 0 ? "2px solid rgba(154,154,192,0.25)" : "none",
              }}
            >
              <div style={{ display: "flex", flexShrink: 0, color: MUTED }}>{cut(row.label, 26)}</div>
              <div
                style={{
                  display: "flex",
                  flex: 1,
                  justifyContent: "flex-end",
                  textAlign: "right",
                  lineHeight: 1.15,
                }}
              >
                {cut(row.value, 56)}
              </div>
            </div>
          ))}
          {hidden > 0 && (
            <div style={{ display: "flex", paddingTop: 16, fontSize: 30, color: MUTED }}>
              {`and ${count(hidden, "more game")}`}
            </div>
          )}
        </div>

        <div style={{ display: "flex", flex: 1, alignItems: "flex-end", justifyContent: "flex-end" }}>
          <Wordmark height={72} card={BRAND.neon} j={BRAND.background} letters={BRAND.neon} />
        </div>
      </div>
    ),
    {
      ...SIZE,
      headers: {
        "Content-Disposition": `inline; filename="${filename}"`,
        "Cache-Control": "private, no-store",
      },
    },
  );
}

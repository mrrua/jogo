import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#07071a",
          borderRadius: 36,
        }}
      >
        <div
          style={{
            fontSize: 120,
            fontWeight: 800,
            color: "#39ff14",
            letterSpacing: -4,
            lineHeight: 1,
            textShadow: "0 0 24px rgba(57,255,20,0.95), 0 0 48px rgba(57,255,20,0.55)",
          }}
        >
          J
        </div>
      </div>
    ),
    { ...size },
  );
}

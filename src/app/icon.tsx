import { ImageResponse } from "next/og";

export const size = { width: 32, height: 32 };
export const contentType = "image/png";

export default function Icon() {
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
          borderRadius: 8,
        }}
      >
        <div
          style={{
            fontSize: 22,
            fontWeight: 800,
            color: "#39ff14",
            letterSpacing: -1,
            lineHeight: 1,
            textShadow: "0 0 8px rgba(57,255,20,0.9), 0 0 16px rgba(57,255,20,0.55)",
          }}
        >
          J
        </div>
      </div>
    ),
    { ...size },
  );
}

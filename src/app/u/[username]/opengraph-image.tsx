import { ImageResponse } from "next/og";
import { BRAND } from "@/lib/brand";
import { getPublicCard } from "@/lib/public-card";
import { CARD_IMAGE_SIZE, renderPublicCardImage } from "@/lib/public-card-image";

export const alt = "Jogo player card";
export const size = CARD_IMAGE_SIZE;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ username: string }> }) {
  const card = await getPublicCard((await params).username);
  if (card) return renderPublicCardImage(card);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: BRAND.background,
          color: BRAND.neon,
          fontSize: 96,
          fontWeight: 800,
        }}
      >
        Jogo
      </div>
    ),
    CARD_IMAGE_SIZE,
  );
}

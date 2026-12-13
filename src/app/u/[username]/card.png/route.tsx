import { getPublicCard } from "@/lib/public-card";
import { renderPublicCardImage } from "@/lib/public-card-image";

/** Download the card as a PNG (only while the card is public). */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ username: string }> },
) {
  const card = await getPublicCard((await params).username);
  if (!card) return new Response("Not found", { status: 404 });
  return renderPublicCardImage(card, {
    "Content-Disposition": `attachment; filename="jogo-${card.username}.png"`,
    "Cache-Control": "no-store",
  });
}

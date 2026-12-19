import QRCode from "qrcode";
import { prisma } from "@/lib/db";
import { normalizeUsername } from "@/lib/public-profile";

/** QR code of a public card's link, for sharing in person. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ username: string }> },
) {
  const username = normalizeUsername(decodeURIComponent((await params).username));
  const member = await prisma.member.findUnique({
    where: { publicUsername: username },
    select: { publicProfile: true, publicHiddenAt: true },
  });
  if (!member?.publicProfile || member.publicHiddenAt) {
    return new Response("Not found", { status: 404 });
  }

  const origin = (
    process.env.NEXT_PUBLIC_APP_URL ??
    process.env.BETTER_AUTH_URL ??
    new URL(request.url).origin
  ).replace(/\/$/, "");
  const svg = await QRCode.toString(`${origin}/u/${username}`, {
    type: "svg",
    margin: 2,
    errorCorrectionLevel: "M",
    color: { dark: "#07071a", light: "#ffffff" },
  });
  return new Response(svg, {
    headers: { "Content-Type": "image/svg+xml", "Cache-Control": "no-store" },
  });
}

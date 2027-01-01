import { prisma } from "@/lib/db";
import { normalizeUsername } from "@/lib/public-profile";
import { qrResponse } from "@/lib/qr";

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

  return qrResponse(request, `/u/${username}`);
}

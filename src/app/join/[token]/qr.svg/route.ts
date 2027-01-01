import { findInviteByToken } from "@/lib/join";
import { qrResponse } from "@/lib/qr";

/** QR code of a join link that still works, for friends at the table. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  if (!(await findInviteByToken(token))) {
    return new Response("Not found", { status: 404 });
  }
  return qrResponse(request, `/join/${token}`);
}

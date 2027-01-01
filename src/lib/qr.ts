import QRCode from "qrcode";

/** A QR code picture for a page on this site. */
export async function qrResponse(request: Request, path: string) {
  const origin = (
    process.env.NEXT_PUBLIC_APP_URL ??
    process.env.BETTER_AUTH_URL ??
    new URL(request.url).origin
  ).replace(/\/$/, "");
  const svg = await QRCode.toString(`${origin}${path}`, {
    type: "svg",
    margin: 2,
    errorCorrectionLevel: "M",
    color: { dark: "#07071a", light: "#ffffff" },
  });
  return new Response(svg, {
    headers: { "Content-Type": "image/svg+xml", "Cache-Control": "no-store" },
  });
}

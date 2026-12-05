import { ImageResponse } from "next/og";
import { BrandMark } from "@/lib/brand";

/** Home-screen icons referenced by the web app manifest. */
const ICONS: Record<string, { size: number; maskable: boolean }> = {
  "192.png": { size: 192, maskable: false },
  "512.png": { size: 512, maskable: false },
  "maskable-512.png": { size: 512, maskable: true },
};

export function generateStaticParams() {
  return Object.keys(ICONS).map((file) => ({ file }));
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ file: string }> },
) {
  const { file } = await params;
  const icon = ICONS[file];
  if (!icon) return new Response("Not found", { status: 404 });
  const { size, maskable } = icon;
  return new ImageResponse(
    (
      <BrandMark
        size={size}
        // Maskable icons are cropped by the OS; keep the glyph in the inner 80%.
        inset={maskable ? size * 0.1 : 0}
        radius={maskable ? 0 : size * 0.2}
      />
    ),
    {
      width: size,
      height: size,
      headers: { "Cache-Control": "public, max-age=86400, immutable" },
    },
  );
}

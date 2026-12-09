import fs from "node:fs/promises";
import { NextResponse } from "next/server";
import { resolveDataKey } from "@/lib/data-dir";

const TYPES: Record<string, string> = {
  webp: "image/webp",
  jpg: "image/jpeg",
  png: "image/png",
};

/** Box art cached from BoardGameGeek (see cacheBoxArt in src/lib/bgg.ts). */
export async function GET(
  _request: Request,
  context: { params: Promise<{ file: string }> },
) {
  const { file } = await context.params;
  const match = file.match(/^(\d+)(-thumb)?\.(webp|jpg|png)$/);
  if (!match) return new NextResponse("Not found", { status: 404 });
  try {
    const data = await fs.readFile(resolveDataKey(`game-art/${file}`));
    return new NextResponse(data, {
      headers: {
        "Content-Type": TYPES[match[3]!]!,
        // Art can be replaced on re-sync; a day is plenty fresh.
        "Cache-Control": "public, max-age=86400",
      },
    });
  } catch {
    return new NextResponse("Not found", { status: 404 });
  }
}

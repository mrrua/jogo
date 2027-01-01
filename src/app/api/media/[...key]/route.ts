import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { resolveDataKey } from "@/lib/data-dir";
import { photoKey } from "@/lib/media-key";
import { requireGroupAccess } from "@/lib/session";

const TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
};

export async function GET(
  _request: Request,
  context: { params: Promise<{ key: string[] }> },
) {
  const { key } = await context.params;
  const photo = photoKey(key);
  if (!photo) return new NextResponse("Not found", { status: 404 });

  try {
    const { group } = await requireGroupAccess();
    if (group.id !== photo.groupId) {
      return new NextResponse("Forbidden", { status: 403 });
    }

    const absolute = resolveDataKey(photo.key);
    const data = await fs.readFile(absolute);
    const ext = path.extname(absolute).toLowerCase();
    return new NextResponse(data, {
      headers: {
        "Content-Type": TYPES[ext] ?? "application/octet-stream",
        "Cache-Control": "private, max-age=3600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new NextResponse("Not found", { status: 404 });
  }
}

import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { resolveDataKey } from "@/lib/data-dir";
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
  const relative = key.map(decodeURIComponent).join("/");

  // highlights/{groupId}/...
  const groupId = key[1];
  if (key[0] !== "highlights" || !groupId) {
    return new NextResponse("Not found", { status: 404 });
  }

  try {
    const { group } = await requireGroupAccess();
    if (group.id !== groupId) {
      return new NextResponse("Forbidden", { status: 403 });
    }

    const absolute = resolveDataKey(relative);
    const data = await fs.readFile(absolute);
    const ext = path.extname(absolute).toLowerCase();
    return new NextResponse(data, {
      headers: {
        "Content-Type": TYPES[ext] ?? "application/octet-stream",
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch {
    return new NextResponse("Not found", { status: 404 });
  }
}

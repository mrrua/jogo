import fs from "node:fs/promises";
import path from "node:path";

export function getDataDir() {
  const raw = process.env.DATA_DIR?.trim();
  if (!raw) {
    return path.resolve(/*turbopackIgnore: true*/ process.cwd(), "data");
  }
  return path.isAbsolute(raw)
    ? raw
    : path.resolve(/*turbopackIgnore: true*/ process.cwd(), raw);
}

export async function ensureDataSubdir(...parts: string[]) {
  const dir = path.join(/*turbopackIgnore: true*/ getDataDir(), ...parts);
  await fs.mkdir(dir, { recursive: true });
  return dir;
}

/** Resolve a stored relative key under DATA_DIR; rejects path escape. */
export function resolveDataKey(key: string) {
  const root = getDataDir();
  const resolved = path.resolve(/*turbopackIgnore: true*/ root, key);
  if (!resolved.startsWith(root + path.sep) && resolved !== root) {
    throw new Error("Invalid data path.");
  }
  return resolved;
}

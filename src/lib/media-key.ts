/**
 * The stored key for a photo address, or null unless it is exactly
 * highlights/<group>/<file>. Next.js has already decoded the parts, so a part
 * can hold "/" or ".."; only plain names get through.
 */
export function photoKey(parts: string[]): { key: string; groupId: string } | null {
  const [folder, groupId, file] = parts;
  if (parts.length !== 3 || folder !== "highlights") return null;
  if (!/^[\w-]+$/.test(groupId!) || !/^[\w-]+\.[a-z]+$/i.test(file!)) return null;
  return { key: parts.join("/"), groupId: groupId! };
}

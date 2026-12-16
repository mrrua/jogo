/** Browser-side checks and resizing for game photos, before they're uploaded. */

export const PHOTO_ACCEPT = "image/jpeg,image/png,image/webp,image/gif";

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const MAX_EDGE = 2000;

async function decode(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Returns a file that fits the upload limit, or throws an Error whose message
 * can be shown as is. Phone photos are scaled to 2000px on the long edge.
 */
export async function preparePhoto(file: File): Promise<File> {
  if (!PHOTO_ACCEPT.split(",").includes(file.type)) {
    throw new Error("That file isn’t a photo Jogo can use. Pick a JPG, PNG, WebP, or GIF.");
  }
  // Redrawing a GIF would drop its animation, so it goes up unchanged.
  if (file.type === "image/gif") {
    if (file.size > MAX_UPLOAD_BYTES) {
      throw new Error("That GIF is over 5 MB. Pick a smaller one.");
    }
    return file;
  }

  let img: HTMLImageElement;
  try {
    img = await decode(file);
  } catch {
    throw new Error("That photo couldn’t be opened. Try a different one.");
  }

  const scale = Math.min(1, MAX_EDGE / Math.max(img.naturalWidth, img.naturalHeight));
  if (scale === 1 && file.size <= 1024 * 1024) return file;

  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const ctx = canvas.getContext("2d");
  if (ctx) {
    // JPEG has no transparency; white beats the default black.
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.85),
    );
    if (blob && blob.size < file.size) {
      const name = `${file.name.replace(/\.[^.]+$/, "") || "photo"}.jpg`;
      return new File([blob], name, { type: "image/jpeg" });
    }
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error("That photo is over 5 MB. Pick a smaller one.");
  }
  return file;
}

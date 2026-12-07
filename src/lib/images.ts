/**
 * Browser-side photo handling for demo mode: shrink photos so they fit in the
 * visitor's local storage. A real backend would upload the original instead.
 */
export class PhotoError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PhotoError";
  }
}

const MAX_INPUT_BYTES = 20 * 1024 * 1024;
/** Keep each stored photo comfortably under the data layer's limit. */
const MAX_OUTPUT_CHARS = 360_000;
const ATTEMPTS: [edge: number, quality: number][] = [
  [1000, 0.75],
  [800, 0.65],
  [640, 0.55],
];

async function decode(file: File): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(file);
    } catch {
      throw new PhotoError(`“${file.name}” couldn't be read as a photo`);
    }
  }
  const url = URL.createObjectURL(file);
  try {
    return await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new PhotoError(`“${file.name}” couldn't be read as a photo`));
      img.src = url;
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

function render(src: ImageBitmap | HTMLImageElement, edge: number, quality: number): string {
  const w = "naturalWidth" in src ? src.naturalWidth : src.width;
  const h = "naturalHeight" in src ? src.naturalHeight : src.height;
  const scale = Math.min(1, edge / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new PhotoError("Photos aren't supported in this browser");
  ctx.fillStyle = "#f3f0e4"; // transparent PNGs land on the card colour, not black
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", quality);
}

/** Reads an image file and returns a resized JPEG data URL. Throws PhotoError with a friendly message. */
export async function readPhoto(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new PhotoError(`“${file.name}” isn't an image`);
  if (file.size > MAX_INPUT_BYTES)
    throw new PhotoError(`“${file.name}” is too large (the limit is 20 MB)`);
  const src = await decode(file);
  try {
    for (const [edge, quality] of ATTEMPTS) {
      const url = render(src, edge, quality);
      if (url.length <= MAX_OUTPUT_CHARS) return url;
    }
    throw new PhotoError(`“${file.name}” is too detailed to keep. Try a smaller photo`);
  } finally {
    if ("close" in src) src.close();
  }
}

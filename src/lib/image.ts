/**
 * Images are sent inline as data URLs in JSON bodies, and the API caps request
 * bodies at 1 MB, so shrink and re-encode them in the browser first.
 */
export const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const MAX_SOURCE_BYTES = 15 * 1024 * 1024;

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("That image couldn't be read. Try a JPEG or PNG."));
    };
    img.src = url;
  });
}

export async function compressImage(
  file: File,
  { maxEdge, maxChars, squareCrop = false }: { maxEdge: number; maxChars: number; squareCrop?: boolean },
): Promise<{ dataUrl: string; width: number; height: number }> {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
    throw new Error("Use a JPEG, PNG or WebP image.");
  }
  if (file.size > MAX_SOURCE_BYTES) {
    throw new Error("That image is over 15 MB. Pick a smaller one.");
  }
  const img = await loadImage(file);

  // Optional centre crop to a square (profile photos are shown in a circle).
  const side = Math.min(img.naturalWidth, img.naturalHeight);
  const sx = squareCrop ? (img.naturalWidth - side) / 2 : 0;
  const sy = squareCrop ? (img.naturalHeight - side) / 2 : 0;
  const sw = squareCrop ? side : img.naturalWidth;
  const sh = squareCrop ? side : img.naturalHeight;

  let scale = Math.min(1, maxEdge / Math.max(sw, sh));
  for (let attempt = 0; attempt < 6; attempt++) {
    const width = Math.max(1, Math.round(sw * scale));
    const height = Math.max(1, Math.round(sh * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Your browser couldn't process the image.");
    ctx.fillStyle = "#000"; // flatten transparency for JPEG
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, width, height);

    for (const quality of [0.86, 0.78, 0.7, 0.6]) {
      const dataUrl = canvas.toDataURL("image/jpeg", quality);
      if (dataUrl.length <= maxChars) return { dataUrl, width, height };
    }
    scale *= 0.8;
  }
  throw new Error("That image is too detailed to upload. Try a smaller or simpler one.");
}

/** Profile photo: 512 px square JPEG, at most ~110 KB. */
export const prepareAvatar = (file: File) =>
  compressImage(file, { maxEdge: 512, maxChars: 150_000, squareCrop: true }).then((r) => r.dataUrl);

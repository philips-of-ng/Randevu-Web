/**
 * The flyer is sent inline as a data URL in the JSON body, and the API caps request
 * bodies at 1 MB. Resize and re-encode so the whole event payload stays well under it.
 */
const MAX_EDGE = 1600;
const TARGET_CHARS = 650_000; // ~480 KB of JPEG once base64-encoded
export const ACCEPTED_FLYER_TYPES = ["image/jpeg", "image/png", "image/webp"];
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

export async function prepareFlyer(file: File): Promise<{ dataUrl: string; width: number; height: number }> {
  if (!ACCEPTED_FLYER_TYPES.includes(file.type)) {
    throw new Error("Use a JPEG, PNG or WebP image.");
  }
  if (file.size > MAX_SOURCE_BYTES) {
    throw new Error("That image is over 15 MB. Pick a smaller one.");
  }
  const img = await loadImage(file);
  let scale = Math.min(1, MAX_EDGE / Math.max(img.naturalWidth, img.naturalHeight));

  for (let attempt = 0; attempt < 6; attempt++) {
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Your browser couldn't process the image.");
    ctx.fillStyle = "#000"; // flatten transparency for JPEG
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    for (const quality of [0.86, 0.78, 0.7, 0.6]) {
      const dataUrl = canvas.toDataURL("image/jpeg", quality);
      if (dataUrl.length <= TARGET_CHARS) return { dataUrl, width, height };
    }
    scale *= 0.8;
  }
  throw new Error("That image is too detailed to upload. Try a smaller or simpler one.");
}

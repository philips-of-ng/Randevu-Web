import { ACCEPTED_IMAGE_TYPES, MAX_SOURCE_BYTES, compressImage } from "@/lib/image";

/**
 * Flyers are shown full-screen on phones and large on desktops, so keep 2400 px on the long
 * edge at high JPEG quality. The API accepts up to 8 MB; we stay near 5 MB.
 */
export const ACCEPTED_FLYER_TYPES = ACCEPTED_IMAGE_TYPES;
export { MAX_SOURCE_BYTES };

export const prepareFlyer = (file: File) =>
  compressImage(file, { maxEdge: 2400, maxChars: 7_000_000, qualities: [0.92, 0.88, 0.82, 0.75] });

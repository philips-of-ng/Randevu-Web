import { ACCEPTED_IMAGE_TYPES, MAX_SOURCE_BYTES, compressImage } from "@/lib/image";

/** The flyer goes inline in the event JSON (1 MB body cap), so keep it to ~480 KB of JPEG. */
export const ACCEPTED_FLYER_TYPES = ACCEPTED_IMAGE_TYPES;
export { MAX_SOURCE_BYTES };

export const prepareFlyer = (file: File) => compressImage(file, { maxEdge: 1600, maxChars: 650_000 });

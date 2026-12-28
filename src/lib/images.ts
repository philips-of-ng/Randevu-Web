/**
 * Sharp images at the right size. Cloudinary URLs get a resize, automatic format
 * (AVIF/WebP) and automatic quality, plus a srcset so high-density screens get
 * enough pixels. Other URLs are left alone.
 */

const CLOUDINARY_UPLOAD = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.*)$/;
// A path segment that is already a transformation, e.g. "c_fill,w_400".
const TRANSFORM_SEGMENT = /^([a-z]{1,3}_[^/]+)(,[a-z]{1,3}_[^/]+)*$/;

export function isCloudinary(url?: string | null): boolean {
  return Boolean(url && CLOUDINARY_UPLOAD.test(url));
}

/** The image at `width` CSS pixels wide (the browser picks the density from srcset). */
export function imageUrl(url: string | undefined | null, width: number, opts: { crop?: "fill" | "limit"; aspect?: number } = {}): string {
  if (!url) return "";
  const m = CLOUDINARY_UPLOAD.exec(url);
  if (!m) return url;
  const [, base, rest] = m;
  const parts = rest.split("/");
  // Drop an existing transformation so ours is the only one.
  if (parts.length > 1 && TRANSFORM_SEGMENT.test(parts[0])) parts.shift();
  const t = [
    `c_${opts.crop || "limit"}`,
    `w_${Math.round(width)}`,
    opts.aspect ? `ar_${opts.aspect.toFixed(3)}` : "",
    opts.crop === "fill" ? "g_auto" : "",
    "f_auto",
    "q_auto:good",
    "dpr_1",
  ]
    .filter(Boolean)
    .join(",");
  return `${base}${t}/${parts.join("/")}`;
}

/**
 * `src`, `srcSet` and `sizes` for an <img>. `width` is the largest size it's shown at,
 * in CSS pixels; `sizes` is the usual media-query hint.
 */
export function responsiveImage(
  url: string | undefined | null,
  width: number,
  sizes: string,
  opts: { crop?: "fill" | "limit"; aspect?: number } = {},
): { src: string; srcSet?: string; sizes?: string } {
  if (!url) return { src: "" };
  if (!isCloudinary(url)) return { src: url };
  const widths = [0.5, 1, 1.5, 2, 3].map((f) => Math.round(width * f)).filter((w) => w >= 160 && w <= 2400);
  return {
    src: imageUrl(url, width * 2, opts),
    srcSet: widths.map((w) => `${imageUrl(url, w, opts)} ${w}w`).join(", "),
    sizes,
  };
}

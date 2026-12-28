/** Social profile links shown on personal and host profiles. */

export const SOCIAL_KEYS = ["instagram", "tiktok", "facebook", "x", "youtube", "website"] as const;
export type SocialKey = (typeof SOCIAL_KEYS)[number];
export type Socials = Partial<Record<SocialKey, string | null>>;

export const SOCIAL_META: Record<SocialKey, { label: string; host: string; placeholder: string }> = {
  instagram: { label: "Instagram", host: "instagram.com", placeholder: "@yourname" },
  tiktok: { label: "TikTok", host: "tiktok.com", placeholder: "@yourname" },
  facebook: { label: "Facebook", host: "facebook.com", placeholder: "yourpage" },
  x: { label: "X (Twitter)", host: "x.com", placeholder: "@yourname" },
  youtube: { label: "YouTube", host: "youtube.com", placeholder: "@yourchannel" },
  website: { label: "Website", host: "", placeholder: "yourdomain.com" },
};

/** Hosts we accept for each network when someone pastes a full link. */
const ALLOWED_HOSTS: Record<Exclude<SocialKey, "website">, string[]> = {
  instagram: ["instagram.com", "instagr.am"],
  tiktok: ["tiktok.com"],
  facebook: ["facebook.com", "fb.com", "fb.me", "m.facebook.com"],
  x: ["x.com", "twitter.com", "mobile.twitter.com"],
  youtube: ["youtube.com", "youtu.be", "m.youtube.com"],
};

const HANDLE_RE = /^[A-Za-z0-9._-]{1,60}$/;

const hostOf = (url: URL) => url.hostname.replace(/^www\./i, "").toLowerCase();

/**
 * Turns a handle ("@name", "name") or a pasted link into a full https URL.
 * Returns null when the value is empty, and throws a readable error when it's not usable.
 */
export function normalizeSocial(key: SocialKey, raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;

  const looksLikeUrl = /^https?:\/\//i.test(value) || /^[\w-]+(\.[\w-]+)+(\/|$)/.test(value);

  if (key === "website") {
    let url: URL;
    try {
      url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    } catch {
      throw new Error("Enter a website address like yourdomain.com.");
    }
    if (!url.hostname.includes(".")) throw new Error("Enter a website address like yourdomain.com.");
    url.protocol = "https:";
    return url.toString();
  }

  if (looksLikeUrl) {
    let url: URL;
    try {
      url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    } catch {
      throw new Error(`That doesn't look like a ${SOCIAL_META[key].label} link.`);
    }
    if (!ALLOWED_HOSTS[key].some((h) => hostOf(url) === h || hostOf(url).endsWith(`.${h}`))) {
      throw new Error(`That link isn't a ${SOCIAL_META[key].label} link.`);
    }
    url.protocol = "https:";
    return url.toString();
  }

  const handle = value.replace(/^@/, "");
  if (!HANDLE_RE.test(handle)) throw new Error(`Enter your ${SOCIAL_META[key].label} username or a link to your profile.`);
  switch (key) {
    case "instagram":
      return `https://instagram.com/${handle}`;
    case "tiktok":
      return `https://www.tiktok.com/@${handle}`;
    case "facebook":
      return `https://facebook.com/${handle}`;
    case "x":
      return `https://x.com/${handle}`;
    case "youtube":
      return `https://www.youtube.com/@${handle}`;
  }
}

/** A short label for a stored link: "@name" for networks, the domain for websites. */
export function socialDisplay(key: SocialKey, url: string): string {
  try {
    const u = new URL(url);
    if (key === "website") return hostOf(u) + (u.pathname !== "/" ? u.pathname.replace(/\/$/, "") : "");
    const parts = u.pathname.split("/").filter(Boolean);
    const last = parts[parts.length - 1] || "";
    if (!last) return SOCIAL_META[key].label;
    return last.startsWith("@") ? last : `@${last}`;
  } catch {
    return url;
  }
}

/** Only well-formed https links survive; anything else from the API is dropped. */
export function safeSocials(input: unknown): Array<{ key: SocialKey; url: string }> {
  if (!input || typeof input !== "object") return [];
  const obj = input as Record<string, unknown>;
  return SOCIAL_KEYS.flatMap((key) => {
    const v = obj[key];
    if (typeof v !== "string" || !v) return [];
    try {
      const u = new URL(v);
      return u.protocol === "https:" || u.protocol === "http:" ? [{ key, url: u.toString() }] : [];
    } catch {
      return [];
    }
  });
}

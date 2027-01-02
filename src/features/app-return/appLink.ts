/**
 * Checks the `to` link on /app-return. Only links back into the Randévu app are
 * allowed, so the page can never be used to send someone to another website:
 *
 * - randevuapp:  the installed app
 * - exp: / exps:  Expo Go while testing, only on a private network address,
 *   localhost or an *.exp.direct tunnel
 *
 * Anything else (http, https, javascript:, data:, other apps) is rejected.
 */

const PRIVATE_V4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;

function isPrivateHost(host: string): boolean {
  if (host === "localhost") return true;
  if (host.length > ".exp.direct".length && host.endsWith(".exp.direct")) return true;
  const m = PRIVATE_V4.exec(host);
  if (!m) return false;
  const [a, b, c, d] = m.slice(1).map(Number);
  if ([a, b, c, d].some((n) => n > 255)) return false;
  return a === 10 || a === 127 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
}

/** Returns the app link to open, or null if `to` is missing or not allowed. */
export function appReturnLink(search: string): string | null {
  const params = new URLSearchParams(search);
  const raw = params.get("to");
  if (!raw) return null;

  let link: URL;
  try {
    link = new URL(raw);
  } catch {
    return null;
  }

  const scheme = link.protocol.toLowerCase();
  const allowed = scheme === "randevuapp:" || ((scheme === "exp:" || scheme === "exps:") && isPrivateHost(link.hostname.toLowerCase()));
  if (!allowed || link.username || link.password) return null;

  // Pass everything Stripe and the API added (session_id, canceled, access…) through unchanged.
  params.forEach((value, key) => {
    if (key !== "to") link.searchParams.append(key, value);
  });
  return link.toString();
}

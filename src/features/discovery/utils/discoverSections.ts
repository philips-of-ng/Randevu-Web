import { getTierSaleStatus } from "./normalizeEvent";
import { getEventStart, type PublicEvent } from "./publicEvents";

/**
 * Helpers for the sections on the discover page. Everything here works from the
 * public catalog the API already returns: dates, city, category, tiers (with seats
 * left), when the event was created, and the host.
 */

/** Seats still on sale across tiers someone can buy right now. Null when no tier is on sale. */
export function seatsLeft(evt: PublicEvent): number | null {
  const onSale = (evt.tiers || []).filter((t: any) => getTierSaleStatus(t, evt).state === "on-sale");
  if (!onSale.length) return null;
  return onSale.reduce((sum: number, t: any) => sum + Math.max(0, Number(t.quantity) || 0), 0);
}

/** "Going fast": a handful of seats left, but not sold out. */
export const GOING_FAST_SEATS = 50;
export function isGoingFast(evt: PublicEvent) {
  const left = seatsLeft(evt);
  return left !== null && left > 0 && left <= GOING_FAST_SEATS;
}

const createdAt = (evt: any) => {
  const d = evt?.createdAt ? new Date(evt.createdAt) : null;
  return d && !Number.isNaN(d.getTime()) ? d : null;
};

/** Published in the last three weeks. */
export function isJustAnnounced(evt: PublicEvent, now = new Date()) {
  const d = createdAt(evt);
  return Boolean(d && now.getTime() - d.getTime() < 21 * 86_400_000);
}

export function byNewest(a: PublicEvent, b: PublicEvent) {
  return (createdAt(b)?.getTime() ?? 0) - (createdAt(a)?.getTime() ?? 0);
}

export function bySoonest(a: PublicEvent, b: PublicEvent) {
  return (getEventStart(a)?.getTime() ?? Infinity) - (getEventStart(b)?.getTime() ?? Infinity);
}

/** Cities with the most upcoming events, busiest first. */
export function topCities(events: PublicEvent[], limit = 8) {
  const counts = new Map<string, { city: string; count: number; cover: PublicEvent }>();
  events.forEach((e) => {
    const city = (e.location?.city || "").trim();
    if (!city || /^online$/i.test(city)) return;
    const key = city.toLowerCase();
    const hit = counts.get(key);
    if (hit) hit.count += 1;
    else counts.set(key, { city, count: 1, cover: e });
  });
  return [...counts.values()].sort((a, b) => b.count - a.count).slice(0, limit);
}

/** Categories with their events, biggest first. */
export function categoryGroups(events: PublicEvent[]) {
  const map = new Map<string, PublicEvent[]>();
  events.forEach((e) => {
    const c = (e.eventType || "").trim();
    if (!c) return;
    const list = map.get(c);
    if (list) list.push(e);
    else map.set(c, [e]);
  });
  return [...map.entries()].map(([name, items]) => ({ name, items })).sort((a, b) => b.items.length - a.items.length);
}

/** Hosts with upcoming events, busiest first. */
export function hostsWithEvents(events: PublicEvent[], limit = 12) {
  const map = new Map<string, { host: NonNullable<PublicEvent["host"]>; count: number; next: PublicEvent }>();
  events.forEach((e) => {
    if (!e.host?.id) return;
    const hit = map.get(e.host.id);
    if (hit) hit.count += 1;
    else map.set(e.host.id, { host: e.host, count: 1, next: e });
  });
  return [...map.values()].sort((a, b) => b.count - a.count).slice(0, limit);
}

/** An emoji that fits a category, for the "Pick your vibe" tiles. Decorative only. */
export function categoryEmoji(name: string) {
  const n = name.toLowerCase();
  if (/party|parties|rave|turn ?up/.test(n)) return "🎉";
  if (/club|night|dj/.test(n)) return "🪩";
  if (/concert|music|live|gig|show|afro|jazz/.test(n)) return "🎤";
  if (/festival|carnival|fest/.test(n)) return "🎪";
  if (/comedy|stand.?up/.test(n)) return "😂";
  if (/brunch|drink|cocktail|wine/.test(n)) return "🥂";
  if (/food|dinner|lunch|cook|tasting/.test(n)) return "🍽️";
  if (/art|exhibit|gallery|paint|design/.test(n)) return "🎨";
  if (/sport|fitness|run|yoga|game/.test(n)) return "⚡";
  if (/tech|conference|summit|workshop|class|talk|network|business/.test(n)) return "💡";
  if (/church|worship|faith|gospel/.test(n)) return "🙌";
  if (/pool|beach|boat|picnic|outdoor/.test(n)) return "🌴";
  if (/film|movie|cinema/.test(n)) return "🎬";
  return "✨";
}

/** Tile colours for categories and cities, in turn. All pass white-text contrast. */
export const TILE_TONES = [
  "from-[#E8202A] to-[#7a0c12]",
  "from-[#7c3aed] to-[#2e1065]",
  "from-[#0d9488] to-[#063b36]",
  "from-[#db2777] to-[#5c0f31]",
  "from-[#ea580c] to-[#6b2406]",
  "from-[#2563eb] to-[#0b255e]",
];

/** "Starts in 2h 15m", "Starts in 40 min", "On now", "Starting now". */
export function countdownLabel(evt: PublicEvent, now = new Date()) {
  const start = getEventStart(evt);
  if (!start) return null;
  const mins = Math.round((start.getTime() - now.getTime()) / 60_000);
  if (mins <= 0) return "On now";
  if (mins < 5) return "Starting now";
  if (mins < 60) return `Starts in ${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h >= 24) return null;
  return `Starts in ${h}h${m ? ` ${m}m` : ""}`;
}

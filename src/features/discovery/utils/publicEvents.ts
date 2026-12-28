import { apiClient } from "@/lib/api-client";
import { getTierSaleStatus, normalizeBackendEvent } from "./normalizeEvent";

export type PublicEvent = ReturnType<typeof normalizeBackendEvent>;

/** The API caps `limit` at 50 per page. */
const PAGE_SIZE = 50;

/**
 * Loads the published catalog from GET /events, following pagination up to
 * `maxPages` pages. The API sorts by startDate ascending and includes events
 * that have already ended, so callers usually filter with `isEventOver`.
 */
export async function fetchPublicEvents(
  options: { city?: string; search?: string; maxPages?: number; signal?: AbortSignal } = {},
): Promise<PublicEvent[]> {
  const { city, search, maxPages = 4, signal } = options;
  const events: PublicEvent[] = [];

  for (let page = 1; page <= maxPages; page++) {
    const res = await apiClient.get("/events", {
      params: {
        page,
        limit: PAGE_SIZE,
        ...(city?.trim() ? { city: city.trim() } : {}),
        ...(search?.trim() ? { search: search.trim() } : {}),
      },
      signal,
    });
    const body = res.data;
    const rows = Array.isArray(body?.data)
      ? body.data
      : Array.isArray(body?.data?.events)
        ? body.data.events
        : Array.isArray(body?.events)
          ? body.events
          : Array.isArray(body)
            ? body
            : [];
    events.push(...rows.map(normalizeBackendEvent));

    const totalPages = Number(body?.pagination?.totalPages ?? body?.data?.pagination?.totalPages) || 1;
    if (page >= totalPages || rows.length < PAGE_SIZE) break;
  }

  return events;
}

const parse = (v?: string | Date) => {
  if (!v) return null;
  const d = v instanceof Date ? v : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};

/** yyyy-mm-dd in the viewer's local time zone. */
export const toLocalDayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export const getEventStart = (evt: any) => parse(evt?.startDate || evt?.schedule?.startDate);
export const getEventEnd = (evt: any) => parse(evt?.endDate || evt?.schedule?.endDate) || getEventStart(evt);

/** True once the event has finished (or started, when it has no end time). */
export function isEventOver(evt: any, now = new Date()) {
  const end = getEventEnd(evt);
  return end ? end.getTime() < now.getTime() : false;
}

export function isEventHappeningNow(evt: any, now = new Date()) {
  const start = getEventStart(evt);
  const end = getEventEnd(evt);
  return Boolean(start && end && start <= now && now <= end);
}

/** Every buyable tier has no seats left. Events without tiers are not "sold out". */
export function isEventSoldOut(evt: any) {
  const tiers: Array<{ quantity?: number }> = evt?.tiers || [];
  return tiers.length > 0 && tiers.every((t) => typeof t.quantity === "number" && t.quantity <= 0);
}

/**
 * Whether the event takes place on a calendar day (yyyy-mm-dd, local time).
 * Multi-day and overnight events match every day they span.
 */
export function eventOccursOn(evt: any, dayKey: string) {
  const start = getEventStart(evt);
  if (!start) return false;
  const end = getEventEnd(evt) || start;
  return toLocalDayKey(start) <= dayKey && dayKey <= toLocalDayKey(end);
}

/** Free-text location match on city, venue, address, or "online" for virtual events. */
export function eventMatchesLocation(evt: any, query: string) {
  const q = query.trim().toLowerCase();
  if (!q || q === "all" || q === "all locations") return true;
  const isVirtual = Boolean(evt?.isVirtual ?? evt?.location?.isVirtual) || /^online$/i.test(evt?.city || evt?.location?.city || "");
  const haystack = [
    evt?.city,
    evt?.location?.city,
    evt?.venue,
    evt?.address,
    evt?.location?.streetAddress,
    isVirtual ? "online virtual" : "",
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return haystack.includes(q);
}

/** "Sat, Dec 27 · 9:00 PM" in the viewer's locale. */
export function formatEventWhen(evt: any) {
  const start = getEventStart(evt);
  if (!start) return "Date to be announced";
  const day = start.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
  const time = start.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  return `${day} · ${time}`;
}

export function formatEventPlace(evt: any) {
  const city = evt?.location?.city || evt?.city || "";
  if (/^online$/i.test(city) || evt?.location?.isVirtual) return "Online";
  return city || evt?.venue || evt?.location?.streetAddress || "Location TBA";
}

/* ---------- Prices ---------- */

/** Tiers someone can still buy (on sale now or opening later); all tiers if none are left. */
function priceTiers(evt: any): Array<{ price?: number }> {
  const tiers = evt?.tiers || [];
  const open = tiers.filter((t: any) => {
    const state = getTierSaleStatus(t, evt).state;
    return state === "on-sale" || state === "upcoming";
  });
  return open.length ? open : tiers;
}

export function getLowestPrice(evt: any): number | null {
  const prices: number[] = priceTiers(evt)
    .map((t) => Number(t.price))
    .filter((n) => Number.isFinite(n));
  return prices.length ? Math.min(...prices) : null;
}

export const formatMoney = (amount: number) =>
  amount === 0
    ? "Free"
    : `$${amount.toLocaleString(undefined, { minimumFractionDigits: amount % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;

/** "Free", "$25" or "From $15" when tiers differ. Ignores sold-out and ended tiers. */
export function formatPriceFrom(evt: any): string {
  const low = getLowestPrice(evt);
  if (low === null) return "Tickets soon";
  const high = Math.max(...priceTiers(evt).map((t) => Number(t.price) || 0));
  if (high === 0) return "Free";
  return low === high ? formatMoney(low) : `From ${formatMoney(low)}`;
}

/* ---------- Calendar helpers ---------- */

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

export function isEventToday(evt: any, now = new Date()) {
  return eventOccursOn(evt, toLocalDayKey(now));
}

/** Friday through Sunday of the current week (or the coming one, from Monday). */
export function getWeekendKeys(now = new Date()): string[] {
  const day = now.getDay(); // 0 Sun … 6 Sat
  const friday = startOfDay(now);
  if (day === 0) friday.setDate(friday.getDate() - 2);
  else if (day === 6) friday.setDate(friday.getDate() - 1);
  else friday.setDate(friday.getDate() + (5 - day));
  return [0, 1, 2].map((offset) => {
    const d = new Date(friday);
    d.setDate(friday.getDate() + offset);
    return toLocalDayKey(d);
  });
}

export function isEventThisWeekend(evt: any, now = new Date()) {
  return getWeekendKeys(now).some((key) => key >= toLocalDayKey(now) && eventOccursOn(evt, key));
}

export function getDateParts(evt: any) {
  const start = getEventStart(evt);
  if (!start) return null;
  return {
    weekday: start.toLocaleDateString(undefined, { weekday: "short" }),
    day: start.getDate(),
    month: start.toLocaleDateString(undefined, { month: "short" }),
    time: start.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }),
  };
}

/** "Tonight", "Tomorrow", "Sat 27 Dec". */
export function relativeDayLabel(evt: any, now = new Date()) {
  const start = getEventStart(evt);
  if (!start) return "Date TBA";
  if (isEventHappeningNow(evt, now)) return "Happening now";
  const diff = Math.round((startOfDay(start).getTime() - startOfDay(now).getTime()) / 86_400_000);
  if (diff === 0) return start.getHours() >= 17 ? "Tonight" : "Today";
  if (diff === 1) return "Tomorrow";
  if (diff > 1 && diff < 7) return start.toLocaleDateString(undefined, { weekday: "long" });
  return start.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
}

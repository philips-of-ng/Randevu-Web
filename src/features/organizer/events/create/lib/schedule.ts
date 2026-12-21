import type { CreateEventFormData, TicketTierDraft } from "../types";

/** Combine a local yyyy-mm-dd and HH:mm into a Date in the organizer's time zone. */
export function toLocalDate(date: string, time: string): Date | null {
  if (!date || !time) return null;
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  if (!y || !m || !d || Number.isNaN(hh) || Number.isNaN(mm)) return null;
  const result = new Date(y, m - 1, d, hh, mm, 0, 0);
  return Number.isNaN(result.getTime()) ? null : result;
}

const pad = (n: number) => String(n).padStart(2, "0");
export function toDateInput(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export function toTimeInput(d: Date): string {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function getTimeZoneLabel(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const offset = new Intl.DateTimeFormat(undefined, { timeZoneName: "short" })
      .formatToParts(new Date())
      .find((p) => p.type === "timeZoneName")?.value;
    return [tz?.replace(/_/g, " "), offset].filter(Boolean).join(" · ");
  } catch {
    return "your local time";
  }
}

export function formatDateTime(d: Date | null, opts?: { withYear?: boolean }): string {
  if (!d) return "Not set";
  return d.toLocaleString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    ...(opts?.withYear || d.getFullYear() !== new Date().getFullYear() ? { year: "numeric" } : {}),
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatDuration(ms: number): string {
  if (ms <= 0) return "";
  const mins = Math.round(ms / 60000);
  const days = Math.floor(mins / 1440);
  const hours = Math.floor((mins % 1440) / 60);
  const rest = mins % 60;
  const parts: string[] = [];
  if (days) parts.push(`${days}d`);
  if (hours) parts.push(`${hours}h`);
  if (rest && !days) parts.push(`${rest}m`);
  return parts.join(" ");
}

export function getEventWindow(f: CreateEventFormData) {
  return { start: toLocalDate(f.startDate, f.startTime), end: toLocalDate(f.endDate, f.endTime) };
}

/**
 * The event-wide sales window. `now` stands in for "when I publish".
 */
export function getSalesWindow(f: CreateEventFormData, now: Date = new Date()) {
  const { start, end } = getEventWindow(f);
  const salesStart = f.salesStartMode === "on-publish" ? now : toLocalDate(f.salesStartDate, f.salesStartTime);
  const salesEnd =
    f.salesEndMode === "event-start"
      ? start
      : f.salesEndMode === "event-end"
      ? end
      : toLocalDate(f.salesEndDate, f.salesEndTime);
  return { salesStart, salesEnd };
}

export function getTierWindow(tier: TicketTierDraft, f: CreateEventFormData, now: Date = new Date()) {
  const event = getSalesWindow(f, now);
  if (!tier.customWindow) return event;
  return {
    salesStart: toLocalDate(tier.salesStartDate, tier.salesStartTime) ?? event.salesStart,
    salesEnd: toLocalDate(tier.salesEndDate, tier.salesEndTime) ?? event.salesEnd,
  };
}

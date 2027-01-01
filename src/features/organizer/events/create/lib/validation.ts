import type { CreateEventFormData, FieldErrors, StepId, TicketTierDraft } from "../types";
import { formatDateTime, getEventWindow, getSalesWindow, toLocalDate } from "./schedule";

export const TITLE_MAX = 100;
export const DESCRIPTION_MAX = 5000;
export const TIER_NAME_MAX = 60;
export const TIER_DESCRIPTION_MAX = 250;
export const MAX_PER_ORDER_LIMIT = 20; // backend cap
export const MAX_CAPACITY = 100000;

const isWholeNumber = (v: string) => /^\d+$/.test(v.trim());
const PRICE_RE = /^\d+(\.\d{1,2})?$/;

export function tierPrice(t: TicketTierDraft): number {
  if (t.isFree) return 0;
  const n = parseFloat(t.price);
  return Number.isFinite(n) ? n : 0;
}

export function hasPaidTiers(f: CreateEventFormData): boolean {
  return f.tiers.some((t) => tierPrice(t) > 0);
}

export function validateDetails(f: CreateEventFormData): FieldErrors {
  const e: FieldErrors = {};
  const title = f.title.trim();
  if (!title) e.title = "Give your event a name.";
  else if (title.length < 3) e.title = "Use at least 3 characters.";
  else if (title.length > TITLE_MAX) e.title = `Keep it under ${TITLE_MAX} characters.`;
  if (!f.eventType) e.eventType = "Pick a category so people can find your event.";
  if (f.description.length > DESCRIPTION_MAX) e.description = `Keep it under ${DESCRIPTION_MAX} characters.`;
  return e;
}

export function validateSchedule(f: CreateEventFormData, now = new Date()): FieldErrors {
  const e: FieldErrors = {};
  const { start, end } = getEventWindow(f);
  if (!start) e.start = "Set the date and time the event starts.";
  else if (start <= now) e.start = "The event must start in the future.";
  if (!end) e.end = "Set the date and time the event ends.";
  else if (start && end <= start) e.end = "The event must end after it starts.";

  if (!f.isVirtual) {
    if (!f.venueName.trim() && !f.streetAddress.trim()) e.venue = "Add a venue name or street address.";
    if (!f.city.trim()) e.city = "Add the city.";
  }
  return e;
}

export function validateTickets(f: CreateEventFormData, opts: { stripeReady: boolean }, now = new Date()): FieldErrors {
  const e: FieldErrors = {};
  const { start, end } = getEventWindow(f);
  const { salesStart, salesEnd } = getSalesWindow(f, now);

  if (!start || !end) {
    e.salesWindow = "Set the event date first (Date & venue step). Ticket sales are based on it.";
  } else {
    if (f.salesStartMode === "scheduled" && !salesStart) e.salesStart = "Pick when ticket sales open.";
    if (f.salesEndMode === "scheduled" && !salesEnd) e.salesEnd = "Pick when ticket sales close.";
    if (salesStart && salesEnd) {
      if (salesEnd <= now) e.salesEnd = "Sales would already be closed. Pick a later time.";
      else if (salesEnd <= salesStart) e.salesEnd = "Sales must close after they open.";
      else if (salesEnd > end) e.salesEnd = `Sales must close by the time the event ends (${formatDateTime(end)}).`;
    }
  }

  if (f.tiers.length === 0) e.tiers = "Add at least one ticket type.";
  const names = new Set<string>();
  for (const t of f.tiers) {
    const k = (field: string) => `tier.${t.id}.${field}`;
    const name = t.name.trim();
    if (name.length < 2) e[k("name")] = "Name this ticket (at least 2 characters).";
    else if (names.has(name.toLowerCase())) e[k("name")] = "Each ticket type needs a different name.";
    names.add(name.toLowerCase());

    if (!t.isFree) {
      if (!PRICE_RE.test(t.price.trim())) e[k("price")] = "Enter a price like 25 or 25.50.";
      else if (parseFloat(t.price) <= 0) e[k("price")] = "Enter a price above 0, or mark the ticket as free.";
    }
    if (!isWholeNumber(t.quantity) || Number(t.quantity) < 1) e[k("quantity")] = "How many are available? (1 or more)";
    else if (Number(t.quantity) > MAX_CAPACITY) e[k("quantity")] = `Up to ${MAX_CAPACITY.toLocaleString()}.`;
    if (!isWholeNumber(t.maxPerOrder) || Number(t.maxPerOrder) < 1 || Number(t.maxPerOrder) > MAX_PER_ORDER_LIMIT)
      e[k("maxPerOrder")] = `Between 1 and ${MAX_PER_ORDER_LIMIT}.`;
    else if (isWholeNumber(t.quantity) && Number(t.maxPerOrder) > Number(t.quantity))
      e[k("maxPerOrder")] = "Can't be more than the number available.";

    if (t.earlyBird && !t.isFree) {
      const regular = parseFloat(t.price);
      const eb = (t.earlyBirdPrice || "").trim();
      if (!PRICE_RE.test(eb)) e[k("earlyBird")] = "Enter an early bird price like 15 or 15.50.";
      else if (Number.isFinite(regular) && parseFloat(eb) >= regular) e[k("earlyBird")] = "The early bird price should be lower than the regular price.";
      else if (t.earlyBirdEnd === "date") {
        const when = toLocalDate(t.earlyBirdDate || "", t.earlyBirdTime || "");
        const tierStart = t.customWindow ? toLocalDate(t.salesStartDate, t.salesStartTime) : salesStart;
        const tierEnd = t.customWindow ? toLocalDate(t.salesEndDate, t.salesEndTime) : salesEnd;
        if (!when) e[k("earlyBird")] = "Pick when the early bird price ends.";
        else if (when <= now) e[k("earlyBird")] = "The early bird price would already be over.";
        else if (tierStart && when <= tierStart) e[k("earlyBird")] = "The early bird price must end after this ticket goes on sale.";
        else if (tierEnd && when > tierEnd) e[k("earlyBird")] = `The early bird price must end by the time sales close (${formatDateTime(tierEnd)}).`;
      } else {
        const count = (t.earlyBirdCount || "").trim();
        if (!isWholeNumber(count) || Number(count) < 1) e[k("earlyBird")] = "How many tickets get the early bird price?";
        else if (isWholeNumber(t.quantity) && Number(count) >= Number(t.quantity))
          e[k("earlyBird")] = "Keep some tickets at the regular price: use a number below the total.";
      }
    }

    if (t.customWindow && salesStart && salesEnd) {
      const ts = toLocalDate(t.salesStartDate, t.salesStartTime);
      const te = toLocalDate(t.salesEndDate, t.salesEndTime);
      if (!ts) e[k("window")] = "Pick when this ticket goes on sale.";
      else if (!te) e[k("window")] = "Pick when this ticket stops selling.";
      else if (te <= ts) e[k("window")] = "This ticket must stop selling after it goes on sale.";
      else if (te <= now) e[k("window")] = "This ticket's sales would already be over.";
      else if (ts < salesStart && f.salesStartMode === "scheduled")
        e[k("window")] = `Must open on or after event sales open (${formatDateTime(salesStart)}).`;
      else if (te > salesEnd) e[k("window")] = `Must close by the time event sales close (${formatDateTime(salesEnd)}).`;
    }
  }

  if (hasPaidTiers(f) && !opts.stripeReady) {
    e.stripe = "Connect your Stripe payout account before selling paid tickets, or make every ticket free.";
  }
  return e;
}

export function validateStep(step: StepId, f: CreateEventFormData, opts: { stripeReady: boolean }): FieldErrors {
  switch (step) {
    case "details":
      return validateDetails(f);
    case "schedule":
      return validateSchedule(f);
    case "tickets":
      return validateTickets(f, opts);
    case "team":
      return {};
    case "review":
      return { ...validateDetails(f), ...validateSchedule(f), ...validateTickets(f, opts) };
  }
}

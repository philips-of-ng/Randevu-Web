import type { CreateEventFormData } from "../create/types";
import { getEventWindow, getSalesWindow, toLocalDate } from "../create/lib/schedule";
import { tierPrice } from "../create/lib/validation";

/**
 * Builds the POST /events body. Dates are sent as full ISO timestamps (the organizer's
 * local time converted to UTC). startTime/endTime are deliberately not sent: the API
 * would re-apply them as UTC hours and shift the event.
 *
 * Call only after validation has passed.
 */
export const formatEventPayload = (f: CreateEventFormData, now: Date = new Date()) => {
  const { start, end } = getEventWindow(f);
  if (!start || !end) throw new Error("Set the event's start and end before publishing.");

  const { salesStart, salesEnd } = getSalesWindow(f, now);
  if (!salesStart || !salesEnd) throw new Error("Set when ticket sales open and close.");

  const ticketTiers = f.tiers.map((t) => {
    let tierStart = salesStart;
    let tierEnd = salesEnd;
    if (t.customWindow) {
      const ts = toLocalDate(t.salesStartDate, t.salesStartTime);
      const te = toLocalDate(t.salesEndDate, t.salesEndTime);
      // Stay inside the event-wide window (the API rejects tiers outside it).
      if (ts && ts > salesStart) tierStart = ts;
      if (te && te < salesEnd) tierEnd = te;
    }
    const description = t.description.trim();
    const earlyBird =
      t.earlyBird && !t.isFree
        ? t.earlyBirdEnd === "date"
          ? { label: "Early bird", price: parseFloat(t.earlyBirdPrice || "0"), endsAt: toLocalDate(t.earlyBirdDate || "", t.earlyBirdTime || "")?.toISOString() ?? null }
          : { label: "Early bird", price: parseFloat(t.earlyBirdPrice || "0"), endsAfterSold: parseInt(t.earlyBirdCount || "0", 10) }
        : null;
    return {
      name: t.name.trim(),
      ...(description ? { description } : {}),
      price: tierPrice(t),
      totalCapacity: parseInt(t.quantity, 10),
      maxPerOrder: parseInt(t.maxPerOrder, 10),
      benefits: t.benefits.map((b) => b.trim()).filter(Boolean),
      salesStart: tierStart.toISOString(),
      salesEnd: tierEnd.toISOString(),
      ...(earlyBird ? { pricePhases: [earlyBird] } : {}),
    };
  });

  const location = f.isVirtual
    ? { streetAddress: "Online event", city: "Online", stateCountry: f.stateCountry.trim() || undefined, isVirtual: true }
    : {
        streetAddress: f.streetAddress.trim() || f.venueName.trim(),
        city: f.city.trim(),
        stateCountry: f.stateCountry.trim() || undefined,
        isVirtual: false,
      };

  return {
    title: f.title.trim(),
    description: f.description.trim(),
    eventType: f.eventType,
    ...(!f.isVirtual && f.venueName.trim() ? { venue: f.venueName.trim() } : {}),
    location,
    schedule: {
      type: f.scheduleType,
      startDate: start.toISOString(),
      endDate: end.toISOString(),
    },
    flyerUrl: f.flyerUrl,
    ticketing: {
      type: ticketTiers.length > 1 ? "multiple" : "single",
      salesStart: salesStart.toISOString(),
      salesEnd: salesEnd.toISOString(),
    },
    ticketTiers,
    ...(f.notifyPastBuyers ? { notifyPastBuyers: true } : {}),
  };
};

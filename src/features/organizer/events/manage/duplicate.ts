import type { CreateEventFormData } from "../create/types";
import { emptyForm, newTier } from "../create/lib/draft";
import { toTimeInput } from "../create/lib/schedule";

/**
 * Turns an existing event (GET /events/:id) into a create-wizard draft.
 * Details, venue, times of day and ticket types carry over; dates are left
 * blank so the organizer has to pick new ones.
 */
export function eventToDraft(ev: any): CreateEventFormData {
  const base = emptyForm();
  const start = ev?.startDate ? new Date(ev.startDate) : null;
  const end = ev?.endDate ? new Date(ev.endDate) : null;
  const isVirtual = Boolean(ev?.isVirtual ?? ev?.location?.isVirtual);
  const rawTiers: any[] = Array.isArray(ev?.ticketTiers) ? ev.ticketTiers : [];

  const tiers = rawTiers.map((t) => {
    const price = parseFloat(String(t?.price ?? 0)) || 0;
    return newTier({
      name: String(t?.name || t?.title || "General Admission"),
      description: String(t?.description || ""),
      price: price > 0 ? String(price) : "",
      isFree: price <= 0,
      quantity: String(t?.totalCapacity ?? t?.quantity ?? 100),
      maxPerOrder: String(t?.maxPerOrder ?? 5),
      benefits: Array.isArray(t?.benefits) ? t.benefits.map(String) : [],
    });
  });

  return {
    ...base,
    title: ev?.title ? `${ev.title}` : "",
    description: String(ev?.description || ""),
    eventType: String(ev?.eventType || ""),
    flyerUrl: ev?.bannerUrl || ev?.flyerUrl || null,
    scheduleType: ev?.scheduleType === "recurring" ? "recurring" : "one-time",
    startTime: start && !Number.isNaN(start.getTime()) ? toTimeInput(start) : "",
    endTime: end && !Number.isNaN(end.getTime()) ? toTimeInput(end) : "",
    isVirtual,
    venueName: isVirtual ? "" : String(ev?.venue || ""),
    streetAddress: isVirtual ? "" : String(ev?.address || ""),
    city: isVirtual ? "" : String(ev?.city || ""),
    stateCountry: String(ev?.stateCountry || ""),
    tiers: tiers.length ? tiers : base.tiers,
  };
}

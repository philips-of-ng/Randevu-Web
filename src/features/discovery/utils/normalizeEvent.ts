export function normalizeBackendEvent(raw: any) {
  const evt = raw?.data || raw?.event || raw || {};

  const startDate =
    evt.startDate ||
    evt.schedule?.startDate ||
    evt.date ||
    undefined;

  const endDate =
    evt.endDate ||
    evt.schedule?.endDate ||
    startDate;

  const imageUrl =
    evt.bannerUrl ||
    evt.flyerUrl ||
    evt.image ||
    "https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=600&auto=format&fit=crop&q=80";

  const city = evt.city || evt.location?.city || "";
  const venue = evt.venue || evt.location?.streetAddress || evt.address || "";

  const rawTiers =
    evt.ticketTiers ||
    evt.tiers ||
    evt.ticketing?.ticketTiers ||
    evt.ticketing?.tiers ||
    [];

  const tiers = rawTiers.map((t: any, idx: number) => ({
    id: t.id || t._id || `tier-${idx}`,
    title: t.name || t.title || "General Admission",
    price: typeof t.price === "number" ? t.price : parseFloat(t.price) || 0,
    quantity:
      typeof t.availableCapacity === "number"
        ? t.availableCapacity
        : typeof t.quantity === "number"
        ? t.quantity
        : t.totalCapacity || 0,
    benefits: Array.isArray(t.benefits) ? t.benefits : [],
    description: typeof t.description === "string" ? t.description : "",
    maxPerOrder: typeof t.maxPerOrder === "number" ? t.maxPerOrder : undefined,
    salesStart: t.salesStart || undefined,
    salesEnd: t.salesEnd || undefined,
    // Early bird and later prices: `price` is what it costs now.
    regularPrice: typeof t.regularPrice === "number" ? t.regularPrice : undefined,
    priceLabel: typeof t.priceLabel === "string" ? t.priceLabel : null,
    priceEndsAt: typeof t.priceEndsAt === "string" ? t.priceEndsAt : null,
    priceRemaining: typeof t.priceRemaining === "number" ? t.priceRemaining : null,
    nextPrice: typeof t.nextPrice === "number" ? t.nextPrice : null,
    ticketsSold: typeof t.ticketsSold === "number" ? t.ticketsSold : undefined,
  }));

  return {
    ...evt,
    id: evt.id || evt._id,
    title: evt.title || "Untitled Experience",
    description: evt.description || "",
    eventType: evt.eventType || evt.category || "Experience",
    flyerUrl: imageUrl,
    bannerUrl: imageUrl,
    startDate,
    endDate,
    location: {
      city,
      streetAddress: venue,
      address: evt.address || venue,
      isVirtual: Boolean(evt.isVirtual ?? evt.location?.isVirtual),
    },
    schedule: {
      startDate,
      endDate,
      type: evt.scheduleType || evt.schedule?.type || "one-time",
    },
    tiers,
    ticketTiers: rawTiers,
    ticketSalesStart: evt.ticketSalesStart || undefined,
    ticketSalesEnd: evt.ticketSalesEnd || undefined,
    organizerName:
      evt.organizer?.businessName ||
      evt.organizer?.fullName ||
      evt.organizer?.name ||
      evt.organizer?.username ||
      "",
    host: evt.organizer?.id
      ? {
          id: String(evt.organizer.id),
          displayName: evt.organizer.businessName || evt.organizer.fullName || evt.organizer.username || "Host",
          username: evt.organizer.username || null,
          avatarUrl: evt.organizer.avatarUrl || null,
          badgeLevel: typeof evt.organizer.badgeLevel === "string" ? evt.organizer.badgeLevel : "NONE",
          bio: typeof evt.organizer.bio === "string" ? evt.organizer.bio : "",
          socials: evt.organizer.socials || null,
        }
      : null,
    latitude: typeof evt.latitude === "number" ? evt.latitude : null,
    longitude: typeof evt.longitude === "number" ? evt.longitude : null,
    distanceKm: typeof evt.distanceKm === "number" ? evt.distanceKm : null,
  };
}
export type SaleStatus = { state: "on-sale" | "upcoming" | "ended" | "sold-out"; opensAt?: Date };

/** Whether a tier can be bought right now, honouring both the tier and event sales windows. */
export function getTierSaleStatus(
  tier: { quantity?: number; salesStart?: string; salesEnd?: string },
  event?: { ticketSalesStart?: string; ticketSalesEnd?: string },
  now: Date = new Date(),
): SaleStatus {
  const parse = (v?: string) => {
    if (!v) return null;
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? null : d;
  };
  const starts = [parse(tier.salesStart), parse(event?.ticketSalesStart)].filter(Boolean) as Date[];
  const ends = [parse(tier.salesEnd), parse(event?.ticketSalesEnd)].filter(Boolean) as Date[];
  const opensAt = starts.length ? new Date(Math.max(...starts.map((d) => d.getTime()))) : undefined;
  const closesAt = ends.length ? new Date(Math.min(...ends.map((d) => d.getTime()))) : undefined;
  if (closesAt && now > closesAt) return { state: "ended" };
  if (opensAt && now < opensAt) return { state: "upcoming", opensAt };
  if (typeof tier.quantity === "number" && tier.quantity <= 0) return { state: "sold-out" };
  return { state: "on-sale" };
}

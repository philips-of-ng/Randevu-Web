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

  const city = evt.city || evt.location?.city || "Ibadan";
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
    organizerName:
      evt.organizer?.fullName ||
      evt.organizer?.name ||
      "Verified Creator",
  };
}
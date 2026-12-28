/** Map and navigation links. Apple Maps opens the Maps app on iPhone, iPad and Mac; Google Maps works everywhere. */

export type MapsProvider = "apple" | "google";

export interface MapPlace {
  /** Venue name, address and city, joined. Used when there are no coordinates. */
  query: string;
  lat?: number | null;
  lng?: number | null;
}

const hasCoords = (p: MapPlace) =>
  typeof p.lat === "number" && typeof p.lng === "number" && Number.isFinite(p.lat) && Number.isFinite(p.lng);

/** True on iPhone, iPad (including iPadOS, which reports itself as a Mac) and Mac. */
export function isAppleDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  if (/iPhone|iPad|iPod/i.test(ua)) return true;
  // iPadOS 13+ desktop-mode Safari: "Macintosh" with touch support.
  if (/Macintosh/i.test(ua)) return true;
  return false;
}

export function isIOS(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  return /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && (navigator.maxTouchPoints || 0) > 1);
}

/** The map app to offer first: Apple Maps on Apple devices, Google Maps elsewhere. */
export const preferredMapsProvider = (): MapsProvider => (isAppleDevice() ? "apple" : "google");

export function mapsUrl(place: MapPlace, provider: MapsProvider): string {
  if (provider === "apple") {
    const params = new URLSearchParams();
    if (hasCoords(place)) {
      params.set("ll", `${place.lat},${place.lng}`);
      params.set("q", place.query || "Event");
    } else {
      params.set("q", place.query);
    }
    return `https://maps.apple.com/?${params.toString()}`;
  }
  const q = hasCoords(place) ? `${place.lat},${place.lng}` : place.query;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}

export function directionsUrlFor(place: MapPlace, provider: MapsProvider): string {
  if (provider === "apple") {
    const params = new URLSearchParams({ daddr: hasCoords(place) ? `${place.lat},${place.lng}` : place.query, dirflg: "d" });
    return `https://maps.apple.com/?${params.toString()}`;
  }
  const dest = hasCoords(place) ? `${place.lat},${place.lng}` : place.query;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}`;
}

export const MAPS_LABEL: Record<MapsProvider, string> = { apple: "Apple Maps", google: "Google Maps" };

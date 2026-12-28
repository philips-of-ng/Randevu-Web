import { useCallback, useSyncExternalStore } from "react";

/**
 * The visitor's location, from the browser's location permission. Kept on this
 * device only (localStorage) and used to sort and filter events by distance.
 */
export interface StoredLocation {
  lat: number;
  lng: number;
  /** Accuracy radius in metres, from the browser. */
  accuracy?: number;
  at: number;
}

export type LocationProblem = "denied" | "unavailable" | "timeout" | "unsupported" | "insecure";

const KEY = "randevu_location_v1";
const listeners = new Set<() => void>();
let cached: StoredLocation | null | undefined;

function read(): StoredLocation | null {
  if (cached !== undefined) return cached;
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "null");
    cached = v && typeof v.lat === "number" && typeof v.lng === "number" ? v : null;
  } catch {
    cached = null;
  }
  return cached ?? null;
}

function write(next: StoredLocation | null) {
  cached = next;
  try {
    if (next) localStorage.setItem(KEY, JSON.stringify(next));
    else localStorage.removeItem(KEY);
  } catch {
    /* storage full or blocked: keep it in memory */
  }
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const LOCATION_MESSAGES: Record<LocationProblem, string> = {
  denied:
    "Location is blocked for this site. Turn it on in your browser's site settings (the icon next to the address bar), or on iPhone in Settings → Privacy & Security → Location Services → Safari Websites, then try again.",
  unavailable: "Your device couldn't find your location right now. Check that location services are on, then try again.",
  timeout: "Finding your location took too long. Move somewhere with better signal and try again.",
  unsupported: "This browser can't share your location. You can still pick a city.",
  insecure: "Location only works on the secure (https) version of the site.",
};

export class LocationError extends Error {
  problem: LocationProblem;
  constructor(problem: LocationProblem) {
    super(LOCATION_MESSAGES[problem]);
    this.problem = problem;
  }
}

/** Asks the browser for the current position. Must be called from a click or tap. */
export function requestBrowserLocation(): Promise<StoredLocation> {
  return new Promise((resolve, reject) => {
    if (typeof window !== "undefined" && window.isSecureContext === false) {
      reject(new LocationError("insecure"));
      return;
    }
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      reject(new LocationError("unsupported"));
      return;
    }

    const onSuccess = (pos: GeolocationPosition) => {
      const loc: StoredLocation = {
        lat: Number(pos.coords.latitude.toFixed(5)),
        lng: Number(pos.coords.longitude.toFixed(5)),
        accuracy: Math.round(pos.coords.accuracy),
        at: Date.now(),
      };
      write(loc);
      resolve(loc);
    };

    // A quick, coarse fix first (wifi / cell). If that times out, try once more allowing GPS.
    navigator.geolocation.getCurrentPosition(
      onSuccess,
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          reject(new LocationError("denied"));
          return;
        }
        navigator.geolocation.getCurrentPosition(
          onSuccess,
          (err2) =>
            reject(
              new LocationError(
                err2.code === err2.PERMISSION_DENIED ? "denied" : err2.code === err2.TIMEOUT ? "timeout" : "unavailable",
              ),
            ),
          { enableHighAccuracy: true, timeout: 20_000, maximumAge: 0 },
        );
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 10 * 60_000 },
    );
  });
}

/** Whether the browser already has a decision about location for this site. */
export async function locationPermissionState(): Promise<PermissionState | "unknown"> {
  try {
    const status = await navigator.permissions?.query({ name: "geolocation" as PermissionName });
    return status?.state ?? "unknown";
  } catch {
    return "unknown";
  }
}

export function useUserLocation() {
  const location = useSyncExternalStore(subscribe, read, () => null);
  const clear = useCallback(() => write(null), []);
  return { location, request: requestBrowserLocation, clear };
}

/** "lat,lng" string as onboarding stores it on the account. */
export const toLatLngString = (l: { lat: number; lng: number }) => `${l.lat},${l.lng}`;

/** Parses "lat,lng" back into numbers, or null when it isn't coordinates. */
export function parseLatLng(value?: string | null): { lat: number; lng: number } | null {
  if (!value) return null;
  const m = /^\s*(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*$/.exec(value);
  if (!m) return null;
  const lat = Number(m[1]);
  const lng = Number(m[2]);
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat, lng };
}

/** Great-circle distance in kilometres. */
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371;
  const toRad = (x: number) => (x * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** "800 m", "4.2 km", "35 km" — or miles for US/UK visitors. */
export function formatDistance(km: number): string {
  const lang = typeof navigator !== "undefined" ? navigator.language || "" : "";
  const miles = /-(US|GB|LR|MM)$/i.test(lang);
  if (miles) {
    const mi = km * 0.621371;
    return mi < 0.2 ? "Nearby" : mi < 10 ? `${mi.toFixed(1)} mi` : `${Math.round(mi)} mi`;
  }
  if (km < 1) return `${Math.max(100, Math.round((km * 1000) / 100) * 100)} m`;
  return km < 10 ? `${km.toFixed(1)} km` : `${Math.round(km)} km`;
}

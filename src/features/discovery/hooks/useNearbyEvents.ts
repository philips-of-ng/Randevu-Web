import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import { distanceKm, type StoredLocation } from "@/lib/location";
import { normalizeBackendEvent } from "../utils/normalizeEvent";
import { isEventOver, type PublicEvent } from "../utils/publicEvents";

export const RADIUS_OPTIONS = [10, 25, 50, 100] as const;

export interface NearbyResult {
  /** Events within the radius, nearest first, each with `distanceKm`. */
  events: PublicEvent[];
  /** False when neither the API nor the events have coordinates, so distance can't be worked out. */
  supported: boolean;
  isLoading: boolean;
}

/**
 * Events near the visitor. Asks the API to sort by distance; if it can't, falls back to
 * working out distances from event coordinates in the catalog.
 */
export function useNearbyEvents(location: StoredLocation | null, radiusKm: number, catalog: PublicEvent[]): NearbyResult {
  const lat = location?.lat;
  const lng = location?.lng;

  const remote = useQuery({
    queryKey: ["public-events", "near", lat, lng, radiusKm],
    enabled: typeof lat === "number" && typeof lng === "number",
    staleTime: 5 * 60_000,
    retry: false,
    queryFn: async ({ signal }) => {
      const res = await apiClient.get("/events", { params: { lat, lng, radiusKm, limit: 50 }, signal });
      const body = res.data;
      // { data: { events, pagination } }; older shapes sent the array directly.
      const rows: any[] = Array.isArray(body?.data?.events)
        ? body.data.events
        : Array.isArray(body?.data)
          ? body.data
          : Array.isArray(body)
            ? body
            : [];
      return rows.map(normalizeBackendEvent);
    },
  });

  return useMemo(() => {
    if (typeof lat !== "number" || typeof lng !== "number") return { events: [], supported: false, isLoading: false };
    const here = { lat, lng };
    const now = new Date();

    const mapped = catalog.filter((e) => typeof e.latitude === "number" && typeof e.longitude === "number");

    // The API honoured the location if it sent distances back.
    const fromApi = (remote.data || []).filter((e) => typeof e.distanceKm === "number" && !isEventOver(e, now));
    // An empty answer means "nothing nearby" only once venues have coordinates; before the
    // API's geocoder is set up no event has any, and the page explains that instead.
    const emptyButMapped = remote.isSuccess && remote.data?.length === 0 && mapped.length > 0;
    if (fromApi.length || emptyButMapped) {
      return {
        events: fromApi.filter((e) => (e.distanceKm as number) <= radiusKm).sort((a, b) => (a.distanceKm as number) - (b.distanceKm as number)),
        supported: true,
        isLoading: false,
      };
    }

    if (!mapped.length) return { events: [], supported: false, isLoading: remote.isLoading };

    const events = mapped
      .map((e) => ({ ...e, distanceKm: distanceKm(here, { lat: e.latitude as number, lng: e.longitude as number }) }))
      .filter((e) => e.distanceKm <= radiusKm)
      .sort((a, b) => a.distanceKm - b.distanceKm);
    return { events, supported: true, isLoading: false };
  }, [lat, lng, radiusKm, remote.data, remote.isSuccess, remote.isLoading, catalog]);
}

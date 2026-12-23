import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchPublicEvents, isEventOver, type PublicEvent } from "../utils/publicEvents";

/** Live and upcoming published events, shared by every attendee page through the query cache. */
export function useCatalog() {
  const query = useQuery({
    queryKey: ["public-events", "catalog"],
    queryFn: ({ signal }) => fetchPublicEvents({ maxPages: 6, signal }),
  });

  const events = useMemo<PublicEvent[]>(() => {
    const now = new Date();
    return (query.data || []).filter((evt) => evt.id && !isEventOver(evt, now));
  }, [query.data]);

  return { ...query, events };
}

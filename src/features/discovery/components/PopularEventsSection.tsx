import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, CalendarX2, RefreshCw } from "lucide-react";
import EventCard from "./EventCard";
import EventFilters from "./EventFilters";
import {
  eventMatchesLocation,
  eventOccursOn,
  fetchPublicEvents,
  formatEventPlace,
  formatEventWhen,
  isEventHappeningNow,
  isEventOver,
  isEventSoldOut,
} from "../utils/publicEvents";

const MAX_CARDS = 8;
const NO_DATE = "Select Date";

const CardSkeleton: React.FC = () => (
  <div className="flex flex-col" aria-hidden="true">
    <div className="aspect-[4/5] w-full animate-pulse rounded-[1.75rem] border border-neutral-800/80 bg-neutral-900" />
    <div className="mt-3.5 space-y-2 px-1">
      <div className="h-4 w-3/4 animate-pulse rounded bg-neutral-800" />
      <div className="h-3 w-1/2 animate-pulse rounded bg-neutral-900" />
      <div className="h-3 w-1/3 animate-pulse rounded bg-neutral-900" />
    </div>
  </div>
);

export const PopularEventsSection: React.FC = () => {
  const navigate = useNavigate();
  const [selectedLocation, setSelectedLocation] = useState("");
  const [selectedDate, setSelectedDate] = useState(NO_DATE);

  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ["public-events", "landing"],
    queryFn: ({ signal }) => fetchPublicEvents({ signal }),
  });

  const upcoming = useMemo(() => {
    const now = new Date();
    return (data || []).filter((evt) => evt.id && !isEventOver(evt, now));
  }, [data]);

  const hasFilters = Boolean(selectedLocation.trim()) || selectedDate !== NO_DATE;

  const filteredEvents = useMemo(
    () =>
      upcoming.filter(
        (evt) =>
          eventMatchesLocation(evt, selectedLocation) &&
          (selectedDate === NO_DATE || eventOccursOn(evt, selectedDate)),
      ),
    [upcoming, selectedLocation, selectedDate],
  );

  const clearFilters = () => {
    setSelectedLocation("");
    setSelectedDate(NO_DATE);
  };

  const now = new Date();
  const visible = filteredEvents.slice(0, MAX_CARDS);

  return (
    <section id="events" className="relative w-full overflow-hidden bg-black px-4 py-16 text-white sm:px-8 sm:py-24">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-red-500/40 to-transparent" />
      <div className="mx-auto max-w-7xl">
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-amber-400">Discover the vibe</p>
          <h2 className="mt-3 font-serif text-3xl font-normal tracking-tight sm:text-5xl md:text-6xl">
            Upcoming events near you.
          </h2>
          <p className="mt-4 text-sm text-neutral-400">Find what's on, pick a date, and grab your tickets before they're gone.</p>
        </div>

        <div className="mt-8 flex justify-center sm:mt-10">
          <EventFilters
            locationValue={selectedLocation}
            onLocationChange={setSelectedLocation}
            onClearLocation={() => setSelectedLocation("")}
            dateValue={selectedDate}
            onDateChange={setSelectedDate}
          />
        </div>

        <div aria-live="polite">
          {isLoading ? (
            <div className="mt-8 grid grid-cols-2 gap-3 sm:mt-14 sm:gap-5 md:grid-cols-3 lg:grid-cols-4 lg:gap-6">
              {Array.from({ length: 4 }).map((_, i) => (
                <CardSkeleton key={i} />
              ))}
            </div>
          ) : isError ? (
            <div className="mx-auto mt-12 flex max-w-md flex-col items-center rounded-3xl border border-neutral-800 bg-neutral-950 px-6 py-10 text-center">
              <p className="text-sm font-semibold text-white">We couldn't load events right now.</p>
              <p className="mt-1 text-xs text-neutral-400">Check your connection and try again.</p>
              <button
                type="button"
                onClick={() => refetch()}
                disabled={isFetching}
                className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-full border border-neutral-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:border-neutral-500 disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`} />
                Try again
              </button>
            </div>
          ) : visible.length === 0 ? (
            <div className="mx-auto mt-12 flex max-w-md flex-col items-center rounded-3xl border border-neutral-800 bg-neutral-950 px-6 py-10 text-center">
              <CalendarX2 className="h-8 w-8 text-neutral-500" />
              {hasFilters ? (
                <>
                  <p className="mt-4 text-sm font-semibold text-white">No events match those filters.</p>
                  <p className="mt-1 text-xs text-neutral-400">Try another city or date.</p>
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="mt-5 cursor-pointer rounded-full border border-neutral-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:border-neutral-500"
                  >
                    Clear filters
                  </button>
                </>
              ) : (
                <>
                  <p className="mt-4 text-sm font-semibold text-white">No upcoming events yet.</p>
                  <p className="mt-1 text-xs text-neutral-400">Hosting something? Be the first to list it on Randevu.</p>
                  <button
                    type="button"
                    onClick={() => navigate("/onboarding")}
                    className="mt-5 cursor-pointer rounded-full bg-[#E8202A] px-4 py-2 text-xs font-semibold text-white transition hover:brightness-110"
                  >
                    Host an event
                  </button>
                </>
              )}
            </div>
          ) : (
            <>
              <div className="mt-8 grid grid-cols-2 gap-3 sm:mt-14 sm:gap-5 md:grid-cols-3 lg:grid-cols-4 lg:gap-6">
                {visible.map((evt) => (
                  <EventCard
                    key={evt.id}
                    event={{
                      id: evt.id,
                      title: evt.title,
                      image: evt.flyerUrl,
                      date: formatEventWhen(evt),
                      location: formatEventPlace(evt),
                      status: isEventSoldOut(evt) ? "SOLD OUT" : isEventHappeningNow(evt, now) ? "LIVE" : undefined,
                    }}
                    onClick={() => navigate(`/events/${encodeURIComponent(evt.id)}`)}
                  />
                ))}
              </div>
              <div className="mt-10 flex justify-center">
                <button
                  type="button"
                  onClick={() => navigate("/events")}
                  className="group inline-flex cursor-pointer items-center gap-2 rounded-full border border-neutral-700 px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:border-neutral-500"
                >
                  {filteredEvents.length > MAX_CARDS ? `See all ${filteredEvents.length} events` : "Explore all events"}
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
};

export default PopularEventsSection;

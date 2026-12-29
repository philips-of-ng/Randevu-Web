import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, CalendarX2, RefreshCw } from "lucide-react";
import PosterCard, { PosterSkeleton } from "./ui/PosterCard";
import { CONTAINER, Reveal } from "@/features/marketing/components/landing-ui";
import EventFilters from "./EventFilters";
import {
  eventMatchesLocation,
  eventOccursOn,
  fetchPublicEvents,
  isEventOver,
} from "../utils/publicEvents";

const MAX_CARDS = 8;
const NO_DATE = "Select Date";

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

  const visible = filteredEvents.slice(0, MAX_CARDS);

  const box = "mx-auto mt-12 flex max-w-md flex-col items-center border border-white/10 bg-white/[0.02] px-6 py-10 text-center";
  const smallBtn = "mt-5 inline-flex cursor-pointer items-center gap-2 border border-white/20 px-4 py-2.5 text-[12px] font-bold text-white transition-colors hover:border-white disabled:opacity-60";

  return (
    <section id="events" className="relative w-full border-t border-white/[0.06] bg-[#0b0b0c] py-16 text-white sm:py-24">
      <Reveal className={CONTAINER}>
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.22em] text-[#E8202A]">Discover the vibe</p>
            <h2 className="font-serif text-3xl leading-none text-white sm:text-[2.6rem]">Upcoming events near you</h2>
            <p className="mt-3 text-[14px] text-neutral-400">Find what's on, pick a date, and grab your tickets before they're gone.</p>
          </div>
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
            <div className="mt-10 grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-5 md:grid-cols-3 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <PosterSkeleton key={i} />
              ))}
            </div>
          ) : isError ? (
            <div className={box}>
              <p className="text-sm font-semibold text-white">We couldn't load events right now.</p>
              <p className="mt-1 text-xs text-neutral-400">Check your connection and try again.</p>
              <button type="button" onClick={() => refetch()} disabled={isFetching} className={smallBtn}>
                <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`} />
                Try again
              </button>
            </div>
          ) : visible.length === 0 ? (
            <div className={box}>
              <CalendarX2 className="h-8 w-8 text-neutral-500" />
              {hasFilters ? (
                <>
                  <p className="mt-4 text-sm font-semibold text-white">No events match those filters.</p>
                  <p className="mt-1 text-xs text-neutral-400">Try another city or date.</p>
                  <button type="button" onClick={clearFilters} className={smallBtn}>
                    Clear filters
                  </button>
                </>
              ) : (
                <>
                  <p className="mt-4 text-sm font-semibold text-white">No upcoming events yet.</p>
                  <p className="mt-1 text-xs text-neutral-400">Hosting something? Be the first to list it on Randévu.</p>
                  <button
                    type="button"
                    onClick={() => navigate("/onboarding")}
                    className="mt-5 cursor-pointer bg-white px-4 py-2.5 text-[12px] font-bold text-black transition-colors hover:bg-[#E8202A] hover:text-white"
                  >
                    Host an event
                  </button>
                </>
              )}
            </div>
          ) : (
            <>
              <div className="mt-10 grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-5 md:grid-cols-3 lg:grid-cols-4">
                {visible.map((evt) => (
                  <PosterCard key={evt.id} event={evt} />
                ))}
              </div>
              <div className="mt-12 flex justify-center">
                <button
                  type="button"
                  onClick={() => navigate("/events")}
                  className="group inline-flex cursor-pointer items-center gap-2 bg-white px-5 py-3 text-[13px] font-bold text-black transition-colors hover:bg-[#E8202A] hover:text-white"
                >
                  {filteredEvents.length > MAX_CARDS ? `See all ${filteredEvents.length} events` : "Explore all events"}
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </button>
              </div>
            </>
          )}
        </div>
      </Reveal>
    </section>
  );
};

export default PopularEventsSection;

import React, { useMemo, useRef, useState } from "react";
import { CalendarDays, LocateFixed, MapPin, RefreshCw, Search, X } from "lucide-react";
import { useUserLocation, LocationError, requestBrowserLocation } from "@/lib/location";
import { RADIUS_OPTIONS, useNearbyEvents } from "../hooks/useNearbyEvents";
import { useAuth } from "../../../context/AuthContext";
import { useCatalog } from "../hooks/useCatalog";
import FeaturedHero from "../components/ui/FeaturedHero";
import PosterCard, { PosterSkeleton } from "../components/ui/PosterCard";
import LineupRow from "../components/ui/LineupRow";
import Rail from "../components/ui/Rail";
import SectionHeading from "../components/ui/SectionHeading";
import {
  eventMatchesLocation,
  eventOccursOn,
  getDateParts,
  getEventStart,
  getLowestPrice,
  getWeekendKeys,
  isEventSoldOut,
  isEventThisWeekend,
  isEventToday,
  toLocalDayKey,
  type PublicEvent,
} from "../utils/publicEvents";

type When = "any" | "today" | "tomorrow" | "weekend" | "date";

const WHEN_OPTIONS: { id: Exclude<When, "date">; label: string }[] = [
  { id: "any", label: "Any time" },
  { id: "today", label: "Today" },
  { id: "tomorrow", label: "Tomorrow" },
  { id: "weekend", label: "This weekend" },
];

const LINEUP_PAGE = 20;

function matchesWhen(evt: PublicEvent, when: When, date: string, now: Date) {
  if (when === "any") return true;
  if (when === "today") return isEventToday(evt, now);
  if (when === "tomorrow") {
    const t = new Date(now);
    t.setDate(t.getDate() + 1);
    return eventOccursOn(evt, toLocalDayKey(t));
  }
  if (when === "weekend") return getWeekendKeys(now).some((k) => k >= toLocalDayKey(now) && eventOccursOn(evt, k));
  return date ? eventOccursOn(evt, date) : true;
}

function matchesSearch(evt: PublicEvent, q: string) {
  if (!q) return true;
  const hay = [evt.title, evt.description, evt.eventType, evt.venue, evt.organizerName, evt.location?.streetAddress]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .every((word) => hay.includes(word));
}

const chip = (active: boolean) =>
  `shrink-0 cursor-pointer whitespace-nowrap border px-3.5 py-2 text-[12px] font-semibold transition ${
    active ? "border-white bg-white text-black" : "border-white/15 text-neutral-300 hover:border-white/40 hover:text-white"
  }`;

export const ExploreEventsPage: React.FC = () => {
  const { user } = useAuth();
  const { events, isLoading, isError, refetch, isFetching } = useCatalog();

  const [query, setQuery] = useState("");
  const [when, setWhen] = useState<When>("any");
  const [date, setDate] = useState("");
  const [place, setPlace] = useState("");
  const [category, setCategory] = useState("All");
  const [lineupCount, setLineupCount] = useState(LINEUP_PAGE);
  const { location: myLocation, clear: clearLocation } = useUserLocation();
  const [nearMe, setNearMe] = useState(false);
  const [radius, setRadius] = useState<number>(50);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const nearby = useNearbyEvents(myLocation, radius, events);

  const turnOnNearMe = async () => {
    setLocationError(null);
    if (nearMe) {
      setNearMe(false);
      return;
    }
    if (myLocation && Date.now() - myLocation.at < 6 * 3600_000) {
      setNearMe(true);
      return;
    }
    try {
      setLocating(true);
      await requestBrowserLocation();
      setNearMe(true);
    } catch (err) {
      setLocationError(err instanceof LocationError ? err.message : "We couldn't get your location. Try again.");
    } finally {
      setLocating(false);
    }
  };
  const dateRef = useRef<HTMLInputElement>(null);

  const now = useMemo(() => new Date(), [events]);

  // Data-driven filter options: the cities and categories that actually have events.
  const cities = useMemo(() => {
    const counts = new Map<string, number>();
    events.forEach((e) => {
      const c = (e.location?.city || "").trim();
      if (c) counts.set(c, (counts.get(c) || 0) + 1);
    });
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([c]) => c);
  }, [events]);

  const categories = useMemo(() => {
    const set = new Set(events.map((e) => e.eventType).filter(Boolean) as string[]);
    return ["All", ...[...set].sort()];
  }, [events]);

  const filtered = useMemo(
    () =>
      (nearMe && nearby.supported ? nearby.events : events).filter(
        (e) =>
          matchesSearch(e, query.trim()) &&
          matchesWhen(e, when, date, now) &&
          eventMatchesLocation(e, place) &&
          (category === "All" || e.eventType === category),
      ),
    [events, query, when, date, place, category, now, nearMe, nearby.supported, nearby.events],
  );

  const filtering = Boolean(query.trim() || when !== "any" || place.trim() || category !== "All" || nearMe);

  const featured = useMemo(() => {
    // Spotlight the next events people can still buy.
    const available = events.filter((e) => !isEventSoldOut(e));
    return (available.length ? available : events).slice(0, 5);
  }, [events]);

  const tonight = useMemo(() => events.filter((e) => isEventToday(e, now)), [events, now]);
  const weekend = useMemo(
    () => events.filter((e) => isEventThisWeekend(e, now) && !isEventToday(e, now)),
    [events, now],
  );
  const free = useMemo(() => events.filter((e) => getLowestPrice(e) === 0), [events]);

  // Club-style listing grouped by month.
  const lineup = useMemo(() => {
    const groups: { key: string; label: string; items: PublicEvent[] }[] = [];
    events.slice(0, lineupCount).forEach((e) => {
      const start = getEventStart(e);
      const key = start ? `${start.getFullYear()}-${start.getMonth()}` : "tba";
      const label = start ? start.toLocaleDateString(undefined, { month: "long", year: "numeric" }) : "Date to be announced";
      let group = groups.find((g) => g.key === key);
      if (!group) groups.push((group = { key, label, items: [] }));
      group.items.push(e);
    });
    return groups;
  }, [events, lineupCount]);

  const ticker = events.slice(0, 12);

  const clearAll = () => {
    setQuery("");
    setWhen("any");
    setDate("");
    setPlace("");
    setCategory("All");
    setNearMe(false);
  };

  const pickDate = () => {
    const el = dateRef.current;
    if (!el) return;
    try {
      el.showPicker?.();
    } catch {
      el.focus();
    }
  };

  const firstName = user?.fullName?.split(" ")[0] || user?.username;

  /* ---------- Loading / error / empty catalog ---------- */

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="h-10 w-2/3 max-w-lg animate-pulse bg-neutral-900" />
        <div className="mt-4 h-4 w-1/3 animate-pulse bg-neutral-900/70" />
        <div className="mt-12 grid grid-cols-2 gap-5 md:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <PosterSkeleton key={i} />
          ))}
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-4 text-center">
        <p className="font-serif text-3xl text-white">The doors are stuck.</p>
        <p className="mt-2 text-sm text-neutral-400">We couldn't load events. Check your connection and try again.</p>
        <button
          type="button"
          onClick={() => refetch()}
          disabled={isFetching}
          className="mt-6 inline-flex cursor-pointer items-center gap-2 bg-white px-5 py-3 text-[13px] font-bold text-black transition hover:bg-[#E8202A] hover:text-white disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} /> Try again
        </button>
      </div>
    );
  }

  if (events.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-24 text-center sm:px-6">
        <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#E8202A]">Nothing on yet</p>
        <h1 className="mt-4 font-serif text-5xl leading-[0.95] text-white sm:text-7xl">The stage is set. The lineup isn't.</h1>
        <p className="mx-auto mt-6 max-w-md text-sm text-neutral-400">
          No upcoming events are on sale right now. New events land here the moment organizers publish them.
        </p>
      </div>
    );
  }

  return (
    <div className="pb-16">
      <FeaturedHero events={featured} firstName={firstName} />

      {/* Ticker */}
      {ticker.length > 2 && (
        <div className="overflow-hidden border-b border-white/[0.06] bg-[#E8202A] py-2.5 text-white" aria-hidden="true">
          <div className="animate-marquee [animation-duration:60s]">
            {[0, 1].map((copy) => (
              <div key={copy} className="flex shrink-0 items-center">
                {ticker.map((e) => {
                  const p = getDateParts(e);
                  return (
                    <span key={`${copy}-${e.id}`} className="flex items-center whitespace-nowrap px-6 text-[12px] font-bold uppercase tracking-[0.14em]">
                      {p ? `${p.weekday} ${p.day} ${p.month}` : "Soon"}
                      <span className="mx-3 font-serif text-base normal-case tracking-normal">{e.title}</span>
                      <span className="text-white/60">✦</span>
                    </span>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filter bar */}
      <div className="sticky top-16 z-30 border-b border-white/[0.06] bg-[#0b0b0c]/90 backdrop-blur-xl">
        <div className="mx-auto max-w-7xl space-y-3 px-4 py-3 sm:px-6">
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <label className="relative flex-1">
              <span className="sr-only">Search events</span>
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search artists, parties, venues…"
                className="w-full border border-white/10 bg-white/[0.04] py-2.5 pl-10 pr-3 text-[14px] text-white placeholder-neutral-500 outline-none transition focus:border-white/40"
              />
            </label>
            <label className="relative md:w-56">
              <span className="sr-only">City or venue</span>
              <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
              <input
                list="randevu-cities"
                value={place}
                onChange={(e) => setPlace(e.target.value)}
                placeholder="City or venue"
                className="w-full border border-white/10 bg-white/[0.04] py-2.5 pl-10 pr-8 text-[14px] text-white placeholder-neutral-500 outline-none transition focus:border-white/40"
              />
              <datalist id="randevu-cities">
                {cities.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
              {place && (
                <button
                  type="button"
                  onClick={() => setPlace("")}
                  aria-label="Clear location"
                  className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer p-1 text-neutral-500 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </label>
          </div>

          <div className="scrollbar-hide -mx-4 flex gap-2 overflow-x-auto px-4 sm:-mx-6 sm:px-6">
            <button
              type="button"
              aria-pressed={nearMe}
              onClick={turnOnNearMe}
              disabled={locating}
              className={`${chip(nearMe)} inline-flex items-center gap-1.5`}
            >
              <LocateFixed className={`h-3.5 w-3.5 ${locating ? "animate-pulse" : ""}`} />
              {locating ? "Finding you…" : "Near me"}
            </button>
            {nearMe && (
              <label className="relative shrink-0">
                <span className="sr-only">Distance</span>
                <select
                  value={radius}
                  onChange={(e) => setRadius(Number(e.target.value))}
                  className="h-full cursor-pointer appearance-none border border-white/15 bg-[#0b0b0c] px-3.5 py-2 pr-7 text-[12px] font-semibold text-white outline-none [color-scheme:dark] hover:border-white/40"
                >
                  {RADIUS_OPTIONS.map((r) => (
                    <option key={r} value={r}>
                      Within {r} km
                    </option>
                  ))}
                </select>
                <span aria-hidden="true" className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-neutral-500">
                  ▾
                </span>
              </label>
            )}
            <span className="mx-1 w-px shrink-0 bg-white/10" aria-hidden="true" />
            {WHEN_OPTIONS.map((o) => (
              <button
                key={o.id}
                type="button"
                aria-pressed={when === o.id}
                onClick={() => {
                  setWhen(o.id);
                  setDate("");
                }}
                className={chip(when === o.id)}
              >
                {o.label}
              </button>
            ))}
            <button type="button" aria-pressed={when === "date"} onClick={pickDate} className={`${chip(when === "date")} relative inline-flex items-center gap-1.5`}>
              <CalendarDays className="h-3.5 w-3.5" />
              {when === "date" && date
                ? new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" })
                : "Pick a date"}
              <input
                ref={dateRef}
                type="date"
                tabIndex={-1}
                aria-hidden="true"
                min={toLocalDayKey(now)}
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  setWhen(e.target.value ? "date" : "any");
                }}
                className="pointer-events-none absolute inset-0 opacity-0 [color-scheme:dark]"
              />
            </button>
            {categories.length > 2 && <span className="mx-1 w-px shrink-0 bg-white/10" aria-hidden="true" />}
            {categories.length > 2 &&
              categories.map((c) => (
                <button key={c} type="button" aria-pressed={category === c} onClick={() => setCategory(c)} className={chip(category === c)}>
                  {c === "All" ? "All types" : c}
                </button>
              ))}
          </div>
        </div>
      </div>

      {locationError && (
        <div role="alert" className="mx-auto mt-4 max-w-7xl px-4 sm:px-6">
          <div className="flex items-start gap-3 border border-amber-500/30 bg-amber-950/30 px-4 py-3 text-[13px] leading-relaxed text-amber-100">
            <LocateFixed className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            <p className="flex-1">{locationError}</p>
            <button type="button" onClick={() => setLocationError(null)} aria-label="Dismiss" className="cursor-pointer text-amber-300/70 hover:text-white">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <div aria-live="polite">
        {nearMe && !nearby.isLoading && !nearby.supported && (
          <div className="mx-auto mt-6 max-w-7xl px-4 sm:px-6">
            <p className="border border-white/10 bg-white/[0.03] px-4 py-3 text-[13px] text-neutral-300">
              Venues haven't been mapped yet, so we can't sort by distance. Type your city above to see what's on near you.{" "}
              <button
                type="button"
                onClick={() => {
                  setNearMe(false);
                  clearLocation();
                }}
                className="cursor-pointer font-semibold text-white underline underline-offset-4"
              >
                Stop using my location
              </button>
            </p>
          </div>
        )}
        {filtering ? (
          <section className="mx-auto max-w-7xl px-4 pt-10 sm:px-6">
            <SectionHeading
              label="Results"
              title={`${filtered.length} ${filtered.length === 1 ? "event" : "events"}${nearMe && nearby.supported ? ` within ${radius} km` : ""}`}
              action={
                <button type="button" onClick={clearAll} className="cursor-pointer text-[13px] font-semibold text-neutral-400 underline-offset-4 hover:text-white hover:underline">
                  Clear filters
                </button>
              }
            />
            {filtered.length === 0 ? (
              <div className="border border-dashed border-white/10 px-6 py-16 text-center">
                <p className="font-serif text-2xl text-white">Nothing matches that — yet.</p>
                <p className="mt-2 text-sm text-neutral-400">
                  {nearMe && radius < 100 ? (
                    <button type="button" onClick={() => setRadius(RADIUS_OPTIONS[Math.min(RADIUS_OPTIONS.indexOf(radius as (typeof RADIUS_OPTIONS)[number]) + 1, RADIUS_OPTIONS.length - 1)])} className="cursor-pointer font-semibold text-white underline underline-offset-4">
                      Widen the area
                    </button>
                  ) : (
                    "Try a different date or widen the area."
                  )}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-5 md:grid-cols-3 lg:grid-cols-4">
                {filtered.map((e) => (
                  <PosterCard key={e.id} event={e} />
                ))}
              </div>
            )}
          </section>
        ) : (
          <div className="space-y-16 pt-12">
            {myLocation && nearby.supported && nearby.events.length > 0 && (
              <Rail label="Close to you" title="Near you">
                {nearby.events.slice(0, 12).map((e) => (
                  <PosterCard key={e.id} event={e} />
                ))}
              </Rail>
            )}

            {tonight.length > 0 && (
              <Rail label="Don't sleep on it" title={tonight.some((e) => (getEventStart(e)?.getHours() ?? 0) >= 17) ? "Tonight" : "Today"}>
                {tonight.map((e) => (
                  <PosterCard key={e.id} event={e} size="lg" />
                ))}
              </Rail>
            )}

            {weekend.length > 0 && (
              <Rail label="Plan ahead" title="This weekend">
                {weekend.map((e) => (
                  <PosterCard key={e.id} event={e} />
                ))}
              </Rail>
            )}

            {free.length > 0 && (
              <Rail label="On the house" title="Free entry">
                {free.map((e) => (
                  <PosterCard key={e.id} event={e} />
                ))}
              </Rail>
            )}

            <section className="mx-auto max-w-7xl px-4 sm:px-6">
              <SectionHeading label="Everything coming up" title="The lineup" />
              {lineup.map((group) => (
                <div key={group.key} className="mb-10">
                  <h3 className="mb-1 text-[11px] font-bold uppercase tracking-[0.22em] text-neutral-500">{group.label}</h3>
                  <ul className="border-b border-white/[0.07]">
                    {group.items.map((e) => (
                      <LineupRow key={e.id} event={e} />
                    ))}
                  </ul>
                </div>
              ))}
              {events.length > lineupCount && (
                <button
                  type="button"
                  onClick={() => setLineupCount((n) => n + LINEUP_PAGE)}
                  className="w-full cursor-pointer border border-white/15 py-3.5 text-[13px] font-semibold text-white transition hover:border-white hover:bg-white hover:text-black"
                >
                  Show more ({events.length - lineupCount} left)
                </button>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
};

export default ExploreEventsPage;

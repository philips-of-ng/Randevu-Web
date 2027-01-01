import React, { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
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
import { SeeAllButton } from "../components/ui/Rail";
import { CityTile, CompactEventCard, GridSection, HostCard, MosaicSection, VibeTile, WideEventCard, useNow } from "../components/ui/DiscoverCards";
import { useSavedEvents } from "../lib/saved";
import {
  byNewest,
  bySoonest,
  categoryGroups,
  hostsWithEvents,
  isGoingFast,
  isJustAnnounced,
  seatsLeft,
  topCities,
} from "../utils/discoverSections";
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

type When = "any" | "today" | "tomorrow" | "weekend" | "week" | "date";
type Sort = "soonest" | "popular" | "newest";
const SORTS: { id: Sort; label: string }[] = [
  { id: "soonest", label: "Soonest first" },
  { id: "popular", label: "Most popular" },
  { id: "newest", label: "Just added" },
];
const PRICE_CAPS = [25, 50, 100] as const;
const WHEN_IDS: When[] = ["any", "today", "tomorrow", "weekend", "week", "date"];

const soldCount = (evt: PublicEvent) =>
  ((evt as any).tiers || []).reduce((sum: number, t: any) => sum + (typeof t.ticketsSold === "number" ? t.ticketsSold : 0), 0);
const addedAt = (evt: PublicEvent) => {
  const d = (evt as any).createdAt ? new Date((evt as any).createdAt).getTime() : NaN;
  return Number.isFinite(d) ? d : 0;
};
const startsAt = (evt: PublicEvent) => getEventStart(evt)?.getTime() ?? Number.MAX_SAFE_INTEGER;

const WHEN_OPTIONS: { id: Exclude<When, "date">; label: string }[] = [
  { id: "any", label: "Any time" },
  { id: "today", label: "Today" },
  { id: "tomorrow", label: "Tomorrow" },
  { id: "weekend", label: "This weekend" },
  { id: "week", label: "Next 7 days" },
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
  if (when === "week") {
    for (let i = 0; i < 7; i++) {
      const d = new Date(now);
      d.setDate(d.getDate() + i);
      if (eventOccursOn(evt, toLocalDayKey(d))) return true;
    }
    return false;
  }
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

  // Filters live in the address too, so a filtered view can be shared or reloaded.
  const [searchParams, setSearchParams] = useSearchParams();
  const initial = useRef(searchParams);
  const [query, setQuery] = useState(() => initial.current.get("q") || "");
  const [when, setWhen] = useState<When>(() => {
    const w = initial.current.get("when") as When | null;
    return w && WHEN_IDS.includes(w) && (w !== "date" || /^\d{4}-\d{2}-\d{2}$/.test(initial.current.get("date") || "")) ? w : "any";
  });
  const [date, setDate] = useState(() => (/^\d{4}-\d{2}-\d{2}$/.test(initial.current.get("date") || "") ? initial.current.get("date")! : ""));
  const [place, setPlace] = useState(() => initial.current.get("city") || "");
  const [category, setCategory] = useState(() => initial.current.get("type") || "All");
  const [freeOnly, setFreeOnly] = useState(() => initial.current.get("free") === "1");
  const [maxPrice, setMaxPrice] = useState<number | null>(() => {
    const n = Number(initial.current.get("max"));
    return (PRICE_CAPS as readonly number[]).includes(n) ? n : null;
  });
  const [sort, setSort] = useState<Sort>(() => {
    const v = initial.current.get("sort") as Sort | null;
    return v && SORTS.some((x) => x.id === v) ? v : "soonest";
  });
  useEffect(() => {
    const next = new URLSearchParams();
    if (query.trim()) next.set("q", query.trim());
    if (when !== "any") next.set("when", when);
    if (when === "date" && date) next.set("date", date);
    if (place.trim()) next.set("city", place.trim());
    if (category !== "All") next.set("type", category);
    if (freeOnly) next.set("free", "1");
    if (maxPrice !== null && !freeOnly) next.set("max", String(maxPrice));
    if (sort !== "soonest") next.set("sort", sort);
    if (next.toString() !== searchParams.toString()) setSearchParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, when, date, place, category, freeOnly, maxPrice, sort]);
  const [lineupCount, setLineupCount] = useState(LINEUP_PAGE);
  const [aroundCity, setAroundCity] = useState<string | null>(null);
  const filterBarRef = useRef<HTMLDivElement>(null);
  const clock = useNow();
  const { saved } = useSavedEvents(user?.id ? String(user.id) : undefined);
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
          (category === "All" || e.eventType === category) &&
          (!freeOnly || getLowestPrice(e) === 0) &&
          (freeOnly || maxPrice === null || (getLowestPrice(e) ?? Infinity) <= maxPrice),
      ),
    [events, query, when, date, place, category, freeOnly, maxPrice, now, nearMe, nearby.supported, nearby.events],
  );
  // "Near me" keeps its nearest-first order unless another sort is picked.
  const sorted = useMemo(() => {
    if (sort === "soonest") return nearMe && nearby.supported ? filtered : [...filtered].sort((a, b) => startsAt(a) - startsAt(b));
    if (sort === "popular") return [...filtered].sort((a, b) => soldCount(b) - soldCount(a) || startsAt(a) - startsAt(b));
    return [...filtered].sort((a, b) => addedAt(b) - addedAt(a) || startsAt(a) - startsAt(b));
  }, [filtered, sort, nearMe, nearby.supported]);

  const filtering = Boolean(query.trim() || when !== "any" || place.trim() || category !== "All" || nearMe || freeOnly || maxPrice !== null || sort !== "soonest");

  const featured = useMemo(() => {
    // Spotlight the next events people can still buy.
    const available = events.filter((e) => !isEventSoldOut(e));
    return (available.length ? available : events).slice(0, 5);
  }, [events]);

  /* ---------- Sections (all built from the catalog the API already sends) ---------- */

  const cityList = useMemo(() => topCities(events), [events]);
  const activeCity = aroundCity ?? cityList[0]?.city ?? null;
  const locatedNearby = Boolean(myLocation && nearby.supported && nearby.events.length > 0);

  // "Happening around you": nearest first when we know where you are, otherwise the
  // busiest city (or the one you pick), otherwise simply what's coming up next.
  const around = useMemo(() => {
    if (locatedNearby) return { mode: "near" as const, items: nearby.events.slice(0, 12) };
    if (activeCity) {
      const inCity = events.filter((e) => eventMatchesLocation(e, activeCity));
      if (inCity.length) return { mode: "city" as const, items: inCity.slice(0, 12) };
    }
    return { mode: "next" as const, items: events.slice(0, 12) };
  }, [locatedNearby, nearby.events, activeCity, events]);

  const today = useMemo(() => events.filter((e) => isEventToday(e, now)).sort(bySoonest), [events, now]);
  const tomorrow = useMemo(() => {
    const t = new Date(now);
    t.setDate(t.getDate() + 1);
    return events.filter((e) => eventOccursOn(e, toLocalDayKey(t)));
  }, [events, now]);
  const soonRow = today.length
    ? { title: today.some((e) => (getEventStart(e)?.getHours() ?? 0) >= 17) ? "Tonight" : "Today", items: today, when: "today" as const }
    : tomorrow.length
      ? { title: "Tomorrow", items: tomorrow, when: "tomorrow" as const }
      : null;

  const vibes = useMemo(() => categoryGroups(events), [events]);
  const weekend = useMemo(
    () => events.filter((e) => isEventThisWeekend(e, now) && !isEventToday(e, now)),
    [events, now],
  );
  const goingFast = useMemo(
    () => events.filter(isGoingFast).sort((a, b) => (seatsLeft(a) ?? 0) - (seatsLeft(b) ?? 0)).slice(0, 12),
    [events],
  );
  const justAnnounced = useMemo(
    () => events.filter((e) => isJustAnnounced(e, now)).sort(byNewest).slice(0, 12),
    [events, now],
  );
  const free = useMemo(() => events.filter((e) => getLowestPrice(e) === 0), [events]);
  const hosts = useMemo(() => hostsWithEvents(events), [events]);
  const savedUpcoming = useMemo(() => {
    const live = new Map(events.map((e) => [e.id, e]));
    return saved.map((s) => live.get(s.id)).filter(Boolean) as PublicEvent[];
  }, [saved, events]);
  // A row for each of the bigger categories, so regulars can scroll straight to their thing.
  const categoryRows = vibes.filter((v) => v.items.length >= 4).slice(0, 2);

  const showAll = (apply: () => void) => {
    apply();
    requestAnimationFrame(() => {
      const el = filterBarRef.current;
      if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 64, behavior: "smooth" });
    });
  };

  const locateForAround = async () => {
    setLocationError(null);
    try {
      setLocating(true);
      await requestBrowserLocation();
    } catch (err) {
      setLocationError(err instanceof LocationError ? err.message : "We couldn't get your location. Try again.");
    } finally {
      setLocating(false);
    }
  };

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
    setFreeOnly(false);
    setMaxPrice(null);
    setSort("soonest");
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
      <div ref={filterBarRef} className="sticky top-16 z-30 border-b border-white/[0.06] bg-[#0b0b0c]/90 backdrop-blur-xl">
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
            <button
              type="button"
              aria-pressed={freeOnly}
              onClick={() => {
                setFreeOnly((v) => !v);
                setMaxPrice(null);
              }}
              className={chip(freeOnly)}
            >
              Free
            </button>
            {PRICE_CAPS.map((cap) => (
              <button
                key={cap}
                type="button"
                aria-pressed={maxPrice === cap && !freeOnly}
                onClick={() => {
                  setFreeOnly(false);
                  setMaxPrice((v) => (v === cap ? null : cap));
                }}
                className={chip(maxPrice === cap && !freeOnly)}
              >
                Under ${cap}
              </button>
            ))}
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
                <div className="flex items-center gap-4">
                  <label className="relative">
                    <span className="sr-only">Sort</span>
                    <select
                      value={sort}
                      onChange={(e) => setSort(e.target.value as Sort)}
                      className="cursor-pointer appearance-none border border-white/15 bg-[#0b0b0c] py-2 pl-3 pr-7 text-[12px] font-semibold text-white outline-none [color-scheme:dark] hover:border-white/40"
                    >
                      {SORTS.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                    <span aria-hidden="true" className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-neutral-500">
                      ▾
                    </span>
                  </label>
                  <button type="button" onClick={clearAll} className="cursor-pointer text-[13px] font-semibold text-neutral-400 underline-offset-4 hover:text-white hover:underline">
                    Clear filters
                  </button>
                </div>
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
                {sorted.map((e) => (
                  <PosterCard key={e.id} event={e} />
                ))}
              </div>
            )}
          </section>
        ) : (
          <div className="space-y-16 pt-12 sm:space-y-20">
            {/* Happening around you */}
            <Rail
              label={around.mode === "near" ? "Close to you" : around.mode === "city" ? "Around you" : "Coming up next"}
              title="Happening around you"
              subtitle={
                around.mode === "near"
                  ? "Nearest first, within 50 km of where you are."
                  : around.mode === "city"
                    ? `What's on in ${activeCity}.`
                    : "The next events on Randevu."
              }
              width="posterLg"
              onSeeAll={
                around.mode === "near"
                  ? () => showAll(() => setNearMe(true))
                  : around.mode === "city" && activeCity
                    ? () => showAll(() => setPlace(activeCity))
                    : undefined
              }
              toolbar={
                around.mode !== "near" && (cityList.length > 1 || !myLocation) ? (
                  <div className="scrollbar-hide -mx-4 mb-5 flex gap-2 overflow-x-auto px-4 sm:-mx-6 sm:px-6" role="group" aria-label="Choose where">
                    {!myLocation && <button
                      type="button"
                      onClick={locateForAround}
                      disabled={locating}
                      className={`${chip(false)} inline-flex items-center gap-1.5`}
                    >
                      <LocateFixed className={`h-3.5 w-3.5 ${locating ? "animate-pulse" : ""}`} aria-hidden="true" />
                      {locating ? "Finding you…" : "Use my location"}
                    </button>}
                    {cityList.length > 1 &&
                      cityList.map((c) => (
                        <button
                          key={c.city}
                          type="button"
                          aria-pressed={activeCity === c.city}
                          onClick={() => setAroundCity(c.city)}
                          className={chip(activeCity === c.city)}
                        >
                          {c.city}
                        </button>
                      ))}
                  </div>
                ) : null
              }
            >
              {around.items.map((e) => (
                <PosterCard key={e.id} event={e} size="lg" />
              ))}
            </Rail>

            {/* Tonight (or tomorrow), big cards with a countdown */}
            {soonRow && (
              <Rail
                label={soonRow.when === "today" ? "Don't sleep on it" : "Sort your plans"}
                title={soonRow.title}
                subtitle={`${soonRow.items.length} ${soonRow.items.length === 1 ? "event" : "events"} ${soonRow.when === "today" ? "on today" : "on tomorrow"}.`}
                width="wide"
                onSeeAll={() => showAll(() => setWhen(soonRow.when))}
              >
                {soonRow.items.map((e) => (
                  <WideEventCard key={e.id} event={e} now={clock} />
                ))}
              </Rail>
            )}

            {/* Pick your vibe */}
            {vibes.length > 1 && (
              <Rail label="What are you in the mood for?" title="Pick your vibe" width="tile">
                {vibes.map((v, i) => (
                  <VibeTile
                    key={v.name}
                    name={v.name}
                    count={v.items.length}
                    cover={v.items[0]}
                    index={i}
                    onPick={() => showAll(() => setCategory(v.name))}
                  />
                ))}
              </Rail>
            )}

            {/* Saved for later */}
            {savedUpcoming.length > 0 && (
              <Rail label="Your picks" title="Saved for later">
                {savedUpcoming.map((e) => (
                  <PosterCard key={e.id} event={e} />
                ))}
              </Rail>
            )}

            {/* This weekend, as a mosaic */}
            {weekend.length >= 3 ? (
              <MosaicSection
                label="Plan ahead"
                title="This weekend"
                subtitle="Friday to Sunday, sorted by start time."
                action={<SeeAllButton onClick={() => showAll(() => setWhen("weekend"))} />}
                lead={<WideEventCard event={weekend[0]} now={clock} tall />}
                rest={weekend.slice(1, 5).map((e) => (
                  <PosterCard key={e.id} event={e} />
                ))}
              />
            ) : weekend.length > 0 ? (
              <Rail label="Plan ahead" title="This weekend" onSeeAll={() => showAll(() => setWhen("weekend"))}>
                {weekend.map((e) => (
                  <PosterCard key={e.id} event={e} />
                ))}
              </Rail>
            ) : null}

            {/* Going fast */}
            {goingFast.length > 0 && (
              <Rail label="Move quick" title="Going fast" subtitle="Only a few tickets left on these.">
                {goingFast.map((e) => (
                  <PosterCard key={e.id} event={e} badge={{ text: `Only ${seatsLeft(e)} left`, tone: "hot" }} />
                ))}
              </Rail>
            )}

            {categoryRows[0] && (
              <Rail label="By category" title={categoryRows[0].name} onSeeAll={() => showAll(() => setCategory(categoryRows[0].name))}>
                {categoryRows[0].items.slice(0, 12).map((e) => (
                  <PosterCard key={e.id} event={e} />
                ))}
              </Rail>
            )}

            {/* Just announced: a skimmable grid, a different shape from the rows around it */}
            {justAnnounced.length > 1 && (
              <GridSection label="Fresh off the press" title="Just announced" subtitle="New on Randevu in the last three weeks.">
                {justAnnounced.slice(0, 6).map((e, i) => (
                  <CompactEventCard key={e.id} event={e} tag="New" index={i} />
                ))}
              </GridSection>
            )}

            {/* Hosts */}
            {hosts.length > 1 && (
              <Rail label="The people behind the parties" title="Hosts to know" width="host">
                {hosts.map((h, i) => (
                  <HostCard key={h.host.id} host={h.host} count={h.count} index={i} />
                ))}
              </Rail>
            )}

            {categoryRows[1] && (
              <Rail label="By category" title={categoryRows[1].name} onSeeAll={() => showAll(() => setCategory(categoryRows[1].name))}>
                {categoryRows[1].items.slice(0, 12).map((e) => (
                  <PosterCard key={e.id} event={e} />
                ))}
              </Rail>
            )}

            {/* Free entry */}
            {free.length > 0 && (
              <Rail label="On the house" title="Free entry" onSeeAll={() => showAll(() => setFreeOnly(true))}>
                {free.map((e) => (
                  <PosterCard key={e.id} event={e} />
                ))}
              </Rail>
            )}

            {/* Cities */}
            {cityList.length > 1 && (
              <Rail label="Travelling?" title="Explore by city" width="posterLg">
                {cityList.map((c, i) => (
                  <CityTile key={c.city} city={c.city} count={c.count} cover={c.cover} index={i} onPick={() => showAll(() => setPlace(c.city))} />
                ))}
              </Rail>
            )}

            {/* Everything */}
            <section aria-labelledby="discover-everything" className="mx-auto max-w-7xl px-4 sm:px-6">
              <SectionHeading id="discover-everything" label="The full lineup" title="Everything coming up" subtitle={`${events.length} ${events.length === 1 ? "event" : "events"}, by month.`} />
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

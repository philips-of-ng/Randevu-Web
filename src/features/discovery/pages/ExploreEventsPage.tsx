import React, { useState, useEffect, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Search, Sparkles, X } from "lucide-react";
import { apiClient } from "../../../lib/api-client";
import EventFilters from "../components/EventFilters";
import EventCard from "../components/EventCard";
import ExploreHeroCarousel from "../components/ExploreHeroCarousel";
import EventHorizontalRow from "../components/EventsHorizontalRow";
import { normalizeBackendEvent } from "../utils/normalizeEvent";

interface PublicEvent {
  id: string;
  _id?: string;
  title: string;
  description: string;
  eventType: string;
  flyerUrl?: string;
  bannerUrl?: string;
  city?: string;
  venue?: string;
  address?: string;
  isVirtual?: boolean;
  startDate?: string;
  endDate?: string;
  location?: {
    city: string;
    streetAddress: string;
    isVirtual: boolean;
  };
  schedule?: {
    startDate: string;
    endDate?: string;
    type: string;
  };
  status?: string;
  capacity?: number;
  ticketsSold?: number;
}

const containerVariants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.08 } },
};

const cardVariants = {
  hidden: { opacity: 0, y: 15 },
  show: { opacity: 1, y: 0, transition: { duration: 0.3 } },
};

const toLocalDayKey = (dateInput: string | Date): string | null => {
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return null;
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export const ExploreEventsPage: React.FC = () => {
  const navigate = useNavigate();
  const [events, setEvents] = useState<PublicEvent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Live Filter States
  const [searchQuery, setSearchQuery] = useState("");
  const [locationFilter, setLocationFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("Select Date");
  const [selectedCategory, setSelectedCategory] = useState("All");

  // Instant Search Dropdown States
  const [isSearching, setIsSearching] = useState(false);
  const [activeTab, setActiveTab] = useState<
    "All" | "Events" | "Organizers" | "Creators"
  >("All");
  const [searchResults, setSearchResults] = useState<{
    events: any[];
    organizers: any[];
    creators: any[];
  }>({
    events: [],
    organizers: [],
    creators: [],
  });
  const searchContainerRef = useRef<HTMLDivElement>(null);

  // Fetch real events from database API endpoint GET /events
  useEffect(() => {
    const fetchDatabaseEvents = async () => {
      try {
        setIsLoading(true);
        setError(null);
        const response = await apiClient.get("/events");
        const rawData =
          response.data.events || response.data.data || response.data || [];
        setEvents(
          Array.isArray(rawData) ? rawData.map(normalizeBackendEvent) : [],
        );
      } catch (err) {
        console.error("Failed to fetch database events:", err);
        setError("Could not load events from database.");
      } finally {
        setIsLoading(false);
      }
    };

    fetchDatabaseEvents();
  }, []);

  // Handle live typeahead database queries
  useEffect(() => {
    const query = searchQuery.trim();
    if (!query) {
      setIsSearching(false);
      setSearchResults({ events: [], organizers: [], creators: [] });
      return;
    }

    setIsSearching(true);

    const timer = setTimeout(async () => {
      try {
        const response = await apiClient.get(
          `/search?q=${encodeURIComponent(query)}`,
        );
        setSearchResults({
          events: response.data.events || [],
          organizers: response.data.organizers || [],
          creators: response.data.creators || [],
        });
      } catch {
        const queryLower = query.toLowerCase();
        setSearchResults({
          events: events.filter((e) =>
            e.title?.toLowerCase().includes(queryLower),
          ),
          organizers: [],
          creators: [],
        });
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery, events]);

  // Close search dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setIsSearching(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const categories = useMemo(() => {
    const cats = events.map((e) => e.eventType).filter(Boolean);
    return ["All", ...Array.from(new Set(cats))];
  }, [events]);

  const filteredEvents = useMemo(() => {
    const locQuery = locationFilter.trim().toLowerCase();
    const searchLower = searchQuery.trim().toLowerCase();

    return events.filter((evt) => {
      const matchesCategory =
        selectedCategory === "All" || evt.eventType === selectedCategory;

      const matchesSearch =
        !searchLower ||
        evt.title?.toLowerCase().includes(searchLower) ||
        evt.description?.toLowerCase().includes(searchLower);

      const isVirtual = Boolean(evt.isVirtual ?? evt.location?.isVirtual);
      const locationHaystack = [
        evt.city,
        evt.location?.city,
        evt.venue,
        evt.address,
        evt.location?.streetAddress,
        isVirtual ? "virtual online" : "",
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      const matchesLocation =
        !locQuery ||
        locQuery === "all locations" ||
        locQuery === "all" ||
        locationHaystack.includes(locQuery);

      const rawStart = evt.startDate || evt.schedule?.startDate;
      let matchesDate = true;

      if (
        dateFilter &&
        dateFilter !== "Select Date" &&
        dateFilter !== "All Dates"
      ) {
        if (!rawStart) {
          matchesDate = false;
        } else {
          const parsedEventDate = new Date(rawStart);
          const localEventKey = toLocalDayKey(parsedEventDate);
          const utcEventKey = Number.isNaN(parsedEventDate.getTime())
            ? null
            : parsedEventDate.toISOString().slice(0, 10);

          const lowerFilter = dateFilter.trim().toLowerCase();
          const now = new Date();
          const tomorrow = new Date(now);
          tomorrow.setDate(now.getDate() + 1);

          const targetDayKey =
            lowerFilter === "today"
              ? toLocalDayKey(now)
              : lowerFilter === "tomorrow"
                ? toLocalDayKey(tomorrow)
                : /^\d{4}-\d{2}-\d{2}/.test(dateFilter.trim())
                  ? dateFilter.trim().slice(0, 10)
                  : toLocalDayKey(dateFilter);

          if (targetDayKey) {
            matchesDate =
              localEventKey === targetDayKey || utcEventKey === targetDayKey;
          } else if (!Number.isNaN(parsedEventDate.getTime())) {
            matchesDate =
              parsedEventDate.toLocaleDateString() === dateFilter ||
              parsedEventDate.toLocaleDateString("en-US", {
                weekday: "short",
                month: "short",
                day: "numeric",
              }) === dateFilter;
          } else {
            matchesDate = false;
          }
        }
      }

      return matchesCategory && matchesSearch && matchesLocation && matchesDate;
    });
  }, [events, selectedCategory, searchQuery, locationFilter, dateFilter]);

  const totalResultsCount =
    searchResults.events.length +
    searchResults.organizers.length +
    searchResults.creators.length;

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-8">
      <div className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="font-serif text-3xl sm:text-5xl font-normal leading-[1.15] tracking-tight text-white">
              Find scenes that fit
            </h1>
            <p className="mt-2 text-xs sm:text-sm font-normal tracking-wide text-neutral-400">
              Discover verified live experiences directly from our database.
            </p>
          </div>

          <EventFilters
            locationValue={locationFilter}
            onLocationChange={(val) => setLocationFilter(val)}
            onClearLocation={() => setLocationFilter("")}
            dateValue={dateFilter}
            onDateChange={(newDate) => setDateFilter(newDate)}
          />
        </div>

        {/* Global Keyword Typeahead Search Bar */}
        <div className="relative w-full max-w-xl" ref={searchContainerRef}>
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onFocus={() => {
              if (searchQuery.trim()) setIsSearching(true);
            }}
            placeholder="Search events, organizers, creators..."
            className="w-full rounded-2xl border border-neutral-800 bg-[#141416]/90 py-3.5 pl-11 pr-10 text-xs sm:text-sm font-medium text-white placeholder-neutral-500 outline-none focus:border-red-500/50 focus:ring-1 focus:ring-red-500/30 shadow-sm"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setIsSearching(false);
              }}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}

          <AnimatePresence>
            {isSearching && searchQuery.trim().length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 8, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 4, scale: 0.98 }}
                transition={{ duration: 0.2 }}
                className="absolute left-0 right-0 top-full mt-2 z-50 rounded-3xl border border-neutral-800 bg-[#121214] p-5 shadow-2xl backdrop-blur-2xl"
              >
                <div className="flex items-center gap-2 pb-4 border-b border-neutral-800/80 overflow-x-auto no-scrollbar">
                  <button
                    type="button"
                    onClick={() => setActiveTab("All")}
                    className={`rounded-full px-4 py-1.5 text-xs font-bold transition-all ${
                      activeTab === "All"
                        ? "bg-gradient-to-r from-[#E8202A] to-[#c9151f] text-white shadow-[0_8px_20px_rgba(232,32,42,0.25)]"
                        : "bg-neutral-900 border border-neutral-800 text-neutral-400 hover:text-white"
                    }`}
                  >
                    All {totalResultsCount}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("Events")}
                    className={`rounded-full px-4 py-1.5 text-xs font-bold transition-all ${
                      activeTab === "Events"
                        ? "bg-gradient-to-r from-[#E8202A] to-[#c9151f] text-white shadow-[0_8px_20px_rgba(232,32,42,0.25)]"
                        : "bg-neutral-900 border border-neutral-800 text-neutral-400 hover:text-white"
                    }`}
                  >
                    Events {searchResults.events.length}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("Organizers")}
                    className={`rounded-full px-4 py-1.5 text-xs font-bold transition-all ${
                      activeTab === "Organizers"
                        ? "bg-gradient-to-r from-[#E8202A] to-[#c9151f] text-white shadow-[0_8px_20px_rgba(232,32,42,0.25)]"
                        : "bg-neutral-900 border border-neutral-800 text-neutral-400 hover:text-white"
                    }`}
                  >
                    Organizers {searchResults.organizers.length}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("Creators")}
                    className={`rounded-full px-4 py-1.5 text-xs font-bold transition-all ${
                      activeTab === "Creators"
                        ? "bg-gradient-to-r from-[#E8202A] to-[#c9151f] text-white shadow-[0_8px_20px_rgba(232,32,42,0.25)]"
                        : "bg-neutral-900 border border-neutral-800 text-neutral-400 hover:text-white"
                    }`}
                  >
                    Creators {searchResults.creators.length}
                  </button>
                </div>

                <div className="mt-4 max-h-[380px] overflow-y-auto space-y-6 pr-1">
                  {totalResultsCount === 0 ? (
                    <div className="py-12 text-center text-neutral-500 text-xs">
                      No matching records found for "{searchQuery}"
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {(activeTab === "All" || activeTab === "Events") &&
                        searchResults.events.length > 0 && (
                          <div className="space-y-3">
                            <div className="text-xs font-bold text-neutral-400 uppercase tracking-wider">
                              Events ({searchResults.events.length})
                            </div>
                            <div className="space-y-2">
                              {searchResults.events.slice(0, 4).map((evt) => {
                                const evtId = evt.id || evt._id;
                                return (
                                  <div
                                    key={evtId}
                                    onClick={() => {
                                      setIsSearching(false);
                                      navigate(`/events/${evtId}`);
                                    }}
                                    className="flex items-center gap-3 p-2 rounded-2xl hover:bg-neutral-900/80 cursor-pointer transition-colors group"
                                  >
                                    <img
                                      src={
                                        evt.flyerUrl ||
                                        "https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=200&auto=format&fit=crop&q=80"
                                      }
                                      alt={evt.title}
                                      className="h-10 w-10 rounded-xl object-cover shrink-0 border border-neutral-800"
                                    />
                                    <div className="min-w-0 flex-1">
                                      <h4 className="text-xs font-bold text-white truncate group-hover:text-amber-400 transition-colors">
                                        {evt.title}
                                      </h4>
                                      <p className="text-[11px] text-neutral-400 truncate">
                                        {evt.city ||
                                          evt.location?.city ||
                                          "Ibadan"}
                                      </p>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <ExploreHeroCarousel events={events} />

      <EventHorizontalRow
        title="Happening Near You"
        subtitle="Local experiences around Ibadan"
        events={events}
      />

      <EventHorizontalRow
        title="From your favorite creators"
        subtitle="Local experiences around Ibadan"
        events={events}
      />

      {/* Dynamic Category Filter Pills */}
      <div className="flex flex-wrap gap-2 pt-2">
        {categories.map((cat) => {
          const isActive = selectedCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`rounded-full px-4 py-2 text-xs font-semibold transition-all ${
                isActive
                  ? "bg-gradient-to-r from-[#E8202A] to-[#c9151f] text-white shadow-[0_8px_20px_rgba(232,32,42,0.2)]"
                  : "bg-neutral-900 border border-neutral-800 text-neutral-400 hover:border-red-500/30 hover:text-white"
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Database Feed Grid */}
      {isLoading ? (
        <div className="text-center py-28 text-neutral-400 text-xs font-semibold">
          Fetching live experiences from database...
        </div>
      ) : error ? (
        <div className="text-center py-20 text-rose-500 text-xs font-semibold">
          {error}
        </div>
      ) : (
        <AnimatePresence mode="wait">
          {filteredEvents.length === 0 ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-neutral-800 bg-neutral-950/40 py-20 px-4 text-center"
            >
              <div className="flex h-14 w-14 items-center justify-center rounded-full border border-neutral-800 bg-neutral-900 text-neutral-400">
                <Sparkles className="h-6 w-6 stroke-[1.5]" />
              </div>
              <h3 className="mt-4 font-serif text-base font-normal tracking-tight text-white">
                No database records found
              </h3>
            </motion.div>
          ) : (
            <motion.div
              key={selectedCategory}
              variants={containerVariants}
              initial="hidden"
              animate="show"
              className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5"
            >
              {filteredEvents.map((evt) => {
                const evtId = evt.id || evt._id;
                const startDateVal = evt.startDate || evt.schedule?.startDate;
                const cityVal =
                  evt.city ||
                  evt.location?.city ||
                  (evt.isVirtual || evt.location?.isVirtual
                    ? "Virtual"
                    : "Ibadan");

                const cardProps = {
                  id: String(evtId || ""),
                  title: evt.title,
                  date: startDateVal
                    ? new Date(startDateVal).toLocaleDateString("en-US", {
                        weekday: "short",
                        month: "short",
                        day: "numeric",
                      })
                    : "Date TBA",
                  location: cityVal,
                  image:
                    evt.flyerUrl ||
                    evt.bannerUrl ||
                    "https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=600&auto=format&fit=crop&q=80",
                  status: "LIVE" as const,
                };

                return (
                  <motion.div
                    key={evtId}
                    variants={cardVariants}
                    className="min-w-0"
                  >
                    <EventCard
                      event={cardProps}
                      onClick={() => navigate(`/events/${evtId}`)}
                    />
                  </motion.div>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>
      )}
    </div>
  );
};

export default ExploreEventsPage;

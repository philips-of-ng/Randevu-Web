import React, { useState, useEffect, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  Calendar,
  MapPin,
  Share2,
  CheckCircle2,
  AlertCircle,
  X,
} from "lucide-react";
import { apiClient } from "../../../lib/api-client";
import { getTierSaleStatus, normalizeBackendEvent, type SaleStatus } from "../utils/normalizeEvent";

interface TicketTier {
  id: string;
  title: string;
  price: number;
  quantity: number;
  benefits?: string[];
  salesStart?: string;
  salesEnd?: string;
}

function saleNote(status: SaleStatus): string {
  if (status.state === "upcoming" && status.opensAt) {
    return `on sale ${status.opensAt.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}`;
  }
  if (status.state === "ended") return "sales ended";
  if (status.state === "sold-out") return "sold out";
  return "";
}

interface PublicEventDetail {
  id: string;
  title: string;
  description: string;
  eventType: string;
  flyerUrl?: string;
  location?: {
    streetAddress: string;
    city: string;
    stateCountry: string;
    isVirtual: boolean;
  };
  schedule?: {
    startDate: string;
    endDate: string;
    type: string;
  };
  tiers?: TicketTier[];
  ticketSalesStart?: string;
  ticketSalesEnd?: string;
  organizer?: {
    name?: string;
    email?: string;
  };
}

export const AttendeeEventDetailPage: React.FC = () => {
  const { eventId } = useParams<{ eventId: string }>();
  const navigate = useNavigate();

  const [event, setEvent] = useState<PublicEventDetail | null>(null);
  const [allEvents, setAllEvents] = useState<PublicEventDetail[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedTierId, setSelectedTierId] = useState<string | null>(null);
  const [quantity] = useState(1);
  const [isReserving, setIsReserving] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Toast state for sleek non-blocking error feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showErrorToast = (msg: string) => {
    setToastMessage(msg);
  };

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 5000);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    if (!eventId) return;
    let cancelled = false;

    const fetchEventDetails = async () => {
      try {
        setIsLoading(true);
        setError(null);

        const [eventRes, listRes] = await Promise.all([
          apiClient.get(`/events/${eventId}`),
          apiClient.get("/events").catch(() => ({ data: [] })),
        ]);

        if (cancelled) return;

        const formattedEvent = normalizeBackendEvent(
          eventRes.data?.data || eventRes.data?.event || eventRes.data,
        );
        setEvent(formattedEvent);

        if (formattedEvent.tiers?.length > 0) {
          // Prefer a tier that can be bought right now (e.g. skip an ended early-bird).
          const buyable = formattedEvent.tiers.find(
            (t: TicketTier) => getTierSaleStatus(t, formattedEvent).state === "on-sale",
          );
          setSelectedTierId((buyable || formattedEvent.tiers[0]).id);
        } else {
          setSelectedTierId(null);
        }

        const rawList =
          listRes.data?.events || listRes.data?.data || listRes.data || [];
        if (Array.isArray(rawList)) {
          setAllEvents(rawList.map(normalizeBackendEvent));
        }
      } catch (err) {
        if (cancelled) return;
        console.error("Failed to fetch event details:", err);
        setError("Could not load event information.");
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    fetchEventDetails();
    return () => {
      cancelled = true;
    };
  }, [eventId]);

  const similarEvents = useMemo(() => {
    if (!event) return [];
    const currentCity = event.location?.city?.toLowerCase() || "";
    const currentType = event.eventType?.toLowerCase() || "";

    return allEvents
      .filter((item) => item.id !== event.id)
      .map((item) => {
        let score = 0;
        if (currentType && item.eventType?.toLowerCase() === currentType) {
          score += 2;
        }
        if (currentCity && item.location?.city?.toLowerCase() === currentCity) {
          score += 1;
        }
        return { item, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 8)
      .map(({ item }) => item);
  }, [event, allEvents]);

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleStartReservation = async () => {
    if (!selectedTierId || !eventId) return;

    try {
      setIsReserving(true);
      setToastMessage(null);

      const response = await apiClient.post("/reservations", {
        eventId,
        items: [
          {
            ticketTierId: selectedTierId,
            quantity,
          },
        ],
      });

      const payload = response.data?.data || response.data;
      const reservationId =
        payload?.reservationId ||
        payload?.id ||
        payload?._id ||
        payload?.reservation?.id ||
        payload?.reservation?._id;

      if (!reservationId) {
        showErrorToast(
          "Reservation created, but no reservation ID was returned.",
        );
        return;
      }

      navigate(`/checkout?reservationId=${reservationId}`, {
        state: {
          reservation: payload,
          event,
        },
      });
    } catch (err: any) {
      console.error(
        "Failed to create reservation:",
        err?.response?.data || err,
      );
      // The API client puts the server's message (e.g. the free-ticket limit
      // per tier, sold out) on err.message.
      showErrorToast(
        err?.message ||
          "Tickets might be sold out or currently locked. Try again.",
      );
    } finally {
      setIsReserving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[70vh] text-neutral-400 text-xs font-semibold">
        Loading experience...
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] space-y-4 px-4 text-center">
        <p className="text-rose-500 text-sm font-bold">
          {error || "Event not found."}
        </p>
        <button
          type="button"
          onClick={() => navigate("/events")}
          className="rounded-full bg-white px-5 py-2.5 text-xs font-bold text-black hover:bg-neutral-200 transition-colors cursor-pointer"
        >
          Back to Explore
        </button>
      </div>
    );
  }

  const lowestPrice = event.tiers?.length
    ? Math.min(...event.tiers.map((t) => t.price))
    : 0;

  const selectedTier = event.tiers?.find((t) => t.id === selectedTierId);
  const selectedStatus = selectedTier ? getTierSaleStatus(selectedTier, event) : null;
  const canBuy = !selectedStatus || selectedStatus.state === "on-sale";
  const buyLabel =
    selectedStatus?.state === "upcoming"
      ? "Not on sale yet"
      : selectedStatus?.state === "ended"
      ? "Sales ended"
      : selectedStatus?.state === "sold-out"
      ? "Sold out"
      : "Buy Now";

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="max-w-6xl mx-auto px-4 py-5 sm:py-8 space-y-8 sm:space-y-12 pb-28 text-neutral-200 overflow-x-clip"
    >
      {/* Floating Error Toast */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: -16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.96 }}
            transition={{ duration: 0.2 }}
            className="fixed top-20 right-4 left-4 sm:left-auto sm:right-5 z-50 flex sm:max-w-sm items-start gap-3 rounded-2xl border border-rose-500/30 bg-neutral-950/95 px-4 py-3.5 text-xs text-neutral-100 shadow-2xl backdrop-blur-xl"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <div className="flex-1 leading-relaxed">{toastMessage}</div>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
              className="text-neutral-400 hover:text-white transition-colors cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="h-4 w-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Back Button */}
      <div>
        <button
          type="button"
          onClick={() => navigate("/events")}
          className="inline-flex items-center gap-2 rounded-xl border border-neutral-800 bg-neutral-900/60 px-3.5 py-2 text-xs font-semibold text-neutral-300 hover:border-neutral-700 hover:text-white transition-all cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back</span>
        </button>
      </div>

      {/* Main Immersive Layout Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-10 items-start">
        {/* Left Column: Flyer & Share Option */}
        <div className="lg:col-span-5 space-y-3.5 lg:sticky lg:top-24 min-w-0">
          <div className="aspect-[4/3] sm:aspect-[3/4] w-full overflow-hidden rounded-3xl border border-neutral-800/80 bg-neutral-950 shadow-2xl">
            {event.flyerUrl ? (
              <img
                src={event.flyerUrl}
                alt={event.title}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex items-center justify-center h-full text-neutral-600 text-xs">
                No Flyer
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleCopyLink}
            className="w-full flex items-center justify-center gap-2 rounded-2xl border border-neutral-800 bg-neutral-900/60 py-3 text-xs font-semibold text-neutral-300 hover:bg-neutral-800 transition-colors cursor-pointer"
          >
            {copiedLink ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            ) : (
              <Share2 className="h-4 w-4 text-neutral-400" />
            )}
            <span>
              {copiedLink ? "Link Copied to Clipboard" : "Share Event"}
            </span>
          </button>
        </div>

        {/* Right Column: Title, Metadata, Pricing Box, and Story */}
        <div className="lg:col-span-7 space-y-6 sm:space-y-8 min-w-0">
          {/* Header Title & Date / Venue */}
          <div className="space-y-3 border-b border-neutral-800/80 pb-5 sm:pb-6">
            <h1 className="font-serif text-2xl sm:text-4xl font-normal leading-[1.15] tracking-tight text-white break-words">
              {event.title}
            </h1>

            <div className="space-y-1.5 font-sans text-xs sm:text-sm font-normal tracking-wide">
              <div className="flex items-center gap-2 text-rose-500">
                <Calendar className="h-4 w-4 shrink-0" />
                <span>
                  {event.schedule?.startDate
                    ? new Date(event.schedule.startDate).toLocaleString(
                        "en-US",
                        {
                          weekday: "short",
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        },
                      )
                    : "Date TBA"}
                </span>
              </div>
              <div className="flex items-start gap-2 text-neutral-400">
                <MapPin className="h-4 w-4 shrink-0 mt-0.5" />
                <span className="break-words">
                  {event.location?.city || "Virtual Venue"}
                  {event.location?.streetAddress
                    ? `, ${event.location.streetAddress}`
                    : ""}
                </span>
              </div>
            </div>
          </div>

          {/* Buy Box Card */}
          <div className="rounded-3xl border border-neutral-800 bg-neutral-900/60 p-4 sm:p-6 backdrop-blur-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xl">
            <div className="shrink-0">
              <p className="text-xs text-neutral-400">Starting at</p>
              <p className="text-xl sm:text-2xl font-sans font-semibold tabular-nums text-white">
                ${lowestPrice.toFixed(2)}
              </p>
            </div>

            {/* Quick Tier Selector Dropdown */}
            <div className="w-full sm:flex-1 sm:max-w-xs min-w-0">
              <select
                value={selectedTierId || ""}
                onChange={(e) => setSelectedTierId(e.target.value)}
                className="w-full rounded-2xl border border-neutral-800 bg-neutral-950 px-3.5 py-3 text-xs font-medium text-white outline-none focus:border-neutral-600 cursor-pointer truncate"
              >
                {event.tiers?.map((tier) => {
                  const note = saleNote(getTierSaleStatus(tier, event));
                  return (
                    <option key={tier.id} value={tier.id}>
                      {tier.title} — ${tier.price} ({note || `${tier.quantity} left`})
                    </option>
                  );
                })}
              </select>
              {selectedStatus?.state === "upcoming" && (
                <p className="mt-1.5 text-[11px] text-amber-300">
                  Tickets go on sale {saleNote(selectedStatus).replace("on sale ", "")}.
                </p>
              )}
            </div>

            <button
              type="button"
              disabled={!selectedTierId || isReserving || !canBuy}
              onClick={handleStartReservation}
              className="w-full sm:w-auto shrink-0 rounded-2xl bg-cyan-500 px-6 py-3 text-xs font-semibold tracking-wide text-black hover:bg-cyan-400 transition-colors disabled:opacity-50 cursor-pointer shadow-lg shadow-cyan-500/20"
            >
              {isReserving ? "Locking..." : buyLabel}
            </button>
          </div>

          {/* About / Narrative Section */}
          <div className="space-y-3 pt-1">
            <h3 className="font-serif text-lg font-normal tracking-tight text-white">
              About
            </h3>
            <div className="text-xs sm:text-sm font-normal leading-relaxed tracking-wide text-neutral-300 space-y-4 whitespace-pre-line break-words">
              {event.description}
            </div>
          </div>

          {/* Detailed Event Specifications Footer */}
          <div className="space-y-3 pt-6 border-t border-neutral-800/80 text-xs">
            <h4 className="font-sans font-semibold text-neutral-400 uppercase tracking-wider text-[11px]">
              Event Details
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-neutral-400">
              <div>
                Category:{" "}
                <span className="text-white font-medium">
                  {event.eventType || "Experience"}
                </span>
              </div>
              <div>
                Schedule Format:{" "}
                <span className="text-white font-medium">
                  {event.schedule?.type || "One-time"}
                </span>
              </div>
              <div>
                Location Type:{" "}
                <span className="text-white font-medium">
                  {event.location?.isVirtual
                    ? "Virtual Stream"
                    : "Physical Venue"}
                </span>
              </div>
              <div>
                Organizer:{" "}
                <span className="text-white font-medium">
                  {event.organizer?.name || "Verified Creator"}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Similar Events Sideways Carousel */}
      {similarEvents.length > 0 && (
        <section className="space-y-4 pt-6 border-t border-neutral-800/80">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-serif text-xl sm:text-2xl font-normal tracking-tight text-white">
                Similar events
              </h2>
              <p className="text-xs text-neutral-400 mt-0.5">
                More scenes in {event.eventType || "this category"} and nearby
              </p>
            </div>
          </div>

          <div className="flex gap-4 overflow-x-auto pb-3 snap-x snap-mandatory [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {similarEvents.map((sim) => {
              const simPrice = sim.tiers?.length
                ? Math.min(...sim.tiers.map((t) => t.price))
                : 0;

              return (
                <div
                  key={sim.id}
                  onClick={() => navigate(`/events/${sim.id}`)}
                  className="group w-60 sm:w-64 shrink-0 snap-start rounded-2xl border border-neutral-800/80 bg-neutral-900/40 overflow-hidden hover:border-neutral-700 transition-all cursor-pointer"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-neutral-950">
                    {sim.flyerUrl ? (
                      <img
                        src={sim.flyerUrl}
                        alt={sim.title}
                        className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-neutral-600">
                        No Flyer
                      </div>
                    )}
                  </div>
                  <div className="p-3.5 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] text-neutral-400">
                      <span className="text-rose-400 font-semibold">
                        {sim.schedule?.startDate
                          ? new Date(sim.schedule.startDate).toLocaleDateString(
                              "en-US",
                              { month: "short", day: "numeric" },
                            )
                          : "TBA"}
                      </span>
                      <span className="truncate max-w-[110px]">
                        {sim.location?.city || "Location TBA"}
                      </span>
                    </div>
                    <h3 className="font-serif text-sm text-white truncate group-hover:text-amber-400 transition-colors">
                      {sim.title}
                    </h3>
                    <p className="font-sans text-xs font-semibold tabular-nums text-neutral-300">
                      ${simPrice.toFixed(2)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </motion.div>
  );
};

export default AttendeeEventDetailPage;
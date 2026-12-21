import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { QRCodeSVG } from "qrcode.react";
import {
  Ticket,
  Calendar,
  MapPin,
  QrCode,
  X,
  CheckCircle2,
  Clock,
  Sparkles,
  AlertCircle,
} from "lucide-react";
import { apiClient } from "../../../lib/api-client";

interface PurchasedTicket {
  id: string;
  ticketCode: string;
  qrPayload: string;
  tierName: string;
  status: "VALID" | "USED" | "CHECKED_IN" | "EXPIRED" | "CANCELLED" | string;
  checkedInAt?: string | null;
  eventId: string;
  eventTitle: string;
  flyerUrl?: string;
  startDate?: string;
  locationLabel: string;
}

export const YourTicketsPage: React.FC = () => {
  const navigate = useNavigate();

  const [tickets, setTickets] = useState<PurchasedTicket[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"upcoming" | "past">("upcoming");
  const [selectedTicket, setSelectedTicket] = useState<PurchasedTicket | null>(
    null,
  );

  const normalizeTicket = (raw: any, index: number): PurchasedTicket => {
    const evt = raw?.event || {};
    const tier = raw?.ticketTier || raw?.tier || {};

    const city = evt?.city || evt?.location?.city || raw?.city;
    const venue =
      evt?.venue ||
      evt?.location?.streetAddress ||
      evt?.address ||
      raw?.venue;

    const locationLabel = city
      ? venue
        ? `${city}, ${venue}`
        : city
      : evt?.isVirtual || evt?.location?.isVirtual
        ? "Virtual Event"
        : "Venue TBA";

    const id = raw?.id || raw?._id || `ticket-${index}`;
    const ticketCode =
      raw?.ticketCode ||
      raw?.code ||
      `RNV-${String(id).slice(0, 6).toUpperCase()}`;

    return {
      id,
      ticketCode,
      qrPayload: raw?.qrPayload || raw?.qrCode || raw?.token || ticketCode,
      tierName:
        raw?.tierName ||
        tier?.name ||
        tier?.title ||
        raw?.name ||
        "General Admission",
      status: (raw?.status || "VALID").toUpperCase(),
      checkedInAt: raw?.checkedInAt || null,
      eventId: raw?.eventId || evt?.id || evt?._id || "",
      eventTitle: raw?.eventTitle || evt?.title || "Event Experience",
      flyerUrl: raw?.flyerUrl || evt?.bannerUrl || evt?.flyerUrl,
      startDate:
        raw?.startDate ||
        evt?.startDate ||
        evt?.schedule?.startDate ||
        evt?.date,
      locationLabel,
    };
  };

  useEffect(() => {
    const fetchMyTickets = async () => {
      try {
        setIsLoading(true);
        setError(null);

        const res = await apiClient.get("/tickets/me");
        const rawList =
          res.data?.data?.tickets ||
          res.data?.data ||
          res.data?.tickets ||
          res.data ||
          [];

        const normalized = Array.isArray(rawList)
          ? rawList.map(normalizeTicket)
          : [];

        setTickets(normalized);
      } catch (err: any) {
        console.error("Failed to fetch user tickets:", err?.response?.data || err);
        setError(
          err?.response?.data?.message || "Could not load your tickets.",
        );
      } finally {
        setIsLoading(false);
      }
    };

    fetchMyTickets();
  }, []);

  const filteredTickets = useMemo(() => {
    const now = Date.now();
    return tickets.filter((t) => {
      const eventTime = t.startDate ? new Date(t.startDate).getTime() : NaN;
      const isUsedOrPast =
        t.status === "USED" ||
        t.status === "CHECKED_IN" ||
        t.status === "EXPIRED" ||
        (!Number.isNaN(eventTime) && eventTime < now - 6 * 60 * 60 * 1000);

      return activeTab === "past" ? isUsedOrPast : !isUsedOrPast;
    });
  }, [tickets, activeTab]);

  if (isLoading) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center text-xs font-semibold text-neutral-400">
        Loading your passes...
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="max-w-4xl mx-auto px-4 py-8 pb-32 space-y-8 text-neutral-200"
    >
      {/* Header & Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-800/80 pb-6">
        <div>
          <h1 className="font-serif text-3xl font-normal tracking-tight text-white">
            My Tickets
          </h1>
          <p className="text-xs text-neutral-400 mt-1">
            Tap any pass to reveal your scannable entry QR code.
          </p>
        </div>

        <div className="inline-flex rounded-2xl border border-neutral-800 bg-neutral-900/70 p-1">
          <button
            type="button"
            onClick={() => setActiveTab("upcoming")}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition-all cursor-pointer ${
              activeTab === "upcoming"
                ? "bg-gradient-to-r from-[#E8202A] to-[#c9151f] text-white"
                : "text-neutral-400 hover:text-white"
            }`}
          >
            Upcoming
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("past")}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition-all cursor-pointer ${
              activeTab === "past"
                ? "bg-gradient-to-r from-[#E8202A] to-[#c9151f] text-white"
                : "text-neutral-400 hover:text-white"
            }`}
          >
            Past / Used
          </button>
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-rose-500/30 bg-rose-950/40 p-4 text-xs text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {/* Empty State */}
      {!error && filteredTickets.length === 0 ? (
        <div className="rounded-3xl border border-neutral-800/80 bg-neutral-900/40 p-12 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-neutral-800 bg-neutral-950 text-neutral-400">
            <Ticket className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <h2 className="text-sm font-bold text-white">
              {activeTab === "upcoming"
                ? "No active passes yet"
                : "No past tickets"}
            </h2>
            <p className="text-xs text-neutral-400 max-w-xs mx-auto">
              {activeTab === "upcoming"
                ? "Once you reserve and confirm a pass, it will appear here ready for entry."
                : "Your checked-in and past event passes will show up here."}
            </p>
          </div>
          {activeTab === "upcoming" && (
            <button
              type="button"
              onClick={() => navigate("/events")}
              className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#E8202A] to-[#c9151f] px-5 py-2.5 text-xs font-bold text-white hover:brightness-110 transition-all cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Explore Events</span>
            </button>
          )}
        </div>
      ) : (
        /* Tickets List */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredTickets.map((ticket) => {
            const isValid = ticket.status === "VALID";
            return (
              <motion.div
                key={ticket.id}
                whileHover={{ y: -2 }}
                onClick={() => setSelectedTicket(ticket)}
                className="group relative overflow-hidden rounded-3xl border border-neutral-800 bg-neutral-900/60 p-5 flex flex-col justify-between gap-5 hover:border-neutral-700 transition-all cursor-pointer"
              >
                {/* Top: Flyer + Event Info */}
                <div className="flex gap-4 items-center">
                  <div className="h-20 w-16 shrink-0 overflow-hidden rounded-2xl border border-neutral-800 bg-neutral-950">
                    {ticket.flyerUrl ? (
                      <img
                        src={ticket.flyerUrl}
                        alt={ticket.eventTitle}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[10px] text-neutral-600">
                        Pass
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center rounded-full border border-cyan-500/30 bg-cyan-950/40 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                        {ticket.tierName}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider ${
                          isValid ? "text-emerald-400" : "text-neutral-500"
                        }`}
                      >
                        {isValid ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : (
                          <Clock className="h-3 w-3" />
                        )}
                        {ticket.status}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-white truncate">
                      {ticket.eventTitle}
                    </h3>

                    <div className="flex items-center gap-1.5 text-xs text-neutral-400">
                      <Calendar className="h-3.5 w-3.5 text-rose-400 shrink-0" />
                      <span className="truncate">
                        {ticket.startDate
                          ? new Date(ticket.startDate).toLocaleString("en-US", {
                              weekday: "short",
                              month: "short",
                              day: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })
                          : "Date TBA"}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 text-xs text-neutral-400">
                      <MapPin className="h-3.5 w-3.5 text-neutral-500 shrink-0" />
                      <span className="truncate">{ticket.locationLabel}</span>
                    </div>
                  </div>
                </div>

                {/* Perforated Divider + Mini QR Preview */}
                <div className="border-t border-dashed border-neutral-800 pt-4 flex items-center justify-between">
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-neutral-500">
                      Pass Code
                    </p>
                    <p className="font-mono text-xs font-bold text-white">
                      {ticket.ticketCode}
                    </p>
                  </div>

                  <div className="flex items-center gap-2.5 rounded-2xl bg-white p-2 shadow-md">
                    <QRCodeSVG value={ticket.qrPayload} size={44} />
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Fullscreen Gate Check-In QR Modal */}
      <AnimatePresence>
        {selectedTicket && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedTicket(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4 backdrop-blur-md"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-sm rounded-3xl border border-neutral-800 bg-neutral-950 p-6 text-center space-y-6 shadow-2xl"
            >
              <button
                type="button"
                onClick={() => setSelectedTicket(null)}
                className="absolute top-4 right-4 rounded-full border border-neutral-800 bg-neutral-900 p-2 text-neutral-400 hover:text-white transition-colors cursor-pointer"
                aria-label="Close pass modal"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="space-y-1 pt-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/30 bg-cyan-950/40 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                  <QrCode className="h-3 w-3" />
                  {selectedTicket.tierName}
                </span>
                <h2 className="text-lg font-bold text-white pt-1">
                  {selectedTicket.eventTitle}
                </h2>
                <p className="text-xs text-neutral-400">
                  {selectedTicket.locationLabel}
                </p>
              </div>

              {/* High-Contrast Scannable QR Box */}
              <div className="mx-auto inline-flex flex-col items-center justify-center rounded-3xl bg-white p-5 shadow-xl">
                <QRCodeSVG
                  value={selectedTicket.qrPayload}
                  size={210}
                  level="M"
                />
              </div>

              <div className="space-y-1 border-t border-neutral-800/80 pt-4">
                <p className="text-[10px] uppercase tracking-widest text-neutral-500">
                  Entry Code
                </p>
                <p className="font-mono text-base font-extrabold tracking-wider text-white">
                  {selectedTicket.ticketCode}
                </p>
                <p className="text-[11px] text-neutral-400 pt-1">
                  Present this code at the door for check-in
                </p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

export default YourTicketsPage;
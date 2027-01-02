import React, { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { QRCodeSVG } from "qrcode.react";
import { ChevronLeft, ChevronRight, CloudOff, Gift, RefreshCw, RotateCcw, Send, ShieldCheck, Sun, X } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import TransferTicketModal from "@/features/launch/TransferTicketModal";
import RefundTicketModal from "@/features/launch/RefundTicketModal";
import MapsMenu from "@/components/ui/MapsMenu";
import AppleWalletButton from "@/components/ui/AppleWalletButton";
import { appleWalletUrl } from "@/features/guest/api";
import { isTicketPast, useMyTickets, type WalletTicket } from "../hooks/useMyTickets";
import { useCatalog } from "../hooks/useCatalog";
import { useSavedEvents } from "../lib/saved";
import { isEventOver } from "../utils/publicEvents";
import { useAuth } from "@/context/AuthContext";
import PosterCard from "../components/ui/PosterCard";
import CalendarMenu from "../components/ui/CalendarMenu";

interface EventGroup {
  eventId: string;
  title: string;
  flyerUrl?: string;
  start: Date | null;
  place: string;
  tickets: WalletTicket[];
}

const placeOf = (t: WalletTicket) =>
  t.isVirtual || /^online$/i.test(t.city || "") ? "Online event" : [t.address, t.city].filter(Boolean).join(", ") || "Venue TBA";

function groupByEvent(tickets: WalletTicket[]): EventGroup[] {
  const map = new Map<string, EventGroup>();
  tickets.forEach((t) => {
    const key = t.eventId || t.eventTitle;
    let g = map.get(key);
    if (!g) {
      const start = t.startDate ? new Date(t.startDate) : null;
      g = { eventId: t.eventId, title: t.eventTitle, flyerUrl: t.flyerUrl, start: start && !Number.isNaN(start.getTime()) ? start : null, place: placeOf(t), tickets: [] };
      map.set(key, g);
    }
    g.tickets.push(t);
  });
  return [...map.values()];
}

function countdown(start: Date | null, now = new Date()) {
  if (!start) return "Date TBA";
  const ms = start.getTime() - now.getTime();
  if (ms <= 0) return "Happening now";
  const days = Math.floor(ms / 86_400_000);
  if (days >= 2) return `In ${days} days`;
  if (days === 1) return "Tomorrow";
  const hours = Math.floor(ms / 3_600_000);
  return hours >= 1 ? `In ${hours} ${hours === 1 ? "hour" : "hours"}` : "Starting soon";
}

const tierSummary = (tickets: WalletTicket[]) => {
  const counts = new Map<string, number>();
  tickets.forEach((t) => counts.set(t.tierName, (counts.get(t.tierName) || 0) + 1));
  return [...counts.entries()].map(([name, n]) => `${n}× ${name}`).join(" · ");
};

/* ---------- Full-screen pass ---------- */

const PassViewer: React.FC<{ group: EventGroup; startIndex: number; onClose: () => void; offline?: boolean }> = ({ group, startIndex, onClose, offline }) => {
  const [i, setI] = useState(startIndex);
  const [sending, setSending] = useState(false);
  const [refunding, setRefunding] = useState(false);
  const [sent, setSent] = useState(false);
  const queryClient = useQueryClient();
  const ticket = group.tickets[i];
  const total = group.tickets.length;
  const go = useCallback((d: number) => setI((x) => (x + d + total) % total), [total]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (sending) return;
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight" && total > 1) go(1);
      if (e.key === "ArrowLeft" && total > 1) go(-1);
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [go, onClose, total, sending]);

  const stamp = ticket.state === "checked-in" ? "Checked in" : ticket.state === "refunded" ? "Refunded" : null;

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={`Ticket for ${group.title}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-[60] flex flex-col items-center justify-center overflow-y-auto bg-black/90 px-4 py-8 backdrop-blur-md"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="absolute right-4 top-4 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
      >
        <X className="h-5 w-5" />
      </button>

      <motion.div
        key={ticket.id}
        initial={{ y: 16, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.25 }}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-sm overflow-hidden bg-[#f4efe6] text-black shadow-2xl"
      >
        <div className="relative h-28 overflow-hidden">
          {group.flyerUrl && <img src={group.flyerUrl} alt="" className="h-full w-full object-cover" />}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-black/10" />
          <div className="absolute inset-x-5 bottom-3 text-white">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-white/70">{countdown(group.start)}</p>
            <h2 className="mt-1 line-clamp-2 font-serif text-2xl leading-tight">{group.title}</h2>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 px-5 pt-4 text-[12px]">
          <div>
            <p className="font-bold uppercase tracking-[0.16em] text-black/45">Date</p>
            <p className="mt-0.5 font-semibold">
              {group.start ? group.start.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" }) : "TBA"}
            </p>
          </div>
          <div>
            <p className="font-bold uppercase tracking-[0.16em] text-black/45">Time</p>
            <p className="mt-0.5 font-semibold">
              {group.start ? group.start.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }) : "TBA"}
            </p>
          </div>
          <div className="col-span-2">
            <p className="font-bold uppercase tracking-[0.16em] text-black/45">Venue</p>
            <p className="mt-0.5 font-semibold">{group.place}</p>
          </div>
        </div>

        <div className="relative mt-5 border-t-2 border-dashed border-black/20 px-5 pb-6 pt-6">
          <span aria-hidden="true" className="absolute -left-3 -top-3 h-6 w-6 rounded-full bg-black" />
          <span aria-hidden="true" className="absolute -right-3 -top-3 h-6 w-6 rounded-full bg-black" />

          <div className="relative mx-auto w-fit bg-white p-3">
            <QRCodeSVG value={ticket.qrPayload || ticket.ticketCode} size={208} level="M" className={stamp ? "opacity-25" : ""} />
            {stamp && (
              <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-12 whitespace-nowrap border-[3px] border-[#E8202A] bg-white/80 px-3 py-1 font-serif text-2xl uppercase text-[#E8202A]">
                {stamp}
              </span>
            )}
          </div>

          <div className="mt-4 text-center">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-[#E8202A]">{ticket.tierName}</p>
            {ticket.received && (
              <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-black/55">
                <Gift className="h-3 w-3" /> Sent to you
              </p>
            )}
            <p className="mt-1 font-mono text-lg font-bold tracking-[0.12em]">{ticket.ticketCode}</p>
            {ticket.state === "checked-in" && ticket.checkedInAt ? (
              <p className="mt-1 text-[12px] text-black/60">
                Checked in{" "}
                {new Date(ticket.checkedInAt).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
              </p>
            ) : ticket.state === "ready" ? (
              <>
                <p className="mt-1 text-[12px] text-black/60">Show this at the door. Staff can also type the code.</p>
                {ticket.canRefund && ticket.refundableUntil && (
                  <p className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800">
                    <ShieldCheck className="h-3 w-3" /> Refundable until{" "}
                    {new Date(ticket.refundableUntil).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
                  </p>
                )}
              </>
            ) : (
              <p className="mt-1 text-[12px] text-black/60">
                {ticket.refundedAt
                  ? `You refunded this ticket${typeof ticket.refundAmount === "number" ? ` ($${ticket.refundAmount.toFixed(2)} back to your card)` : ""}. It can't be used.`
                  : "This ticket was refunded and can't be used."}
              </p>
            )}
          </div>
        </div>
      </motion.div>

      <div onClick={(e) => e.stopPropagation()} className="mt-5 flex items-center gap-4 text-white">
        {total > 1 && (
          <button type="button" onClick={() => go(-1)} aria-label="Previous ticket" className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white/10 hover:bg-white/20">
            <ChevronLeft className="h-5 w-5" />
          </button>
        )}
        <p className="text-[13px] font-semibold tabular-nums text-neutral-300">
          {total > 1 ? `Ticket ${i + 1} of ${total}` : "1 ticket"}
        </p>
        {total > 1 && (
          <button type="button" onClick={() => go(1)} aria-label="Next ticket" className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white/10 hover:bg-white/20">
            <ChevronRight className="h-5 w-5" />
          </button>
        )}
      </div>
      {ticket.state === "ready" && group.start && (
        <div onClick={(e) => e.stopPropagation()} className="mt-4 flex flex-wrap justify-center gap-2">
          <CalendarMenu
            id={group.eventId || group.title}
            title={group.title}
            start={group.start}
            location={group.place}
            url={group.eventId ? `${window.location.origin}/events/${group.eventId}` : undefined}
          />
          {!/^online event$|venue tba/i.test(group.place) && (
            <MapsMenu place={{ query: group.place, lat: ticket.latitude, lng: ticket.longitude }} mode="directions" />
          )}
          {ticket.accessToken && (
            <AppleWalletButton compact href={appleWalletUrl({ accessToken: ticket.accessToken, ticketId: ticket.id })} />
          )}
          {ticket.canTransfer && !offline && (
            <button
              type="button"
              onClick={() => setSending(true)}
              className="inline-flex cursor-pointer items-center gap-2 border border-white/15 bg-white/5 px-4 py-2.5 text-[12px] font-bold uppercase tracking-[0.12em] text-white transition hover:border-white/40"
            >
              <Send className="h-3.5 w-3.5" /> Send to a friend
            </button>
          )}
          {ticket.canRefund && !offline && (
            <button
              type="button"
              onClick={() => setRefunding(true)}
              className="inline-flex cursor-pointer items-center gap-2 border border-white/15 bg-white/5 px-4 py-2.5 text-[12px] font-bold uppercase tracking-[0.12em] text-white transition hover:border-white/40"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Refund ticket
            </button>
          )}
        </div>
      )}
      <div onClick={(e) => e.stopPropagation()}>
        <TransferTicketModal
          open={sending}
          onClose={() => {
            setSending(false);
            if (sent) onClose();
          }}
          onDone={() => {
            setSent(true);
            queryClient.invalidateQueries({ queryKey: ["my-tickets"] });
          }}
          ticket={ticket}
          eventTitle={group.title}
        />
        <RefundTicketModal
          open={refunding}
          onClose={() => setRefunding(false)}
          onDone={() => queryClient.invalidateQueries({ queryKey: ["my-tickets"] })}
          ticket={ticket}
          eventTitle={group.title}
        />
      </div>
      {ticket.state === "ready" && (
        <p className="mt-3 inline-flex items-center gap-1.5 text-[12px] text-neutral-500">
          <Sun className="h-3.5 w-3.5" /> Turn your screen brightness up for faster scanning
        </p>
      )}
    </motion.div>
  );
};

/* ---------- Page ---------- */

export const YourTicketsPage: React.FC = () => {
  const { data: tickets = [], isLoading, isError, refetch, isFetching, offlineSince } = useMyTickets();
  const { events: catalog } = useCatalog();
  const { user } = useAuth();
  const { saved, toggle } = useSavedEvents(user?.id ? String(user.id) : undefined);
  const [tab, setTab] = useState<"upcoming" | "past" | "saved">("upcoming");
  const [open, setOpen] = useState<{ group: EventGroup; index: number } | null>(null);

  const { upcoming, past } = useMemo(() => {
    const now = Date.now();
    const up = groupByEvent(tickets.filter((t) => !isTicketPast(t, now))).sort(
      (a, b) => (a.start?.getTime() ?? Infinity) - (b.start?.getTime() ?? Infinity),
    );
    const done = groupByEvent(tickets.filter((t) => isTicketPast(t, now))).sort(
      (a, b) => (b.start?.getTime() ?? 0) - (a.start?.getTime() ?? 0),
    );
    return { upcoming: up, past: done };
  }, [tickets]);

  const groups = tab === "upcoming" ? upcoming : past;

  // Saved events, refreshed from the live catalog when it has them; finished ones drop to the end.
  const savedEvents = useMemo(() => {
    const live = new Map(catalog.map((e) => [e.id, e]));
    const list = saved.map((e) => live.get(e.id) || e);
    return [...list.filter((e) => !isEventOver(e)), ...list.filter((e) => isEventOver(e))];
  }, [saved, catalog]);
  const clearFinished = () => savedEvents.filter((e) => isEventOver(e)).forEach((e) => toggle(e));
  const picks = catalog.slice(0, 4);

  return (
    <div className="mx-auto max-w-5xl px-4 pb-16 pt-10 sm:px-6">
      <h1 className="font-serif text-5xl leading-none text-white sm:text-7xl">Your tickets</h1>
      <p className="mt-3 text-sm text-neutral-400">
        {isLoading
          ? "Fetching your wallet…"
          : upcoming.length
            ? `${upcoming.length} upcoming ${upcoming.length === 1 ? "event" : "events"}. Tap one to open your pass.`
            : "Everything you book lands here, ready for the door."}
      </p>

      <div role="tablist" aria-label="Ticket groups" className="mt-8 flex gap-8 border-b border-white/10">
        {(
          [
            ["upcoming", "Upcoming", upcoming.length],
            ["past", "Past", past.length],
            ["saved", "Saved", saved.length],
          ] as const
        ).map(([id, label, n]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`relative cursor-pointer pb-3 text-[14px] font-semibold transition ${
              tab === id ? "text-white after:absolute after:inset-x-0 after:-bottom-px after:h-[2px] after:bg-[#E8202A]" : "text-neutral-500 hover:text-white"
            }`}
          >
            {label} <span className="ml-1 text-neutral-500 tabular-nums">{n}</span>
          </button>
        ))}
      </div>

      {offlineSince && (
        <p role="status" className="mt-6 flex items-start gap-2.5 border border-amber-300/30 bg-amber-300/[0.06] px-4 py-3 text-[13px] text-neutral-200">
          <CloudOff className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
          <span>
            You're offline. These are the tickets saved on this phone from{" "}
            {new Date(offlineSince).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}. They
            still scan at the door.
          </span>
        </p>
      )}

      <div className="mt-8">
        {tab === "saved" ? (
          savedEvents.length === 0 ? (
            <div className="border border-dashed border-white/15 px-6 py-14 text-center">
              <p className="font-serif text-4xl text-white">Nothing saved yet.</p>
              <p className="mt-2 text-sm text-neutral-400">Tap the heart on any event to keep it here for later.</p>
              <Link
                to="/events"
                className="mt-6 inline-block bg-[#E8202A] px-6 py-3.5 text-[13px] font-bold text-white transition hover:bg-[#ff2f39]"
              >
                Browse events
              </Link>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4">
                {savedEvents.map((e) => (
                  <PosterCard key={e.id} event={e} className={isEventOver(e) ? "opacity-50" : ""} />
                ))}
              </div>
              {savedEvents.some((e) => isEventOver(e)) && (
                <button
                  type="button"
                  onClick={clearFinished}
                  className="mt-8 cursor-pointer text-[13px] font-semibold text-neutral-400 underline-offset-4 hover:text-white hover:underline"
                >
                  Clear events that have finished
                </button>
              )}
            </>
          )
        ) : isLoading ? (
          <div className="space-y-4">
            {[0, 1].map((i) => (
              <div key={i} className="h-40 animate-pulse bg-neutral-900" />
            ))}
          </div>
        ) : isError ? (
          <div className="border border-white/10 p-8 text-center">
            <p className="font-serif text-2xl text-white">We couldn't open your wallet.</p>
            <button
              type="button"
              onClick={() => refetch()}
              disabled={isFetching}
              className="mt-5 inline-flex cursor-pointer items-center gap-2 bg-white px-5 py-3 text-[13px] font-bold text-black transition hover:bg-[#E8202A] hover:text-white disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} /> Try again
            </button>
          </div>
        ) : groups.length === 0 ? (
          tab === "upcoming" ? (
            <div>
              <div className="border border-dashed border-white/15 px-6 py-14 text-center">
                <p className="font-serif text-4xl text-white">No plans yet.</p>
                <p className="mt-2 text-sm text-neutral-400">Your next night out is a couple of taps away.</p>
                <Link
                  to="/events"
                  className="mt-6 inline-block bg-[#E8202A] px-6 py-3.5 text-[13px] font-bold text-white transition hover:bg-[#ff2f39]"
                >
                  Find something to do
                </Link>
              </div>
              {picks.length > 0 && (
                <div className="mt-14">
                  <p className="mb-5 text-[11px] font-bold uppercase tracking-[0.22em] text-[#E8202A]">Coming up soon</p>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4">
                    {picks.map((e) => (
                      <PosterCard key={e.id} event={e} />
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <p className="py-14 text-center text-sm text-neutral-500">Events you've been to will show up here.</p>
          )
        ) : (
          <ul className="space-y-4">
            {groups.map((g) => {
              const ready = g.tickets.filter((t) => t.state === "ready").length;
              return (
                <li key={g.eventId || g.title}>
                  <button
                    type="button"
                    onClick={() => setOpen({ group: g, index: 0 })}
                    className={`group grid w-full cursor-pointer grid-cols-[88px_1fr] overflow-hidden border border-white/10 bg-white/[0.03] text-left transition hover:border-white/40 sm:grid-cols-[150px_1fr_auto] ${
                      tab === "past" ? "opacity-70 hover:opacity-100" : ""
                    }`}
                  >
                    <div className="relative min-h-[132px] bg-neutral-900">
                      {g.flyerUrl && <img src={g.flyerUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />}
                    </div>
                    <div className="min-w-0 p-4 sm:p-5">
                      <p className={`text-[11px] font-bold uppercase tracking-[0.2em] ${tab === "upcoming" ? "text-[#ff4d55]" : "text-neutral-500"}`}>
                        {tab === "upcoming" ? countdown(g.start) : g.start ? g.start.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "Past"}
                      </p>
                      <h2 className="mt-1.5 line-clamp-2 font-serif text-2xl leading-tight text-white">{g.title}</h2>
                      <p className="mt-1.5 truncate text-[13px] text-neutral-400">
                        {g.start ? `${g.start.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })} · ${g.start.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })} · ` : ""}
                        {g.place}
                      </p>
                      <p className="mt-2 truncate text-[12px] text-neutral-500">{tierSummary(g.tickets)}</p>
                    </div>
                    <div className="relative col-span-2 flex items-center justify-between gap-3 border-t border-dashed border-white/15 px-4 py-3 sm:col-span-1 sm:min-w-[140px] sm:flex-col sm:justify-center sm:border-l sm:border-t-0 sm:px-5">
                      <span className="text-center">
                        <span className="block font-serif text-4xl leading-none text-white">{g.tickets.length}</span>
                        <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-neutral-500">
                          {g.tickets.length === 1 ? "Ticket" : "Tickets"}
                        </span>
                      </span>
                      <span className="text-[12px] font-bold text-white underline decoration-white/30 underline-offset-4 group-hover:decoration-[#E8202A]">
                        {ready ? "Show pass" : "View"}
                      </span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {createPortal(
        <AnimatePresence>
          {open && <PassViewer group={open.group} startIndex={open.index} offline={Boolean(offlineSince)} onClose={() => setOpen(null)} />}
        </AnimatePresence>,
        document.body,
      )}
    </div>
  );
};

export default YourTicketsPage;

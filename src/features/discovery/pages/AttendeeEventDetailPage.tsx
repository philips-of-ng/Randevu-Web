import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, ArrowLeft, ArrowRight, Check, Minus, Plus, Share2, X } from "lucide-react";
import { apiClient } from "../../../lib/api-client";
import { getTierSaleStatus, normalizeBackendEvent, type SaleStatus } from "../utils/normalizeEvent";
import { formatEventPlace, formatMoney, formatPriceFrom, getEventEnd, getEventStart, relativeDayLabel } from "../utils/publicEvents";
import { useCatalog } from "../hooks/useCatalog";
import MapsMenu from "@/components/ui/MapsMenu";
import Avatar from "@/components/ui/Avatar";
import SocialLinks from "@/components/ui/SocialLinks";
import MessageHostButton from "@/features/messages/components/MessageHostButton";
import { responsiveImage } from "@/lib/images";
import CalendarMenu from "../components/ui/CalendarMenu";
import SaveButton from "../components/ui/SaveButton";
import PosterCard from "../components/ui/PosterCard";
import Rail from "../components/ui/Rail";
import HostBadge from "@/components/ui/HostBadge";
import EventCommunity from "@/features/launch/EventCommunity";

interface Tier {
  id: string;
  title: string;
  price: number;
  quantity: number;
  benefits: string[];
  description?: string;
  maxPerOrder?: number;
  salesStart?: string;
  salesEnd?: string;
  regularPrice?: number;
  priceLabel?: string | null;
  priceEndsAt?: string | null;
  priceRemaining?: number | null;
  nextPrice?: number | null;
}

/**
 * What `n` tickets of a tier cost right now. An early bird capped by tickets sold only covers
 * what's left of it; the rest are at the next price (the server prices it the same way).
 */
const tierCost = (tier: Tier, n: number) => {
  if (n <= 0) return 0;
  if (tier.priceLabel && typeof tier.priceRemaining === "number" && tier.nextPrice !== null && tier.nextPrice !== undefined && n > tier.priceRemaining) {
    return tier.priceRemaining * tier.price + (n - tier.priceRemaining) * tier.nextPrice;
  }
  return n * tier.price;
};

const endsLabel = (iso: string) => {
  const d = new Date(iso);
  const days = (d.getTime() - Date.now()) / 86400000;
  if (days < 1) return `until ${d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}`;
  return `until ${d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}`;
};

/** The API allows up to 10 per tier per reservation, and the tier's own per-order cap. */
const maxFor = (tier: Tier) => Math.max(0, Math.min(tier.maxPerOrder ?? 5, tier.quantity, 10));

const fmtDay = (d: Date) =>
  d.toLocaleDateString(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
const fmtTime = (d: Date) => d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });

function statusLine(status: SaleStatus, tier: Tier) {
  if (status.state === "sold-out") return { text: "Sold out", tone: "text-neutral-500" };
  if (status.state === "ended") return { text: "Sales ended", tone: "text-neutral-500" };
  if (status.state === "upcoming" && status.opensAt) {
    return {
      text: `On sale ${status.opensAt.toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}`,
      tone: "text-amber-300",
    };
  }
  if (tier.quantity > 0 && tier.quantity <= 20) return { text: `Only ${tier.quantity} left`, tone: "text-[#ff4d55]" };
  return { text: "Available", tone: "text-emerald-400" };
}

export const AttendeeEventDetailPage: React.FC = () => {
  const { eventId } = useParams<{ eventId: string }>();
  const navigate = useNavigate();
  const { events: catalog } = useCatalog();

  const {
    data: event,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["event", eventId],
    enabled: Boolean(eventId),
    queryFn: async () => {
      const res = await apiClient.get(`/events/${encodeURIComponent(eventId!)}`);
      return normalizeBackendEvent(res.data?.data || res.data?.event || res.data);
    },
  });

  // Page view for the organizer's dashboard. Fire and forget; the API dedupes per visitor per day.
  useEffect(() => {
    if (!eventId) return;
    apiClient.post(`/events/${encodeURIComponent(eventId)}/view`).catch(() => {});
  }, [eventId]);

  const [qty, setQty] = useState<Record<string, number>>({});
  const [reserving, setReserving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shared, setShared] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [zoom, setZoom] = useState(false);

  useEffect(() => {
    if (!zoom) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setZoom(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [zoom]);

  const tiers: Tier[] = event?.tiers || [];

  // Pre-select one ticket of the first tier on sale, so the buy bar is ready to go.
  useEffect(() => {
    if (!event) return;
    setQty(() => {
      const first = tiers.find((t) => getTierSaleStatus(t, event).state === "on-sale" && maxFor(t) > 0);
      return first ? { [first.id]: 1 } : {};
    });
    setError(null);
  }, [event?.id]);

  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => setError(null), 7000);
    return () => clearTimeout(t);
  }, [error]);

  const selection = tiers.filter((t) => (qty[t.id] || 0) > 0);
  const totalQty = selection.reduce((n, t) => n + qty[t.id], 0);
  const total = selection.reduce((sum, t) => sum + tierCost(t, qty[t.id]), 0);

  const similar = useMemo(() => {
    if (!event) return [];
    const type = event.eventType?.toLowerCase();
    const city = event.location?.city?.toLowerCase();
    return catalog
      .filter((e) => e.id !== event.id)
      .map((e) => ({
        e,
        score: (type && e.eventType?.toLowerCase() === type ? 2 : 0) + (city && e.location?.city?.toLowerCase() === city ? 1 : 0),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 8)
      .map(({ e }) => e);
  }, [catalog, event]);

  const setTierQty = (tier: Tier, next: number) =>
    setQty((q) => ({
      ...q,
      [tier.id]: Math.max(0, Math.min(maxFor(tier), next)),
    }));

  const handleShare = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: event?.title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setShared(true);
      setTimeout(() => setShared(false), 2000);
    } catch {
      /* share sheet dismissed */
    }
  };

  const handleReserve = async () => {
    if (!event || totalQty === 0 || reserving) return;
    setReserving(true);
    setError(null);
    try {
      const res = await apiClient.post("/reservations", {
        eventId: event.id,
        items: selection.map((t) => ({
          ticketTierId: t.id,
          quantity: qty[t.id],
        })),
      });
      const payload = res.data?.data || res.data;
      const reservationId = payload?.reservationId || payload?.id || payload?.reservation?.id;
      if (!reservationId) {
        setError("We couldn't hold those tickets. Please try again.");
        return;
      }
      navigate(`/checkout?reservationId=${encodeURIComponent(reservationId)}`, {
        state: { reservation: payload, event },
      });
    } catch (err) {
      // The API explains sold-out, sales windows and free-ticket limits in its message.
      setError(err instanceof Error && err.message ? err.message : "Those tickets couldn't be held. Try again.");
    } finally {
      setReserving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-10 sm:px-6 md:grid-cols-[minmax(0,420px)_1fr]">
        <div className="aspect-[4/5] animate-pulse bg-neutral-900" />
        <div className="space-y-4">
          <div className="h-4 w-32 animate-pulse bg-neutral-900" />
          <div className="h-14 w-full animate-pulse bg-neutral-900" />
          <div className="h-14 w-2/3 animate-pulse bg-neutral-900" />
        </div>
      </div>
    );
  }

  if (isError || !event) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-4 text-center">
        <p className="font-serif text-3xl text-white">This event has left the building.</p>
        <p className="mt-2 text-sm text-neutral-400">It may have been removed or the link is wrong.</p>
        <Link to="/events" className="mt-6 bg-white px-5 py-3 text-[13px] font-bold text-black transition hover:bg-[#E8202A] hover:text-white">
          Back to Discover
        </Link>
      </div>
    );
  }

  const start = getEventStart(event);
  const end = getEventEnd(event);
  const sameDay = start && end && start.toDateString() === end.toDateString();
  const venue = event.venue || "";
  const address = [event.address && event.address !== venue ? event.address : "", event.location?.city].filter(Boolean).join(", ");
  const isOnline = /^online$/i.test(event.location?.city || "") || event.location?.isVirtual;
  const mapsQuery = [venue, event.address, event.location?.city].filter(Boolean).join(", ");
  const place = { query: mapsQuery, lat: event.latitude, lng: event.longitude };
  const hostLink = event.host ? `/hosts/${encodeURIComponent(event.host.username || event.host.id)}` : "/events";
  const longDescription = (event.description || "").length > 600;
  const onSaleTiers = tiers.filter((t) => getTierSaleStatus(t, event).state === "on-sale");

  return (
    <div className="pb-40">
      {/* Header wash */}
      <div className="relative isolate overflow-hidden">
        <img
          src={responsiveImage(event.flyerUrl, 200, "200px").src}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 -z-10 h-full w-full scale-125 object-cover opacity-40 blur-3xl saturate-150"
        />
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-[#0b0b0c]/40 via-[#0b0b0c]/80 to-[#0b0b0c]" />

        <div className="mx-auto max-w-7xl px-4 pt-5 sm:px-6">
          <button
            type="button"
            onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/events"))}
            className="inline-flex cursor-pointer items-center gap-2 text-[13px] font-semibold text-neutral-300 transition hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" /> Back
          </button>
        </div>

        <div className="mx-auto grid max-w-7xl gap-10 px-4 pb-14 pt-6 sm:px-6 md:grid-cols-[minmax(0,420px)_1fr] lg:gap-16">
          <div className="md:sticky md:top-24 md:self-start">
            <motion.button
              type="button"
              onClick={() => setZoom(true)}
              aria-label="View the full flyer"
              initial={{ opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              whileHover={{ y: -4 }}
              className="mx-auto block w-[78%] max-w-[420px] cursor-zoom-in md:w-full"
            >
              <img
                {...responsiveImage(event.flyerUrl, 420, "(min-width: 768px) 420px, 78vw")}
                alt={`${event.title} flyer`}
                decoding="async"
                className="aspect-[4/5] w-full rounded-[4px] object-cover shadow-[0_40px_80px_-24px_rgba(0,0,0,0.9)] ring-1 ring-white/10"
              />
            </motion.button>
          </div>

          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#ff4d55]">
              {relativeDayLabel(event)}
              {event.eventType ? <span className="text-neutral-400"> · {event.eventType}</span> : null}
            </p>
            <h1 className="mt-3 break-words font-serif text-[2.6rem] leading-[0.95] tracking-tight text-white sm:text-6xl">{event.title}</h1>
            {event.organizerName && (
              <p className="mt-4 text-[14px] text-neutral-400">
                Presented by{" "}
                {event.host ? (
                  <Link
                    to={`/hosts/${encodeURIComponent(event.host.username || event.host.id)}`}
                    className="font-semibold text-white underline decoration-white/30 underline-offset-4 hover:decoration-[#E8202A]"
                  >
                    {event.organizerName}
                  </Link>
                ) : (
                  <span className="font-semibold text-white">{event.organizerName}</span>
                )}
                <HostBadge level={(event.host as any)?.badgeLevel} compact className="ml-1.5 align-[-3px]" />
              </p>
            )}

            <dl className="mt-8 grid gap-px overflow-hidden border border-white/10 bg-white/10 sm:grid-cols-2">
              <div className="bg-[#0f0f10] p-5">
                <dt className="text-[10px] font-bold uppercase tracking-[0.2em] text-neutral-500">When</dt>
                <dd className="mt-2 text-[15px] text-white">
                  {start ? fmtDay(start) : "Date to be announced"}
                  {start && (
                    <span className="mt-0.5 block text-[13px] text-neutral-400">
                      {fmtTime(start)}
                      {end
                        ? ` – ${sameDay ? fmtTime(end) : `${end.toLocaleDateString(undefined, { day: "numeric", month: "short" })}, ${fmtTime(end)}`}`
                        : ""}
                    </span>
                  )}
                </dd>
              </div>
              <div className="bg-[#0f0f10] p-5">
                <dt className="text-[10px] font-bold uppercase tracking-[0.2em] text-neutral-500">Where</dt>
                <dd className="mt-2 text-[15px] text-white">
                  {isOnline ? "Online event" : venue || formatEventPlace(event)}
                  {!isOnline && address && <span className="mt-0.5 block text-[13px] text-neutral-400">{address}</span>}
                  {!isOnline && mapsQuery && (
                    <span className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
                      <MapsMenu place={place} look="link" />
                      <MapsMenu place={place} mode="directions" look="link" />
                    </span>
                  )}
                </dd>
              </div>
            </dl>

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleShare}
                className="inline-flex cursor-pointer items-center gap-2 border border-white/15 px-4 py-2.5 text-[12px] font-semibold text-white transition hover:border-white"
              >
                {shared ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Share2 className="h-3.5 w-3.5" />}
                {shared ? "Link copied" : "Share"}
              </button>
              <SaveButton event={event} variant="outline" />
              {start && (
                <CalendarMenu
                  id={event.id}
                  title={event.title}
                  start={start}
                  end={end}
                  location={isOnline ? "Online" : mapsQuery}
                  description={event.description}
                  url={window.location.href}
                />
              )}
            </div>

            {/* Tickets */}
            <section aria-labelledby="tickets-heading" className="mt-12">
              <div className="mb-4 flex items-end justify-between">
                <h2 id="tickets-heading" className="font-serif text-3xl text-white">
                  Tickets
                </h2>
                <span className="text-[12px] text-neutral-500">Service fee added at checkout</span>
              </div>

              {tiers.length === 0 ? (
                <p className="border border-dashed border-white/10 p-6 text-sm text-neutral-400">
                  Tickets haven't been released yet. Check back soon.
                </p>
              ) : (
                <ul className="space-y-3">
                  {tiers.map((tier) => {
                    const status = getTierSaleStatus(tier, event);
                    const line = statusLine(status, tier);
                    const buyable = status.state === "on-sale" && maxFor(tier) > 0;
                    const n = qty[tier.id] || 0;
                    return (
                      <li
                        key={tier.id}
                        className={`relative grid grid-cols-[1fr_auto] overflow-hidden border transition ${
                          n > 0 ? "border-white bg-white/[0.06]" : "border-white/10 bg-white/[0.02]"
                        } ${buyable ? "" : "opacity-60"}`}
                      >
                        <div className="min-w-0 p-5">
                          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                            <h3 className="font-serif text-xl text-white">{tier.title}</h3>
                            <span className={`text-[11px] font-bold uppercase tracking-[0.14em] ${line.tone}`}>{line.text}</span>
                          </div>
                          {tier.description && <p className="mt-1.5 text-[13px] leading-relaxed text-neutral-400">{tier.description}</p>}
                          {tier.benefits?.length > 0 && (
                            <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5">
                              {tier.benefits.map((b) => (
                                <li key={b} className="flex items-center gap-1.5 text-[12px] text-neutral-300">
                                  <Check className="h-3 w-3 text-[#E8202A]" /> {b}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>

                        {/* Stub */}
                        <div className="relative flex min-w-[132px] flex-col items-end justify-between gap-4 border-l border-dashed border-white/15 p-5">
                          <span aria-hidden="true" className="absolute -left-[7px] -top-[7px] h-3.5 w-3.5 rounded-full bg-[#0b0b0c]" />
                          <span aria-hidden="true" className="absolute -bottom-[7px] -left-[7px] h-3.5 w-3.5 rounded-full bg-[#0b0b0c]" />
                          <div className="text-right">
                            {tier.priceLabel && (
                              <span className="mb-1 inline-block bg-amber-300 px-1.5 py-0.5 text-[10px] font-black uppercase tracking-[0.14em] text-black">
                                {tier.priceLabel}
                              </span>
                            )}
                            <div className="flex items-baseline justify-end gap-2">
                              {tier.priceLabel && typeof tier.regularPrice === "number" && tier.regularPrice > tier.price && (
                                <span className="text-[13px] text-neutral-500 line-through">{formatMoney(tier.regularPrice)}</span>
                              )}
                              <span className="font-serif text-2xl text-white">{formatMoney(tier.price)}</span>
                            </div>
                            {tier.priceLabel && (
                              <p className="mt-0.5 text-[11px] leading-snug text-amber-200/80">
                                {typeof tier.priceRemaining === "number"
                                  ? `${tier.priceRemaining} left at this price`
                                  : tier.priceEndsAt
                                    ? endsLabel(tier.priceEndsAt)
                                    : ""}
                                {typeof tier.nextPrice === "number" ? ` · then ${formatMoney(tier.nextPrice)}` : ""}
                              </p>
                            )}
                          </div>
                          {buyable ? (
                            <div className="flex items-center border border-white/20" role="group" aria-label={`${tier.title} quantity`}>
                              <button
                                type="button"
                                onClick={() => setTierQty(tier, n - 1)}
                                disabled={n === 0}
                                aria-label={`Remove one ${tier.title}`}
                                className="flex h-9 w-9 cursor-pointer items-center justify-center text-white transition hover:bg-white/10 disabled:cursor-not-allowed disabled:text-neutral-600"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="w-8 text-center text-[14px] font-bold tabular-nums text-white" aria-live="polite">
                                {n}
                              </span>
                              <button
                                type="button"
                                onClick={() => setTierQty(tier, n + 1)}
                                disabled={n >= maxFor(tier)}
                                aria-label={`Add one ${tier.title}`}
                                className="flex h-9 w-9 cursor-pointer items-center justify-center text-white transition hover:bg-white/10 disabled:cursor-not-allowed disabled:text-neutral-600"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : (
                            <span className="text-[12px] text-neutral-500">Unavailable</span>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
              {onSaleTiers.length > 0 && (
                <p className="mt-3 text-[12px] text-neutral-500">
                  Up to {Math.max(...onSaleTiers.map(maxFor))} per ticket type. We hold your tickets for 5 minutes while you check out.
                </p>
              )}
            </section>

            {/* Host */}
            {event.host && (
              <section aria-labelledby="host-heading" className="mt-14">
                <h2 id="host-heading" className="font-serif text-3xl text-white">
                  Your host
                </h2>
                <div className="mt-4 border border-white/10 bg-white/[0.02] p-5">
                  <Link to={hostLink} className="group flex items-center gap-4">
                    <Avatar name={event.host.displayName} src={event.host.avatarUrl} size={56} />
                    <div className="min-w-0 flex-1">
                      <p className="flex min-w-0 items-center gap-2">
                        <span className="truncate font-serif text-2xl text-white group-hover:underline">{event.host.displayName}</span>
                      </p>
                      <HostBadge level={(event.host as any).badgeLevel} className="mt-1" />
                      {event.host.username && <p className="text-[12px] text-neutral-500">@{event.host.username}</p>}
                    </div>
                    <ArrowRight className="h-5 w-5 shrink-0 text-neutral-500 transition group-hover:translate-x-0.5 group-hover:text-white" />
                  </Link>
                  {event.host.bio && <p className="mt-4 line-clamp-3 text-[14px] leading-relaxed text-neutral-400">{event.host.bio}</p>}
                  <SocialLinks socials={event.host.socials} look="icons" className="mt-4" />
                  <div className="mt-5 flex flex-wrap gap-2">
                    <Link
                      to={hostLink}
                      className="inline-flex items-center gap-2 border border-white/15 px-4 py-2.5 text-[12px] font-semibold text-white transition hover:border-white"
                    >
                      View profile
                    </Link>
                    <MessageHostButton hostId={event.host.id} hostName={event.host.displayName} eventId={event.id} eventTitle={event.title} />
                  </div>
                </div>
              </section>
            )}

            {/* About */}
            {event.description && (
              <section aria-labelledby="about-heading" className="mt-14">
                <h2 id="about-heading" className="font-serif text-3xl text-white">
                  About
                </h2>
                <div
                  className={`relative mt-4 whitespace-pre-line break-words text-[15px] leading-[1.75] text-neutral-300 ${
                    longDescription && !expanded ? "max-h-[16rem] overflow-hidden" : ""
                  }`}
                >
                  {event.description}
                  {longDescription && !expanded && (
                    <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#0b0b0c] to-transparent" />
                  )}
                </div>
                {longDescription && (
                  <button
                    type="button"
                    onClick={() => setExpanded((v) => !v)}
                    className="mt-3 cursor-pointer text-[13px] font-semibold text-white underline decoration-white/30 underline-offset-4 hover:decoration-[#E8202A]"
                  >
                    {expanded ? "Show less" : "Read more"}
                  </button>
                )}
              </section>
            )}

            {/* Photos and reviews, once the event has started (or has any) */}
            {event.id && <EventCommunity eventId={event.id} startDate={event.startDate} />}
          </div>
        </div>
      </div>

      {similar.length > 0 && (
        <div className="mt-6">
          <Rail label="If you like this" title="You might also like">
            {similar.map((e) => (
              <PosterCard key={e.id} event={e} />
            ))}
          </Rail>
        </div>
      )}

      {/* Full flyer (rendered at the top of the page so nothing on the page can sit over it) */}
      {createPortal(
        <AnimatePresence>
          {zoom && (
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={`${event.title} flyer`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setZoom(false)}
              className="fixed inset-0 z-[70] flex cursor-zoom-out items-center justify-center bg-black/90 p-4 backdrop-blur-md"
            >
              <motion.img
                {...responsiveImage(event.flyerUrl, 1000, "min(92vw, 1000px)")}
                alt={`${event.title} flyer`}
                initial={{ scale: 0.94, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.96, opacity: 0 }}
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                className="max-h-[92vh] max-w-[92vw] object-contain shadow-2xl"
              />
              <button
                type="button"
                aria-label="Close"
                className="absolute right-4 top-4 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
              >
                <X className="h-5 w-5" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}

      {/* Error toast */}
      <AnimatePresence>
        {error && (
          <motion.div
            role="alert"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className="fixed inset-x-4 bottom-28 z-50 mx-auto flex max-w-lg items-start gap-3 border border-[#E8202A]/50 bg-[#1a0b0c] px-4 py-3.5 text-[13px] text-white shadow-2xl"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#ff4d55]" />
            <p className="flex-1 leading-relaxed">{error}</p>
            <button type="button" onClick={() => setError(null)} aria-label="Dismiss" className="cursor-pointer text-neutral-400 hover:text-white">
              <X className="h-4 w-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Buy bar */}
      <div
        style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
        className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#0b0b0c]/95 backdrop-blur-xl"
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="min-w-0">
            {totalQty > 0 ? (
              <>
                <p className="font-serif text-2xl leading-none text-white">{formatMoney(total)}</p>
                <p className="mt-1 truncate text-[12px] text-neutral-400">
                  {totalQty} {totalQty === 1 ? "ticket" : "tickets"} · {selection.map((t) => `${qty[t.id]}× ${t.title}`).join(", ")}
                </p>
              </>
            ) : (
              <>
                <p className="font-serif text-2xl leading-none text-white">{formatPriceFrom(event)}</p>
                <p className="mt-1 text-[12px] text-neutral-400">{onSaleTiers.length ? "Choose your tickets" : "Not on sale right now"}</p>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={
              totalQty > 0 ? handleReserve : () => document.getElementById("tickets-heading")?.scrollIntoView({ behavior: "smooth", block: "start" })
            }
            disabled={reserving || onSaleTiers.length === 0}
            className="shrink-0 cursor-pointer bg-[#E8202A] px-7 py-3.5 text-[14px] font-bold text-white transition hover:bg-[#ff2f39] disabled:cursor-not-allowed disabled:bg-neutral-800 disabled:text-neutral-500"
          >
            {reserving
              ? "Holding tickets…"
              : totalQty > 0
                ? total === 0
                  ? "Get free tickets"
                  : "Checkout"
                : onSaleTiers.length
                  ? "Select tickets"
                  : "Unavailable"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default AttendeeEventDetailPage;

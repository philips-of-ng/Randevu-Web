import React, { useEffect, useId, useState } from "react";
import HostBadge from "@/components/ui/HostBadge";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { Clock, MapPin } from "lucide-react";
import { imageUrl, responsiveImage } from "@/lib/images";
import { formatDistance } from "@/lib/location";
import Avatar from "@/components/ui/Avatar";
import {
  formatEventPlace,
  formatPriceFrom,
  getDateParts,
  isEventSoldOut,
  relativeDayLabel,
  type PublicEvent,
} from "../../utils/publicEvents";
import { TILE_TONES, categoryEmoji, countdownLabel } from "../../utils/discoverSections";
import SaveButton from "./SaveButton";
import SectionHeading from "./SectionHeading";

/** The current time, refreshed every 30 seconds so countdowns keep moving. */
export function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}

const reveal = (reduceMotion: boolean | null, delay = 0) =>
  reduceMotion
    ? {}
    : {
        initial: { opacity: 0, y: 22, scale: 0.98 },
        whileInView: { opacity: 1, y: 0, scale: 1 },
        viewport: { once: true, margin: "-40px" },
        transition: { duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] as const },
      };

/**
 * A landscape card with the title over the flyer and a live countdown, for events
 * happening today. Bigger than a poster so the row reads as "right now".
 */
export const WideEventCard: React.FC<{ event: PublicEvent; now?: Date; tall?: boolean }> = ({ event, now, tall = false }) => {
  const reduceMotion = useReducedMotion();
  const parts = getDateParts(event);
  const soldOut = isEventSoldOut(event);
  const countdown = now ? countdownLabel(event, now) : null;
  const distance = typeof event.distanceKm === "number" ? formatDistance(event.distanceKm) : null;
  const img = responsiveImage(event.flyerUrl, 640, "(min-width: 1024px) 38vw, (min-width: 768px) 46vw, 86vw", {
    crop: "fill",
    aspect: tall ? 0.9 : 1.5,
  });

  return (
    <motion.div {...reveal(reduceMotion)} className="group relative h-full">
      <Link
        to={`/events/${encodeURIComponent(event.id)}`}
        aria-label={`${event.title}, ${countdown || relativeDayLabel(event)}${parts ? ` at ${parts.time}` : ""}, ${formatEventPlace(event)}, ${soldOut ? "sold out" : formatPriceFrom(event)}`}
        className={`relative block overflow-hidden rounded-[6px] bg-neutral-900 ring-1 ring-white/[0.06] outline-none transition-shadow duration-300 group-hover:shadow-[0_30px_60px_-25px_rgba(232,32,42,0.5)] group-hover:ring-white/20 focus-visible:ring-2 focus-visible:ring-[#E8202A] ${
          tall ? "aspect-[4/5] md:aspect-auto md:h-full md:min-h-[420px]" : "aspect-[3/2]"
        }`}
      >
        <img
          {...img}
          alt=""
          loading="lazy"
          decoding="async"
          className={`absolute inset-0 h-full w-full object-cover transition duration-700 ease-out group-hover:scale-[1.06] ${soldOut ? "grayscale-[60%]" : ""}`}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />

        {countdown && !soldOut && (
          <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 bg-black/80 px-2.5 py-1.5 text-[11px] font-bold text-white backdrop-blur">
            {countdown === "On now" ? (
              <span className="h-1.5 w-1.5 rounded-full bg-[#E8202A] motion-safe:animate-pulse" aria-hidden="true" />
            ) : (
              <Clock className="h-3.5 w-3.5 text-[#ff4d55]" aria-hidden="true" />
            )}
            {countdown}
          </span>
        )}
        {soldOut && (
          <span className="absolute left-3 top-3 border-2 border-[#E8202A] bg-black/70 px-2 py-0.5 font-serif text-lg uppercase text-[#ff4d55]">
            Sold out
          </span>
        )}

        <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#ff4d55]">
            {relativeDayLabel(event, now)}
            {parts ? <span className="text-neutral-300"> · {parts.time}</span> : null}
          </p>
          <h3
            className={`mt-1.5 line-clamp-2 font-serif leading-[1.05] text-white decoration-[#E8202A] decoration-2 underline-offset-4 group-hover:underline ${
              tall ? "text-3xl sm:text-4xl" : "text-2xl sm:text-[1.7rem]"
            }`}
          >
            {event.title}
          </h3>
          <div className="mt-2 flex items-center justify-between gap-3 text-[12px] text-neutral-300">
            <span className="flex min-w-0 items-center gap-1.5 truncate">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-neutral-400" aria-hidden="true" />
              {distance && <span className="font-semibold text-white">{distance} · </span>}
              <span className="truncate">{event.location?.streetAddress || formatEventPlace(event)}</span>
            </span>
            <span className="shrink-0 bg-white px-2 py-0.5 text-[11px] font-bold text-black">{formatPriceFrom(event)}</span>
          </div>
        </div>
      </Link>
      <SaveButton event={event} className="absolute right-3 top-3" />
    </motion.div>
  );
};

/** A big colourful tile for a category ("Pick your vibe"). Pressing it filters the page. */
export const VibeTile: React.FC<{ name: string; count: number; cover?: PublicEvent; index: number; onPick: () => void }> = ({
  name,
  count,
  cover,
  index,
  onPick,
}) => {
  const reduceMotion = useReducedMotion();
  const tone = TILE_TONES[index % TILE_TONES.length];
  return (
    <motion.button
      type="button"
      onClick={onPick}
      {...reveal(reduceMotion, Math.min(index, 6) * 0.05)}
      whileHover={reduceMotion ? undefined : { y: -6, rotate: index % 2 ? 1.5 : -1.5 }}
      whileTap={reduceMotion ? undefined : { scale: 0.97 }}
      aria-label={`${name}, ${count} ${count === 1 ? "event" : "events"}`}
      className={`group relative block aspect-[4/5] w-full cursor-pointer overflow-hidden rounded-[10px] bg-gradient-to-br ${tone} text-left outline-none ring-1 ring-white/10 focus-visible:ring-2 focus-visible:ring-white`}
    >
      {cover && (
        <img
          src={imageUrl(cover.flyerUrl, 260, { crop: "fill", aspect: 0.8 })}
          alt=""
          loading="lazy"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover opacity-30 mix-blend-luminosity transition duration-700 group-hover:scale-110 group-hover:opacity-45"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
      <span aria-hidden="true" className="absolute left-3 top-3 text-4xl drop-shadow-[0_4px_10px_rgba(0,0,0,0.4)] transition duration-300 group-hover:scale-125">
        {categoryEmoji(name)}
      </span>
      <span className="absolute inset-x-3 bottom-3">
        <span className="block font-serif text-xl leading-tight text-white sm:text-2xl">{name}</span>
        <span className="mt-0.5 block text-[12px] font-semibold text-white/80">
          {count} {count === 1 ? "event" : "events"}
        </span>
      </span>
    </motion.button>
  );
};

/** A host's face, name and how many events they have coming up, linking to their page. */
export const HostCard: React.FC<{ host: NonNullable<PublicEvent["host"]>; count: number; index: number }> = ({ host, count, index }) => {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div {...reveal(reduceMotion, Math.min(index, 6) * 0.04)}>
      <Link
        to={`/hosts/${encodeURIComponent(host.id)}`}
        className="group flex flex-col items-center rounded-[8px] p-2 text-center outline-none focus-visible:ring-2 focus-visible:ring-[#E8202A]"
      >
        <span className="rounded-full p-[3px] bg-gradient-to-tr from-[#E8202A] via-[#db2777] to-[#f4efe6] transition duration-300 group-hover:rotate-6 group-hover:scale-105">
          <span className="block rounded-full bg-[#0b0b0c] p-[3px]">
            <Avatar name={host.displayName} src={host.avatarUrl} size={84} />
          </span>
        </span>
        <span className="mt-3 inline-flex max-w-full items-center justify-center gap-1">
          <span className="line-clamp-2 text-[13px] font-semibold leading-tight text-white group-hover:underline">{host.displayName}</span>
          <HostBadge level={(host as { badgeLevel?: string }).badgeLevel} compact className="[&>svg]:h-3.5 [&>svg]:w-3.5" />
        </span>
        <span className="mt-0.5 text-[12px] text-neutral-400">
          {count} upcoming
        </span>
      </Link>
    </motion.div>
  );
};

/** A city tile with a flyer from that city behind it. Pressing it filters the page. */
export const CityTile: React.FC<{ city: string; count: number; cover: PublicEvent; index: number; onPick: () => void }> = ({
  city,
  count,
  cover,
  index,
  onPick,
}) => {
  const reduceMotion = useReducedMotion();
  return (
    <motion.button
      type="button"
      onClick={onPick}
      {...reveal(reduceMotion, Math.min(index, 6) * 0.05)}
      aria-label={`${city}, ${count} ${count === 1 ? "event" : "events"}`}
      className="group relative block aspect-[16/10] w-full cursor-pointer overflow-hidden rounded-[6px] bg-neutral-900 text-left outline-none ring-1 ring-white/10 focus-visible:ring-2 focus-visible:ring-white"
    >
      <img
        src={imageUrl(cover.flyerUrl, 420, { crop: "fill", aspect: 1.6 })}
        alt=""
        loading="lazy"
        decoding="async"
        className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-110"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-black/10" />
      <span className="absolute bottom-3 left-3 right-3">
        <span className="block font-serif text-2xl leading-none text-white">{city}</span>
        <span className="mt-1 block text-[12px] font-semibold text-white/80">
          {count} {count === 1 ? "event" : "events"}
        </span>
      </span>
    </motion.button>
  );
};

/**
 * A headed grid with one big card and smaller ones beside it, so the page isn't
 * the same row shape over and over. Used for "This weekend".
 */
export const MosaicSection: React.FC<{
  label?: string;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
  lead: React.ReactNode;
  rest: React.ReactNode[];
}> = ({ label, title, subtitle, action, lead, rest }) => {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="mx-auto max-w-7xl px-4 sm:px-6">
      <SectionHeading id={headingId} label={label} title={title} subtitle={subtitle} action={action} />
      <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-5 md:grid-cols-4">
        <li className="col-span-2 md:row-span-2">{lead}</li>
        {rest.map((node, i) => (
          <li key={i}>{node}</li>
        ))}
      </ul>
    </section>
  );
};

/** A small horizontal card: thumbnail, day, title, place and price. For quick-scan lists. */
export const CompactEventCard: React.FC<{ event: PublicEvent; tag?: string; index?: number }> = ({ event, tag, index = 0 }) => {
  const reduceMotion = useReducedMotion();
  const parts = getDateParts(event);
  const soldOut = isEventSoldOut(event);
  return (
    <motion.div {...reveal(reduceMotion, Math.min(index, 6) * 0.04)} className="group relative">
      <Link
        to={`/events/${encodeURIComponent(event.id)}`}
        aria-label={`${event.title}, ${relativeDayLabel(event)}${parts ? ` at ${parts.time}` : ""}, ${formatEventPlace(event)}, ${soldOut ? "sold out" : formatPriceFrom(event)}${tag ? `, ${tag}` : ""}`}
        className="flex items-center gap-4 rounded-[8px] border border-white/[0.07] bg-white/[0.02] p-2.5 pr-12 outline-none transition hover:-translate-y-0.5 hover:border-white/20 hover:bg-white/[0.05] focus-visible:ring-2 focus-visible:ring-[#E8202A] motion-reduce:hover:translate-y-0"
      >
        <span className="relative block h-[88px] w-[72px] shrink-0 overflow-hidden rounded-[5px] bg-neutral-900">
          <img
            src={imageUrl(event.flyerUrl, 144, { crop: "fill", aspect: 0.8 })}
            alt=""
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition duration-500 group-hover:scale-110"
          />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[#ff4d55]">
            {relativeDayLabel(event)}
            {tag && <span className="bg-[#f4efe6] px-1.5 py-0.5 text-[9px] tracking-[0.12em] text-black">{tag}</span>}
          </span>
          <span className="mt-1 block truncate font-serif text-lg leading-tight text-white group-hover:underline">{event.title}</span>
          <span className="mt-0.5 block truncate text-[12px] text-neutral-400">
            {formatEventPlace(event)}
            {parts ? ` · ${parts.time}` : ""} · <span className={soldOut ? "text-neutral-500 line-through" : "font-semibold text-white"}>{soldOut ? "Sold out" : formatPriceFrom(event)}</span>
          </span>
        </span>
      </Link>
      <SaveButton event={event} variant="plain" className="absolute right-2 top-1/2 -translate-y-1/2" />
    </motion.div>
  );
};

/** A headed grid section (no sideways scrolling), for lists people skim top to bottom. */
export const GridSection: React.FC<{
  label?: string;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}> = ({ label, title, subtitle, action, children, className = "grid gap-3 md:grid-cols-2 lg:grid-cols-3" }) => {
  const headingId = useId();
  const items = React.Children.toArray(children).filter(Boolean);
  if (!items.length) return null;
  return (
    <section aria-labelledby={headingId} className="mx-auto max-w-7xl px-4 sm:px-6">
      <SectionHeading id={headingId} label={label} title={title} subtitle={subtitle} action={action} />
      <ul className={className}>
        {items.map((node, i) => (
          <li key={(node as React.ReactElement).key ?? i}>{node}</li>
        ))}
      </ul>
    </section>
  );
};

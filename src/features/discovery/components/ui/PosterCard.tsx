import React, { useRef } from "react";
import { Link } from "react-router-dom";
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "framer-motion";
import { responsiveImage } from "@/lib/images";
import { formatDistance } from "@/lib/location";
import {
  formatEventPlace,
  formatPriceFrom,
  getDateParts,
  isEventHappeningNow,
  isEventSoldOut,
  type PublicEvent,
} from "../../utils/publicEvents";
import SaveButton from "./SaveButton";

/**
 * Flyer-first event card. The date sits on the poster like a stub, and the
 * price and venue read like a box-office listing underneath.
 */
export const PosterCard: React.FC<{
  event: PublicEvent;
  size?: "md" | "lg";
  className?: string;
  /** A short tag on the poster, e.g. "Only 8 left" or "Just added". */
  badge?: { text: string; tone?: "hot" | "new" };
}> = ({ event, size = "md", className = "", badge }) => {
  const parts = getDateParts(event);
  const soldOut = isEventSoldOut(event);
  const live = isEventHappeningNow(event);
  const price = formatPriceFrom(event);
  const reduceMotion = useReducedMotion();

  // A gentle tilt toward the pointer, like picking a flyer up off a table.
  const ref = useRef<HTMLDivElement>(null);
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const rotateX = useSpring(useTransform(py, [-0.5, 0.5], [5, -5]), { stiffness: 220, damping: 20 });
  const rotateY = useSpring(useTransform(px, [-0.5, 0.5], [-6, 6]), { stiffness: 220, damping: 20 });
  const onMove = (e: React.PointerEvent) => {
    if (reduceMotion || e.pointerType !== "mouse" || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    px.set((e.clientX - r.left) / r.width - 0.5);
    py.set((e.clientY - r.top) / r.height - 0.5);
  };
  const onLeave = () => {
    px.set(0);
    py.set(0);
  };
  const img = responsiveImage(event.flyerUrl, size === "lg" ? 360 : 300, "(min-width: 1024px) 22vw, (min-width: 768px) 27vw, (min-width: 640px) 36vw, 62vw", {
    crop: "fill",
    aspect: 0.8,
  });
  const distance = typeof event.distanceKm === "number" ? formatDistance(event.distanceKm) : null;

  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className={`group relative ${className}`}
    >
    <Link
      to={`/events/${encodeURIComponent(event.id)}`}
      className="block outline-none"
      aria-label={`${event.title}, ${parts ? `${parts.weekday} ${parts.day} ${parts.month}` : "date to be announced"}, ${formatEventPlace(event)}, ${soldOut ? "sold out" : price}${badge && !soldOut ? `, ${badge.text}` : ""}`}
    >
      <motion.div
        ref={ref}
        onPointerMove={onMove}
        onPointerLeave={onLeave}
        style={{ rotateX, rotateY, transformPerspective: 900 }}
        className="relative aspect-[4/5] overflow-hidden rounded-[6px] bg-neutral-900 ring-1 ring-white/[0.06] transition-shadow duration-300 group-hover:shadow-[0_30px_60px_-25px_rgba(232,32,42,0.45)] group-hover:ring-white/20 group-focus-visible:ring-2 group-focus-visible:ring-[#E8202A]"
      >
        <img
          {...img}
          alt=""
          loading="lazy"
          decoding="async"
          className={`h-full w-full object-cover transition duration-700 ease-out group-hover:scale-[1.05] ${soldOut ? "grayscale-[60%]" : ""}`}
        />
        {/* Light sweep on hover */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/15 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-full"
        />

        {parts && (
          <div className="absolute left-0 top-3 flex flex-col items-center bg-[#f4efe6] px-2.5 py-1.5 text-black shadow-[2px_2px_0_rgba(0,0,0,0.35)]">
            <span className="text-[9px] font-extrabold uppercase tracking-[0.18em]">{parts.weekday}</span>
            <span className={`font-serif leading-none ${size === "lg" ? "text-3xl" : "text-2xl"}`}>{parts.day}</span>
            <span className="text-[9px] font-extrabold uppercase tracking-[0.18em] text-[#E8202A]">{parts.month}</span>
          </div>
        )}

        {live && !soldOut && (
          <span className="absolute right-3 top-3 inline-flex items-center gap-1.5 bg-black/80 px-2 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-white backdrop-blur">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#E8202A]" /> Live
          </span>
        )}

        {badge && !live && !soldOut && (
          <span
            className={`absolute right-3 top-3 inline-flex items-center gap-1.5 px-2 py-1 text-[10px] font-extrabold uppercase tracking-[0.12em] shadow-[2px_2px_0_rgba(0,0,0,0.35)] ${
              badge.tone === "new" ? "bg-[#f4efe6] text-black" : "bg-[#E8202A] text-white"
            }`}
          >
            {badge.tone !== "new" && <span aria-hidden="true" className="motion-safe:animate-pulse">●</span>}
            {badge.text}
          </span>
        )}

        {soldOut && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/35">
            <span className="-rotate-[8deg] border-2 border-[#E8202A] px-3 py-1 font-serif text-2xl uppercase tracking-wide text-[#E8202A]">
              Sold out
            </span>
          </div>
        )}

        <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/70 to-transparent" />
        <span className="absolute bottom-3 left-3 bg-white px-2 py-0.5 text-[11px] font-bold text-black">{price}</span>
      </motion.div>

      <div className="mt-3 space-y-0.5">
        <h3 className={`line-clamp-2 font-serif leading-tight text-white decoration-[#E8202A] decoration-2 underline-offset-4 group-hover:underline ${size === "lg" ? "text-xl" : "text-[17px]"}`}>
          {event.title}
        </h3>
        <p className="truncate text-[12px] text-neutral-400">
          {distance && <span className="font-semibold text-white">{distance} · </span>}
          {formatEventPlace(event)}
          {parts ? <span className="text-neutral-600"> · {parts.time}</span> : null}
        </p>
      </div>
    </Link>
      {/* Over the poster, outside the link so it's its own control. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 aspect-[4/5]">
        <SaveButton event={event} className="pointer-events-auto absolute bottom-3 right-3" />
      </div>
    </motion.div>
  );
};

export const PosterSkeleton: React.FC = () => (
  <div aria-hidden="true">
    <div className="aspect-[4/5] animate-pulse rounded-[6px] bg-neutral-900" />
    <div className="mt-3 h-4 w-3/4 animate-pulse bg-neutral-900" />
    <div className="mt-2 h-3 w-1/2 animate-pulse bg-neutral-900/70" />
  </div>
);

export default PosterCard;

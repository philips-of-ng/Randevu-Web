import React from "react";
import { Link } from "react-router-dom";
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
export const PosterCard: React.FC<{ event: PublicEvent; size?: "md" | "lg"; className?: string }> = ({
  event,
  size = "md",
  className = "",
}) => {
  const parts = getDateParts(event);
  const soldOut = isEventSoldOut(event);
  const live = isEventHappeningNow(event);
  const price = formatPriceFrom(event);

  return (
    <div className={`group relative ${className}`}>
    <Link
      to={`/events/${encodeURIComponent(event.id)}`}
      className="block outline-none"
      aria-label={`${event.title}, ${parts ? `${parts.weekday} ${parts.day} ${parts.month}` : "date to be announced"}, ${formatEventPlace(event)}`}
    >
      <div className="relative aspect-[4/5] overflow-hidden rounded-[6px] bg-neutral-900 ring-1 ring-white/[0.06] transition duration-300 group-hover:ring-white/20 group-focus-visible:ring-2 group-focus-visible:ring-[#E8202A]">
        <img
          src={event.flyerUrl}
          alt=""
          loading="lazy"
          className={`h-full w-full object-cover transition duration-700 ease-out group-hover:scale-[1.04] ${soldOut ? "grayscale-[60%]" : ""}`}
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

        {soldOut && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/35">
            <span className="-rotate-[8deg] border-2 border-[#E8202A] px-3 py-1 font-serif text-2xl uppercase tracking-wide text-[#E8202A]">
              Sold out
            </span>
          </div>
        )}

        <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/70 to-transparent" />
        <span className="absolute bottom-3 left-3 bg-white px-2 py-0.5 text-[11px] font-bold text-black">{price}</span>
      </div>

      <div className="mt-3 space-y-0.5">
        <h3 className={`line-clamp-2 font-serif leading-tight text-white decoration-[#E8202A] decoration-2 underline-offset-4 group-hover:underline ${size === "lg" ? "text-xl" : "text-[17px]"}`}>
          {event.title}
        </h3>
        <p className="truncate text-[12px] text-neutral-400">
          {formatEventPlace(event)}
          {parts ? <span className="text-neutral-600"> · {parts.time}</span> : null}
        </p>
      </div>
    </Link>
      {/* Over the poster, outside the link so it's its own control. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 aspect-[4/5]">
        <SaveButton event={event} className="pointer-events-auto absolute bottom-3 right-3" />
      </div>
    </div>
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

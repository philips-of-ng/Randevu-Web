import React from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import {
  formatEventPlace,
  formatPriceFrom,
  getDateParts,
  isEventSoldOut,
  type PublicEvent,
} from "../../utils/publicEvents";
import SaveButton from "./SaveButton";
import { responsiveImage } from "@/lib/images";

/** One line of a club-style listing: date, title and venue, price. */
export const LineupRow: React.FC<{ event: PublicEvent }> = ({ event }) => {
  const parts = getDateParts(event);
  const soldOut = isEventSoldOut(event);

  return (
    <li className="flex items-center border-t border-white/[0.07]">
      <Link
        to={`/events/${encodeURIComponent(event.id)}`}
        className="group grid min-w-0 flex-1 grid-cols-[3.25rem_1fr_auto] items-center gap-4 py-4 outline-none transition-colors hover:bg-white/[0.02] focus-visible:bg-white/[0.04] sm:grid-cols-[4.5rem_4rem_1fr_auto] sm:gap-6"
      >
        <div className="text-center leading-none">
          <div className="font-serif text-3xl text-white sm:text-4xl">{parts?.day ?? "–"}</div>
          <div className="mt-1 text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-500">
            {parts ? `${parts.weekday} ${parts.month}` : "TBA"}
          </div>
        </div>

        <div className="hidden aspect-square overflow-hidden rounded-[4px] bg-neutral-900 sm:block">
          <img {...responsiveImage(event.flyerUrl, 64, "64px", { crop: "fill", aspect: 1 })} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover transition duration-500 group-hover:scale-110" />
        </div>

        <div className="min-w-0">
          <p className="truncate font-serif text-lg leading-tight text-white group-hover:text-[#ff4d55] sm:text-xl">
            {event.title}
          </p>
          <p className="mt-0.5 truncate text-[12px] text-neutral-400">
            {formatEventPlace(event)}
            {parts ? ` · ${parts.time}` : ""}
            {event.eventType ? <span className="text-neutral-600"> · {event.eventType}</span> : null}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span
            className={`whitespace-nowrap text-[12px] font-bold ${soldOut ? "text-neutral-600 line-through" : "text-white"}`}
          >
            {soldOut ? "Sold out" : formatPriceFrom(event)}
          </span>
          <ArrowUpRight className="hidden h-4 w-4 text-neutral-600 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-white sm:block" />
        </div>
      </Link>
      <SaveButton event={event} variant="plain" className="ml-1 sm:ml-3" />
    </li>
  );
};

export default LineupRow;

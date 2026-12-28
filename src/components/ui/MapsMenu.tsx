import React, { useState } from "react";
import { MapPin, Navigation } from "lucide-react";
import {
  MAPS_LABEL,
  directionsUrlFor,
  mapsUrl,
  preferredMapsProvider,
  type MapPlace,
  type MapsProvider,
} from "@/lib/maps";

interface Props {
  place: MapPlace;
  /** "directions" opens turn-by-turn; "open" shows the place. */
  mode?: "open" | "directions";
  /** "button" matches the bordered action buttons; "link" is an underlined text link. */
  look?: "button" | "link";
  label?: string;
  className?: string;
}

/**
 * Opens a place in the visitor's map app. Apple devices see Apple Maps first, everyone
 * else Google Maps first; the other one is always one tap away.
 */
export const MapsMenu: React.FC<Props> = ({ place, mode = "open", look = "button", label, className = "" }) => {
  const [open, setOpen] = useState(false);
  const first = preferredMapsProvider();
  const order: MapsProvider[] = first === "apple" ? ["apple", "google"] : ["google", "apple"];
  const urlFor = (p: MapsProvider) => (mode === "directions" ? directionsUrlFor(place, p) : mapsUrl(place, p));
  const Icon = mode === "directions" ? Navigation : MapPin;
  const text = label || (mode === "directions" ? "Directions" : "Open in Maps");

  const trigger =
    look === "button"
      ? "inline-flex items-center gap-2 border border-white/15 px-4 py-2.5 text-[12px] font-semibold text-white transition hover:border-white"
      : "inline-flex items-center gap-1 text-[12px] font-semibold text-white underline decoration-white/30 underline-offset-4 hover:decoration-[#E8202A]";

  return (
    <div className={`relative inline-block ${className}`}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className={`cursor-pointer ${trigger}`}
      >
        <Icon className="h-3.5 w-3.5" /> {text}
      </button>
      {open && (
        <>
          <div
            className="fixed inset-0 z-30"
            aria-hidden="true"
            onClick={(e) => {
              e.stopPropagation();
              setOpen(false);
            }}
          />
          <div role="menu" className="absolute left-0 z-40 mt-2 w-52 border border-white/10 bg-[#111113] py-1 text-left shadow-2xl">
            {order.map((p) => (
              <a
                key={p}
                role="menuitem"
                href={urlFor(p)}
                target="_blank"
                rel="noreferrer"
                onClick={(e) => {
                  e.stopPropagation();
                  setOpen(false);
                }}
                className="block px-4 py-2.5 text-[13px] font-semibold text-neutral-200 hover:bg-white/[0.05]"
              >
                {MAPS_LABEL[p]}
              </a>
            ))}
          </div>
        </>
      )}
    </div>
  );
};

export default MapsMenu;

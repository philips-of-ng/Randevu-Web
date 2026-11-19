import React, { useRef } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { EventCard } from "./EventCard";

interface LocalEventCardProps {
  id: string;
  title: string;
  image: string;
  date: string;
  location: string;
  status?: "LIVE" | "SOLD OUT" | "DRAFT";
}

interface Props {
  title: string;
  subtitle?: string;
  events: any[];
}

export const EventHorizontalRow: React.FC<Props> = ({ title, subtitle, events }) => {
  const navigate = useNavigate();
  const scrollRef = useRef<HTMLDivElement>(null);

  const scroll = (direction: "left" | "right") => {
    if (scrollRef.current) {
      const { scrollLeft, clientWidth } = scrollRef.current;
      const offset = direction === "left" ? -clientWidth / 2 : clientWidth / 2;
      scrollRef.current.scrollTo({ left: scrollLeft + offset, behavior: "smooth" });
    }
  };

  if (!events || events.length === 0) return null;

  return (
    <div className="space-y-5">
      {/* Section Header - Bolder and more prominent */}
      <div className="flex items-end justify-between px-1">
        <div className="space-y-1">
          <h3 className="text-xl sm:text-2xl font-black tracking-tight text-white uppercase">
            {title}
          </h3>
          {subtitle && (
            <p className="text-xs sm:text-sm font-medium text-neutral-300">
              {subtitle}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => scroll("left")}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-neutral-800 bg-neutral-900 text-neutral-300 hover:text-white hover:border-neutral-700 transition-colors cursor-pointer shadow-md"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => scroll("right")}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-neutral-800 bg-neutral-900 text-neutral-300 hover:text-white hover:border-neutral-700 transition-colors cursor-pointer shadow-md"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Horizontal Scrolling Track */}
      <div
        ref={scrollRef}
        className="flex gap-5 overflow-x-auto pb-4 pt-1 no-scrollbar scroll-smooth"
        style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
      >
        {events.map((event) => {
          const formattedEvent: LocalEventCardProps = {
            id: event.id || event._id,
            title: event.title || "Untitled Experience",
            image: event.flyerUrl || event.image || "https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=600&auto=format&fit=crop&q=80",
            date: event.schedule?.startDate
              ? new Date(event.schedule.startDate).toLocaleDateString("en-US", {
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                })
              : event.date || "Date TBA",
            location: event.location?.city || event.location?.streetAddress || event.location || "Ibadan",
            status: event.status || "LIVE",
          };

          return (
            <div key={formattedEvent.id} className="flex-shrink-0 w-60 sm:w-68">
              <EventCard
                event={formattedEvent as any}
                onClick={() => navigate(`/events/${formattedEvent.id}`)}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default EventHorizontalRow;
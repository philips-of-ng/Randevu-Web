import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Calendar, MapPin, ArrowRight } from "lucide-react";

interface HeroEvent {
  id: string;
  title: string;
  eventType: string;
  flyerUrl?: string;
  location?: {
    city: string;
    streetAddress: string;
  };
  schedule?: {
    startDate: string;
  };
  tiers?: { price: number }[];
}

interface Props {
  events: HeroEvent[];
}

export const ExploreHeroCarousel: React.FC<Props> = ({ events }) => {
  const navigate = useNavigate();
  const [currentIndex, setCurrentIndex] = useState(0);

  const spotlightEvents = events.slice(0, 4);

  useEffect(() => {
    if (spotlightEvents.length <= 1) return;
    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % spotlightEvents.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [spotlightEvents.length]);

  if (!spotlightEvents || spotlightEvents.length === 0) return null;

  const currentEvent = spotlightEvents[currentIndex];
  const lowestPrice = currentEvent.tiers?.length
    ? Math.min(...currentEvent.tiers.map((t) => t.price))
    : 0;

  return (
    <div className="relative w-full overflow-hidden rounded-3xl border border-neutral-800/80 bg-neutral-900/40 p-2 sm:p-3 backdrop-blur-xl">
      <div className="relative aspect-[4/3] sm:aspect-[16/7] lg:aspect-[21/9] w-full overflow-hidden rounded-2xl bg-neutral-950">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentEvent.id}
            initial={{ opacity: 0, scale: 1.03 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.5, ease: "easeInOut" }}
            className="absolute inset-0 flex flex-col justify-between p-5 pb-9 sm:p-8 sm:pb-10 lg:p-10"
          >
            {currentEvent.flyerUrl ? (
              <img
                src={currentEvent.flyerUrl}
                alt={currentEvent.title}
                className="absolute inset-0 h-full w-full object-cover filter brightness-75"
              />
            ) : (
              <div className="absolute inset-0 bg-neutral-900" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-neutral-950 via-neutral-950/65 to-transparent" />

            <div className="relative z-10 flex justify-end">
              <span className="rounded-full bg-neutral-900/80 px-3 py-1 font-sans text-[10px] sm:text-xs font-semibold text-white backdrop-blur-md border border-neutral-800 uppercase tracking-wider">
                {currentEvent.eventType || "Experience"}
              </span>
            </div>

            <div className="relative z-10 space-y-3 max-w-2xl">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2.5 text-xs font-semibold text-rose-400">
                  <span className="flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5 shrink-0" />
                    {currentEvent.schedule?.startDate
                      ? new Date(currentEvent.schedule.startDate).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                        })
                      : "Date TBA"}
                  </span>
                  <span>•</span>
                  <span className="flex items-center gap-1 text-neutral-300 truncate">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
                    <span className="truncate">{currentEvent.location?.city || currentEvent.location?.streetAddress || "Location TBA"}</span>
                  </span>
                </div>

                <h2 className="font-serif text-2xl sm:text-3xl font-normal leading-[1.15] tracking-tight text-white line-clamp-2 sm:line-clamp-1">
                  {currentEvent.title}
                </h2>
              </div>

              <div className="flex items-center justify-between gap-3 pt-1 sm:pt-2">
                <div>
                  <p className="text-[10px] uppercase font-sans tracking-wider text-neutral-400">
                    Starting at
                  </p>
                  <p className="font-sans text-base sm:text-lg font-semibold tabular-nums text-white">
                    ${lowestPrice.toFixed(2)}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => navigate(`/events/${currentEvent.id}`)}
                  className="flex shrink-0 items-center gap-1.5 sm:gap-2 rounded-full bg-white px-4 py-2 sm:px-5 sm:py-2.5 text-xs font-semibold text-black hover:bg-neutral-200 transition-colors shadow-lg cursor-pointer"
                >
                  <span>View Event</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>

        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 sm:left-auto sm:translate-x-0 sm:bottom-4 sm:right-6 z-20 flex items-center gap-1.5">
          {spotlightEvents.map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setCurrentIndex(idx)}
              className={`h-1.5 rounded-full transition-all cursor-pointer ${
                currentIndex === idx
                  ? "w-6 bg-white"
                  : "w-1.5 bg-white/40 hover:bg-white/70"
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

export default ExploreHeroCarousel;
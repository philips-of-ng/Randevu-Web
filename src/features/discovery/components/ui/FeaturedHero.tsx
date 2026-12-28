import React, { useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, MapPin } from "lucide-react";
import SaveButton from "./SaveButton";
import { imageUrl, responsiveImage } from "@/lib/images";
import {
  formatEventPlace,
  formatPriceFrom,
  getDateParts,
  getEventStart,
  relativeDayLabel,
  type PublicEvent,
} from "../../utils/publicEvents";

const ROTATE_MS = 7000;

function greeting(now = new Date()) {
  const h = now.getHours();
  if (h < 5) return "Up late";
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

/** Full-bleed spotlight on the next few events, rotating like stories. */
export const FeaturedHero: React.FC<{ events: PublicEvent[]; firstName?: string }> = ({ events, firstName }) => {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduceMotion = useReducedMotion();
  const count = events.length;
  const current = events[Math.min(index, count - 1)];

  // Rotation is driven by the progress bar's animation, so pausing it (hover/focus) pauses both.
  const next = () => setIndex((i) => (i + 1) % count);

  if (!current) return null;
  const parts = getDateParts(current);
  const start = getEventStart(current);

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured events"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="relative isolate overflow-hidden border-b border-white/[0.06]"
    >
      {/* Blurred flyer wash */}
      <AnimatePresence initial={false}>
        <motion.img
          key={`bg-${current.id}`}
          src={imageUrl(current.flyerUrl, 240)}
          alt=""
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.55 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.9 }}
          className="absolute inset-0 -z-10 h-full w-full scale-125 object-cover blur-3xl saturate-150"
        />
      </AnimatePresence>
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#0b0b0c] via-[#0b0b0c]/85 to-[#0b0b0c]/40" />
      <div className="absolute inset-x-0 bottom-0 -z-10 h-32 bg-gradient-to-t from-[#0b0b0c] to-transparent" />

      <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 pb-12 pt-8 sm:px-6 md:grid-cols-[1.25fr_1fr] md:pb-16 md:pt-14 lg:gap-16">
        <div className="order-2 md:order-1">
          <p className="text-[13px] text-neutral-300">
            {greeting()}
            {firstName ? `, ${firstName}` : ""}. Here's what's on.
          </p>

          <AnimatePresence mode="wait">
            <motion.div
              key={current.id}
              initial={reduceMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? undefined : { opacity: 0, y: -10 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            >
              <p className="mt-6 text-[11px] font-bold uppercase tracking-[0.22em] text-[#ff4d55]">
                {relativeDayLabel(current)}
                {current.eventType ? <span className="text-neutral-400"> · {current.eventType}</span> : null}
              </p>
              <h1 className="mt-3 line-clamp-3 font-serif text-[2.75rem] leading-[0.95] tracking-tight text-white sm:text-6xl lg:text-7xl">
                {current.title}
              </h1>

              <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-3 text-[13px]">
                <div>
                  <dt className="sr-only">When</dt>
                  <dd className="text-white">
                    {start
                      ? start.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })
                      : "Date to be announced"}
                    {parts ? <span className="text-neutral-400"> · Doors {parts.time}</span> : null}
                  </dd>
                </div>
                <div className="flex items-center gap-1.5">
                  <dt className="sr-only">Where</dt>
                  <MapPin className="h-3.5 w-3.5 text-neutral-500" aria-hidden="true" />
                  <dd className="text-neutral-300">{current.location?.streetAddress || formatEventPlace(current)}</dd>
                </div>
              </dl>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  to={`/events/${encodeURIComponent(current.id)}`}
                  className="group inline-flex items-center gap-3 bg-white px-6 py-3.5 text-[13px] font-bold text-black transition hover:bg-[#E8202A] hover:text-white"
                >
                  Get tickets
                  <span className="text-neutral-500 transition group-hover:text-white/80">{formatPriceFrom(current)}</span>
                  <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
                </Link>
                <SaveButton event={current} variant="outline" large />
              </div>
            </motion.div>
          </AnimatePresence>

          {count > 1 && (
            <div className="mt-10 flex max-w-md gap-1.5" role="tablist" aria-label="Choose featured event">
              {events.map((evt, i) => (
                <button
                  key={evt.id}
                  type="button"
                  role="tab"
                  aria-selected={i === index}
                  aria-label={evt.title}
                  onClick={() => setIndex(i)}
                  className="group relative h-6 flex-1 cursor-pointer"
                >
                  <span className="absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 overflow-hidden bg-white/15">
                    {i === index && !reduceMotion ? (
                      <span
                        key={`run-${index}`}
                        onAnimationEnd={next}
                        className="block h-full bg-white"
                        style={{
                          animation: `hero-progress ${ROTATE_MS}ms linear forwards`,
                          animationPlayState: paused ? "paused" : "running",
                        }}
                      />
                    ) : (
                      <span className="block h-full bg-white" style={{ width: i < index || (i === index && reduceMotion) ? "100%" : "0%" }} />
                    )}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="order-1 md:order-2">
          <AnimatePresence mode="wait">
            <motion.div
              key={current.id}
              initial={reduceMotion ? false : { opacity: 0, rotate: -6, y: 20 }}
              animate={{ opacity: 1, rotate: -2.5, y: 0 }}
              exit={reduceMotion ? undefined : { opacity: 0, rotate: 2, y: -10 }}
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              className="relative mx-auto w-[68%] max-w-[360px] md:w-full"
            >
              <Link to={`/events/${encodeURIComponent(current.id)}`} tabIndex={-1} aria-hidden="true">
                <img
                  {...responsiveImage(current.flyerUrl, 360, "(min-width: 768px) 360px, 68vw", { crop: "fill", aspect: 0.8 })}
                  alt=""
                  decoding="async"
                  className="aspect-[4/5] w-full rounded-[4px] object-cover shadow-[0_40px_80px_-20px_rgba(0,0,0,0.9)] ring-1 ring-white/10"
                />
              </Link>
              {parts && (
                <div className="absolute -left-4 top-6 rotate-[4deg] bg-[#f4efe6] px-3 py-2 text-center text-black shadow-[3px_3px_0_rgba(0,0,0,0.4)]">
                  <div className="text-[10px] font-extrabold uppercase tracking-[0.18em]">{parts.weekday}</div>
                  <div className="font-serif text-4xl leading-none">{parts.day}</div>
                  <div className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#E8202A]">{parts.month}</div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
};

export default FeaturedHero;

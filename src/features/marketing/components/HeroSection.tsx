import React, { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import PosterMarquee from "./PosterMarquee";
import { ButtonLink, CONTAINER } from "./landing-ui";

const WORDS = ["Events", "Parties", "Concerts", "Nights out"];

/**
 * The headline's changing word. Every word sits in the same grid cell, invisible,
 * so the cell is always as wide as the longest one and the line never shifts.
 */
const FlipWord: React.FC = () => {
  const reduce = useReducedMotion();
  const [i, setI] = useState(0);
  useEffect(() => {
    if (reduce) return;
    const t = window.setInterval(() => setI((n) => (n + 1) % WORDS.length), 2400);
    return () => window.clearInterval(t);
  }, [reduce]);

  return (
    <span aria-hidden="true" className="relative inline-grid overflow-hidden pb-[0.14em] align-bottom -mb-[0.14em]">
      {WORDS.map((w) => (
        <span key={w} className="invisible col-start-1 row-start-1 whitespace-nowrap">
          {w}
        </span>
      ))}
      <AnimatePresence initial={false}>
        <motion.span
          key={WORDS[i]}
          initial={{ y: "105%", opacity: 0 }}
          animate={{ y: "0%", opacity: 1 }}
          exit={{ y: "-105%", opacity: 0 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="col-start-1 row-start-1 whitespace-nowrap text-[#E8202A]"
        >
          {WORDS[i]}
        </motion.span>
      </AnimatePresence>
    </span>
  );
};

export const HeroSection: React.FC = () => (
  <section className="relative bg-[#0b0b0c] text-white">
    {/* Above the poster row, so a poster dropping in can never sit on top of the buttons. */}
    <div className={`${CONTAINER} relative z-10 pt-12 sm:pt-20`}>
      <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#E8202A]">Discover · Book · Host</p>
      <h1 className="mt-4 font-serif text-[2.6rem] font-normal leading-[1.02] tracking-tight sm:text-6xl lg:text-[5.4rem]">
        <span className="sr-only">Find the events worth showing up for.</span>
        <span aria-hidden="true">
          Find the <FlipWord />
          <br />
          worth showing up for.
        </span>
      </h1>
      <div className="mt-6 flex flex-col gap-6 sm:mt-8 md:flex-row md:items-end md:justify-between">
        <p className="max-w-md text-[15px] leading-relaxed text-neutral-400">
          Randévu is the home for hosting and discovering the best nights out near you. Find a party, grab your ticket, and walk straight in.
        </p>
        <div className="flex flex-wrap gap-3">
          <ButtonLink to="/events">
            Find events <ArrowRight className="h-4 w-4" />
          </ButtonLink>
          <ButtonLink to="/onboarding" variant="outline">
            Host an event
          </ButtonLink>
        </div>
      </div>
    </div>

    <PosterMarquee />
  </section>
);

export default HeroSection;

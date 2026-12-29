import React, { useState } from "react";
import { motion, useReducedMotion, type Variants } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { ButtonLink, CONTAINER, Reveal } from "./landing-ui";

/** Decorative barcode: plain stripes, no data in it. */
const Barcode: React.FC<{ className?: string }> = ({ className = "" }) => (
  <span
    aria-hidden="true"
    className={`block ${className}`}
    style={{
      background:
        "repeating-linear-gradient(90deg,#111 0 2px,transparent 2px 4px,#111 4px 5px,transparent 5px 8px,#111 8px 11px,transparent 11px 13px)",
    }}
  />
);

/**
 * A big ticket. When it scrolls into view the stub tears off along the perforation
 * and falls away, uncovering the button. The stub never takes clicks, so the
 * button works from the first moment, and with reduced motion there is no stub.
 */
/** The stub shudders, then rips away from the top of the perforation and falls. */
const stubVariants: Variants = {
  rest: { rotate: 0, x: 0, y: 0, opacity: 1 },
  torn: {
    rotate: [0, -1.2, 1.4, -0.6, 16],
    x: [0, -3, 3, 0, 70],
    y: [0, 0, 0, 4, 260],
    opacity: [1, 1, 1, 1, 0],
    transition: { duration: 1.35, delay: 0.35, times: [0, 0.12, 0.24, 0.34, 1], ease: "easeIn" },
  },
};

export const FinalCtaSection: React.FC = () => {
  const reduce = useReducedMotion();
  const [gone, setGone] = useState(false);

  return (
    <section className="relative w-full overflow-hidden border-t border-white/[0.06] bg-[#0b0b0c] py-20 text-white sm:py-32">
      <div className={CONTAINER}>
        <Reveal>
          <motion.div
            initial="rest"
            whileInView="torn"
            viewport={{ once: true, amount: 0.6 }}
            className="relative mx-auto grid max-w-5xl md:grid-cols-[minmax(0,1fr)_300px]"
          >
            {/* Main part of the ticket */}
            <div className="relative rounded-t-[6px] bg-[#f4efe6] px-6 pb-10 pt-8 text-black sm:px-12 sm:pb-14 sm:pt-12 md:rounded-l-[6px] md:rounded-tr-none">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#E8202A]">Admit one · Hosts</p>
              <h2 className="mt-4 font-serif text-[2.1rem] font-normal leading-[1.08] tracking-tight sm:text-5xl md:text-6xl">
                Launch your first event in under 2 minutes
              </h2>
              <p className="mt-4 max-w-lg text-[14px] leading-relaxed text-black/65 sm:text-[15px]">
                Build an event page, sell tickets, and run the door from your phone.
              </p>
              <span className="perf-bottom md:hidden" />
              <span className="perf-right hidden md:block" />
              {/* Notches where the perforation meets the edge */}
              <span aria-hidden="true" className="absolute -bottom-3 -left-3 h-6 w-6 rounded-full bg-[#0b0b0c] md:hidden" />
              <span aria-hidden="true" className="absolute -bottom-3 -right-3 h-6 w-6 rounded-full bg-[#0b0b0c] md:hidden" />
              <span aria-hidden="true" className="absolute -right-3 -top-3 hidden h-6 w-6 rounded-full bg-[#0b0b0c] md:block" />
              <span aria-hidden="true" className="absolute -bottom-3 -right-3 hidden h-6 w-6 rounded-full bg-[#0b0b0c] md:block" />
            </div>

            {/* What the stub uncovers */}
            <div className="relative flex min-h-[190px] items-center justify-center p-8">
              <ButtonLink to="/onboarding" className="px-7! py-4! text-[14px]!">
                Create an event <ArrowRight className="h-4 w-4" />
              </ButtonLink>

              {!reduce && !gone && (
                <motion.div
                  aria-hidden="true"
                  variants={stubVariants}
                  onAnimationComplete={(def) => def === "torn" && setGone(true)}
                  style={{ transformOrigin: "0% 0%" }}
                  className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 rounded-b-[6px] bg-[#f4efe6] text-black md:rounded-bl-none md:rounded-r-[6px]"
                >
                  <span className="perf-top md:hidden" />
                  <span className="perf-left hidden md:block" />
                  <span className="text-[11px] font-extrabold uppercase tracking-[0.3em]">Admit one</span>
                  <Barcode className="h-12 w-40" />
                  <span className="font-serif text-2xl leading-none">
                    Randévu<span className="text-[#E8202A]">.</span>
                  </span>
                </motion.div>
              )}
            </div>
          </motion.div>
        </Reveal>
      </div>
    </section>
  );
};

export default FinalCtaSection;

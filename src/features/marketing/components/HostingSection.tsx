import React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import images from "@/assets/images";
import { ButtonLink, CONTAINER, Reveal } from "./landing-ui";

/**
 * The photo runs edge to edge. The words sit in the same max-w-7xl container as
 * the header: heading top left, paragraph bottom right.
 */
export const HostingSection: React.FC = () => {
  const reduce = useReducedMotion();
  return (
    <section className="relative w-full overflow-hidden border-t border-white/[0.06] bg-[#0b0b0c] text-white">
      <div className="absolute inset-0 z-0 overflow-hidden">
        <motion.img
          initial={reduce ? false : { scale: 1.08, opacity: 0.2 }}
          whileInView={{ scale: 1, opacity: 0.45 }}
          viewport={{ once: true }}
          transition={{ duration: 1.4, ease: "easeOut" }}
          src={images.hostingStage}
          alt=""
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover object-center brightness-75 contrast-125"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0b0b0c] via-transparent to-[#0b0b0c]/90" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0b0b0c]/85 via-transparent to-[#0b0b0c]/75" />
      </div>

      <div className={`${CONTAINER} relative z-10 flex min-h-[560px] flex-col justify-between py-14 sm:min-h-[660px] sm:py-20 lg:min-h-[740px]`}>
        <Reveal className="max-w-xl">
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#E8202A]">For hosts</p>
          <h2 className="mt-3 font-serif text-4xl font-normal leading-[1.08] tracking-tight sm:text-5xl md:text-6xl">
            Built for <span className="text-[#E8202A]">hosting</span>
            <br />
            the proper events
          </h2>
          <ButtonLink to="/onboarding" className="mt-7 sm:mt-9">
            Start hosting <ArrowRight className="h-4 w-4" />
          </ButtonLink>
        </Reveal>

        <Reveal delay={0.15} className="mt-16 max-w-sm self-end text-right sm:mt-24 sm:max-w-md">
          <p className="text-[14px] leading-relaxed text-neutral-300 sm:text-base">
            Create an event in under two minutes, sell tickets, manage the door, and keep the vibe going, without the usual chaos.
          </p>
        </Reveal>
      </div>
    </section>
  );
};

export default HostingSection;

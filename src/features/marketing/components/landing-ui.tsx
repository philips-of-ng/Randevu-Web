import React from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";

/** Same width and side padding as the header, so every section's edges line up with it. */
export const CONTAINER = "mx-auto w-full max-w-7xl px-4 sm:px-6";

const BUTTON = {
  primary: "bg-white text-black hover:bg-[#E8202A] hover:text-white",
  outline: "border border-white/20 text-white hover:border-[#E8202A] hover:bg-[#E8202A]",
} as const;

/** Square button-style link, as on the Discover page: white, red on hover. No glow. */
export const ButtonLink: React.FC<{
  to: string;
  variant?: keyof typeof BUTTON;
  className?: string;
  children: React.ReactNode;
}> = ({ to, variant = "primary", className = "", children }) => (
  <Link
    to={to}
    className={`inline-flex items-center justify-center gap-2 px-5 py-3 text-[13px] font-bold tracking-wide transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E8202A] ${BUTTON[variant]} ${className}`}
  >
    {children}
  </Link>
);

/** Slides a section in the first time it scrolls into view. Transform and opacity only. */
export const Reveal: React.FC<{ children: React.ReactNode; className?: string; delay?: number }> = ({ children, className = "", delay = 0 }) => {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -12% 0px" }}
      transition={{ duration: 0.7, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

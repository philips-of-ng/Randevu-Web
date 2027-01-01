import React from "react";
import { motion, useReducedMotion } from "framer-motion";

/** Editorial section header: small index label, serif title, optional line under it, action on the right. */
export const SectionHeading: React.FC<{
  label?: string;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
  id?: string;
}> = ({ label, title, subtitle, action, id }) => {
  const reduceMotion = useReducedMotion();
  return (
    <div className="mb-6 flex items-end justify-between gap-4">
      <motion.div
        initial={reduceMotion ? false : { opacity: 0, x: -16 }}
        whileInView={{ opacity: 1, x: 0 }}
        viewport={{ once: true, margin: "-40px" }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="min-w-0"
      >
        {label && (
          <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.22em] text-[#ff4d55]">{label}</p>
        )}
        <h2 id={id} className="font-serif text-3xl leading-none text-white sm:text-[2.6rem]">
          {title}
        </h2>
        {subtitle && <p className="mt-2 text-[13px] text-neutral-400">{subtitle}</p>}
      </motion.div>
      {action}
    </div>
  );
};

export default SectionHeading;

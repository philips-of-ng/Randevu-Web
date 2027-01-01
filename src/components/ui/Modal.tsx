import React, { useEffect, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, X } from "lucide-react";

/** Bottom sheet on phones, centred dialog on larger screens. Escape and the backdrop close it. */
export const Modal: React.FC<{
  open: boolean;
  title: string;
  subtitle?: React.ReactNode;
  onClose: () => void;
  busy?: boolean;
  wide?: boolean;
  children: React.ReactNode;
}> = ({ open, title, subtitle, onClose, busy, wide, children }) => {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", onKey);
    const previous = document.activeElement as HTMLElement | null;
    window.setTimeout(() => panel.current?.querySelector<HTMLElement>("input, textarea, select, button:not([aria-label='Close'])")?.focus(), 30);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, [open, busy, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[60] flex items-end justify-center overflow-y-auto bg-black/80 backdrop-blur-sm sm:items-center sm:p-4"
          onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}
        >
          <motion.div
            ref={panel}
            initial={{ y: 32, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 32, opacity: 0 }}
            transition={{ type: "spring", stiffness: 380, damping: 34 }}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className={`max-h-[92vh] w-full overflow-y-auto border border-white/10 bg-[#111113] p-6 shadow-2xl shadow-black/60 sm:p-7 ${wide ? "sm:max-w-2xl" : "sm:max-w-md"}`}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h3 className="font-serif text-3xl leading-none text-white">{title}</h3>
                {subtitle && <div className="mt-2 text-[13px] leading-relaxed text-neutral-400">{subtitle}</div>}
              </div>
              <button type="button" aria-label="Close" disabled={busy} onClick={onClose} className="-mr-2 -mt-2 cursor-pointer p-2 text-neutral-500 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export const FormError: React.FC<{ text: string | null | undefined }> = ({ text }) =>
  text ? (
    <p role="alert" className="mt-4 flex items-start gap-2 text-[13px] text-[#ff4d55]">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      {text}
    </p>
  ) : null;

export const fieldLabel = "text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500";
export const fieldInput =
  "w-full border border-white/10 bg-white/[0.03] px-3.5 py-3 text-[14px] text-white outline-none transition-colors placeholder:text-neutral-600 focus:border-white/40";
export const primaryButton =
  "inline-flex cursor-pointer items-center justify-center gap-2 bg-white px-5 py-3 text-[13px] font-bold uppercase tracking-[0.12em] text-black transition hover:bg-neutral-200 disabled:cursor-not-allowed disabled:opacity-50";
export const ghostButton =
  "inline-flex cursor-pointer items-center justify-center gap-2 border border-white/15 px-5 py-3 text-[13px] font-bold uppercase tracking-[0.12em] text-white transition hover:border-white/40 disabled:cursor-not-allowed disabled:opacity-50";

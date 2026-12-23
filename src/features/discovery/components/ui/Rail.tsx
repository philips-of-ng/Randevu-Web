import React, { useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import SectionHeading from "./SectionHeading";

/** Horizontally scrolling row of cards with desktop arrow controls. */
export const Rail: React.FC<{ label?: string; title: React.ReactNode; children: React.ReactNode }> = ({
  label,
  title,
  children,
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const scroll = (dir: 1 | -1) => {
    const el = ref.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: "smooth" });
  };
  const arrow =
    "hidden h-10 w-10 cursor-pointer items-center justify-center border border-white/15 text-white transition hover:border-white hover:bg-white hover:text-black md:flex";

  return (
    <section className="mx-auto max-w-7xl px-4 sm:px-6">
      <SectionHeading
        label={label}
        title={title}
        action={
          <div className="flex gap-2">
            <button type="button" onClick={() => scroll(-1)} className={arrow} aria-label="Scroll left">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button type="button" onClick={() => scroll(1)} className={arrow} aria-label="Scroll right">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        }
      />
      <div
        ref={ref}
        className="scrollbar-hide -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-4 px-4 pb-2 sm:-mx-6 sm:scroll-px-6 sm:px-6 sm:gap-5"
      >
        {React.Children.map(children, (child) => (
          <div className="w-[62%] shrink-0 snap-start sm:w-[36%] md:w-[27%] lg:w-[22%]">{child}</div>
        ))}
      </div>
    </section>
  );
};

export default Rail;

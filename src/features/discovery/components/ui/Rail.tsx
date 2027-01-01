import React, { useId, useRef } from "react";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import SectionHeading from "./SectionHeading";

/** "See all" link-style button that sits on the right of a section heading. */
export const SeeAllButton: React.FC<{ onClick: () => void; label?: string; describedBy?: string }> = ({
  onClick,
  label = "See all",
  describedBy,
}) => (
  <button
    type="button"
    onClick={onClick}
    aria-describedby={describedBy}
    className="group inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap py-2 text-[13px] font-semibold text-white underline-offset-4 hover:underline"
  >
    {label}
    <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" aria-hidden="true" />
  </button>
);

const WIDTHS = {
  poster: "w-[62%] sm:w-[36%] md:w-[27%] lg:w-[22%]",
  posterLg: "w-[74%] sm:w-[42%] md:w-[31%] lg:w-[26%]",
  wide: "w-[86%] sm:w-[62%] md:w-[46%] lg:w-[38%]",
  tile: "w-[42%] sm:w-[28%] md:w-[20%] lg:w-[16%]",
  host: "w-[30%] sm:w-[20%] md:w-[15%] lg:w-[12%]",
} as const;

/**
 * A headed section with a horizontally scrolling row of cards. The row is a list,
 * the arrows are real buttons, and "See all" opens the full list in the results grid.
 */
export const Rail: React.FC<{
  label?: string;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  onSeeAll?: () => void;
  seeAllLabel?: string;
  /** Shown between the heading and the row, e.g. city pills. */
  toolbar?: React.ReactNode;
  width?: keyof typeof WIDTHS;
}> = ({ label, title, subtitle, children, onSeeAll, seeAllLabel, toolbar, width = "poster" }) => {
  const ref = useRef<HTMLUListElement>(null);
  const headingId = useId();
  const listId = useId();
  const scroll = (dir: 1 | -1) => {
    const el = ref.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: "smooth" });
  };
  const arrow =
    "hidden h-10 w-10 cursor-pointer items-center justify-center border border-white/15 text-white transition hover:border-white hover:bg-white hover:text-black md:flex";
  const items = React.Children.toArray(children).filter(Boolean);
  if (!items.length) return null;

  return (
    <section aria-labelledby={headingId} className="mx-auto max-w-7xl px-4 sm:px-6">
      <SectionHeading
        id={headingId}
        label={label}
        title={title}
        subtitle={subtitle}
        action={
          <div className="flex items-center gap-3">
            {onSeeAll && <SeeAllButton onClick={onSeeAll} label={seeAllLabel} describedBy={headingId} />}
            {items.length > 3 && (
              <div className="flex gap-2">
                <button type="button" onClick={() => scroll(-1)} className={arrow} aria-label="Scroll left" aria-controls={listId}>
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => scroll(1)} className={arrow} aria-label="Scroll right" aria-controls={listId}>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        }
      />
      {toolbar}
      <ul
        id={listId}
        ref={ref}
        className="scrollbar-hide -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-4 px-4 pb-2 pt-1 sm:-mx-6 sm:scroll-px-6 sm:px-6 sm:gap-5"
      >
        {items.map((child, i) => (
          <li key={(child as React.ReactElement).key ?? i} className={`shrink-0 snap-start ${WIDTHS[width]}`}>
            {child}
          </li>
        ))}
      </ul>
    </section>
  );
};

export default Rail;

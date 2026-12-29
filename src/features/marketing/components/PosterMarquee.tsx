import React, { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { useReducedMotion } from "framer-motion";
import posters from "@/assets/images/posters";

/** Pixels per second. The same on every screen size. */
const SPEED = 36;
const DROP_STAGGER_MS = 70;
/** The row starts moving once every poster has dropped in. */
const START_AFTER_MS = posters.length * DROP_STAGGER_MS + 650;
/** Small alternating tilt, in degrees. */
const TILTS = [-2.2, 1.6, -1.4, 2.4, -1.8, 1.2];

/**
 * An endless row of tall posters drifting right to left.
 *
 * Identical sets sit side by side, and each set carries its own trailing gap, so
 * one set's width is exactly the distance before the row repeats. The track moves
 * and wraps by that width, so there is never a visible jump. There are three sets:
 * the middle one is the real, focusable one, and the copies either side mean a
 * focused poster can always be brought into view without wrapping it away. Only
 * transform and opacity change, the loop sleeps while the row is off screen, and
 * with reduced motion the row stands still.
 */
export const PosterMarquee: React.FC = () => {
  const reduce = useReducedMotion();
  const wrapRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const setRef = useRef<HTMLUListElement>(null);
  const focused = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const track = trackRef.current;
    const set = setRef.current;
    if (reduce || !wrap || !track || !set) {
      if (track) track.style.transform = "";
      return;
    }

    let width = set.offsetWidth;
    const ro = new ResizeObserver(() => {
      width = set.offsetWidth;
    });
    ro.observe(set);

    let x = -width;
    let v = 0;
    let last = performance.now();
    const startAt = last + START_AFTER_MS;
    let raf = 0;

    // Ask the browser whether the row is hovered, rather than trusting enter and leave
    // events. Only on devices that can hover: a tap on a phone must not stop the row.
    const canHover = window.matchMedia("(hover: hover)");

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const paused = focused.current !== null || (canHover.matches && wrap.matches(":hover"));
      const target = now < startAt || paused ? 0 : SPEED;
      // Ease toward the target speed, so stopping and starting feel soft.
      v += (target - v) * (1 - Math.exp(-dt * 3.2));
      let move = v * dt;
      // Keep a keyboard-focused poster fully on screen.
      const el = focused.current;
      if (el) {
        const r = el.getBoundingClientRect();
        const c = wrap.getBoundingClientRect();
        const margin = Math.min(96, c.width * 0.12);
        const need = r.left < c.left + margin ? r.left - (c.left + margin) : r.right > c.right - margin ? r.right - (c.right - margin) : 0;
        if (need) move += Math.abs(need) < 0.5 ? need : need * (1 - Math.exp(-dt * 9));
      }
      x -= move;
      if (width > 0) {
        if (el) {
          // Hold still under the focused poster; only wrap if a gap would open at an edge.
          while (x > 0) x -= width;
          while (x + 3 * width < wrap.clientWidth) x += width;
        } else {
          while (x <= -2 * width) x += width;
          while (x > 0) x -= width;
        }
      }
      track.style.transform = `translate3d(${x.toFixed(2)}px,0,0)`;
      raf = requestAnimationFrame(tick);
    };

    // Only run while the row is on screen.
    // One callback can carry several entries; the last one is the current state.
    const io = new IntersectionObserver((entries) => {
      cancelAnimationFrame(raf);
      if (entries[entries.length - 1].isIntersecting) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    });
    io.observe(wrap);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
    };
  }, [reduce]);

  const onFocus = (e: React.FocusEvent<HTMLElement>) => {
    if (e.target.matches(":focus-visible")) focused.current = e.target;
  };
  const onBlur = (e: React.FocusEvent) => {
    if (!wrapRef.current?.contains(e.relatedTarget as Node | null)) focused.current = null;
  };

  return (
    <div
      ref={wrapRef}
      className={`relative py-10 sm:py-14 ${reduce ? "scrollbar-hide overflow-x-auto" : "overflow-x-clip"}`}
      onFocus={onFocus}
      onBlur={onBlur}
    >
      <div ref={trackRef} className="flex w-max will-change-transform">
        {/* With reduced motion: one still set that scrolls natively, so focus can reach every poster. */}
        {(reduce ? [1] : [0, 1, 2]).map((copy) => (
          <ul
            key={copy}
            ref={copy === 1 ? setRef : undefined}
            aria-hidden={copy !== 1 || undefined}
            aria-label={copy === 1 ? "Nights out on Randévu" : undefined}
            className="flex shrink-0 gap-3 pr-3 sm:gap-5 sm:pr-5"
          >
            {posters.map((p, i) => {
              const hidden = copy !== 1;
              const tilt = TILTS[i % TILTS.length];
              return (
                <li
                  key={p.src + copy}
                  className={reduce ? "" : "poster-drop"}
                  style={{ animationDelay: `${i * DROP_STAGGER_MS}ms`, ["--tilt" as string]: `${tilt}deg` }}
                >
                  <Link
                    to="/events"
                    tabIndex={hidden ? -1 : undefined}
                    aria-label={hidden ? undefined : `${p.tag}: ${p.alt}. Browse events`}
                    className="group block outline-none"
                  >
                    <div className="poster-tilt relative w-[148px] sm:w-[190px] lg:w-[220px] 2xl:w-[250px]">
                      {/* The glow is pre-drawn and only its opacity changes. */}
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 rounded-[6px] opacity-0 shadow-[0_26px_60px_-14px_rgba(232,32,42,0.7)] transition-opacity duration-500 group-hover:opacity-100 group-focus-visible:opacity-100"
                      />
                      <div className="relative aspect-[4/5] overflow-hidden rounded-[5px] bg-neutral-900 ring-1 ring-white/10 group-focus-visible:ring-2 group-focus-visible:ring-[#E8202A]">
                        <img
                          src={p.src}
                          alt=""
                          width={480}
                          height={600}
                          draggable={false}
                          loading={hidden || i > 7 ? "lazy" : "eager"}
                          decoding="async"
                          className="h-full w-full select-none object-cover"
                        />
                        <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/60 to-transparent" />
                      </div>
                      <span
                        aria-hidden="true"
                        className="ticket-stub absolute left-0 top-3 flex items-center gap-2 bg-[#f4efe6] py-1 pl-2.5 pr-3 text-[9px] font-extrabold uppercase tracking-[0.18em] text-black shadow-[2px_2px_0_rgba(0,0,0,0.35)] sm:text-[10px]"
                      >
                        <span className="h-1.5 w-1.5 rounded-full bg-[#E8202A]" />
                        <span className="border-l border-dashed border-black/30 pl-2">{p.tag}</span>
                      </span>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        ))}
      </div>

      {/* Fade both edges into the page. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 w-12 bg-gradient-to-r from-[#0b0b0c] to-transparent sm:w-32 lg:w-48" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-[#0b0b0c] to-transparent sm:w-32 lg:w-48" />
    </div>
  );
};

export default PosterMarquee;

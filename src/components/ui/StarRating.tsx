import React, { useState } from "react";
import { Star } from "lucide-react";

/** Read-only stars (supports halves by rounding to the nearest half). */
export const Stars: React.FC<{ value: number; size?: number; className?: string }> = ({ value, size = 14, className = "" }) => {
  const rounded = Math.round(value * 2) / 2;
  return (
    <span className={`inline-flex items-center gap-0.5 ${className}`} aria-label={`${value.toFixed(1)} out of 5 stars`} role="img">
      {[1, 2, 3, 4, 5].map((n) => {
        const fill = rounded >= n ? 1 : rounded >= n - 0.5 ? 0.5 : 0;
        return (
          <span key={n} className="relative inline-block" style={{ width: size, height: size }} aria-hidden="true">
            <Star className="absolute inset-0 text-neutral-700" style={{ width: size, height: size }} />
            {fill > 0 && (
              <span className="absolute inset-0 overflow-hidden" style={{ width: fill === 1 ? size : size / 2 }}>
                <Star className="fill-amber-300 text-amber-300" style={{ width: size, height: size }} />
              </span>
            )}
          </span>
        );
      })}
    </span>
  );
};

/** Pick 1 to 5 stars. Arrow keys work once focused. */
export const StarInput: React.FC<{ value: number; onChange: (n: number) => void; disabled?: boolean }> = ({ value, onChange, disabled }) => {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  const words = ["", "Poor", "Fair", "Good", "Great", "Amazing"];
  return (
    <div className="flex items-center gap-3">
      <div
        role="radiogroup"
        aria-label="Your rating"
        className="flex items-center gap-1"
        onMouseLeave={() => setHover(0)}
        onKeyDown={(e) => {
          if (disabled) return;
          if (e.key === "ArrowRight" || e.key === "ArrowUp") { e.preventDefault(); onChange(Math.min(5, (value || 0) + 1)); }
          if (e.key === "ArrowLeft" || e.key === "ArrowDown") { e.preventDefault(); onChange(Math.max(1, (value || 1) - 1)); }
        }}
      >
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} star${n === 1 ? "" : "s"}`}
            tabIndex={value === n || (!value && n === 1) ? 0 : -1}
            disabled={disabled}
            onMouseEnter={() => setHover(n)}
            onClick={() => onChange(n)}
            className="cursor-pointer p-0.5 transition-transform hover:scale-110 disabled:cursor-default"
          >
            <Star className={`h-7 w-7 transition-colors ${shown >= n ? "fill-amber-300 text-amber-300" : "text-neutral-600"}`} />
          </button>
        ))}
      </div>
      <span className="min-w-[4rem] text-[13px] font-semibold text-neutral-300" aria-live="polite">{words[shown] || ""}</span>
    </div>
  );
};

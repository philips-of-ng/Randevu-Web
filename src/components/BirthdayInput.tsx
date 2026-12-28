import React, { useRef } from "react";
import type { BirthdayParts } from "@/lib/dates";

/**
 * Date of birth typed as MM / DD / YYYY. Moves to the next box when one is full,
 * back on Backspace in an empty box, and accepts a pasted "07/04/1996".
 */
export const BirthdayInput: React.FC<{
  value: BirthdayParts;
  onChange: (next: BirthdayParts) => void;
  invalid?: boolean;
  autoFocus?: boolean;
  /** "pill" matches onboarding; "box" matches the profile forms. */
  look?: "pill" | "box";
  onEnter?: () => void;
}> = ({ value, onChange, invalid, autoFocus, look = "pill", onEnter }) => {
  const monthRef = useRef<HTMLInputElement>(null);
  const dayRef = useRef<HTMLInputElement>(null);
  const yearRef = useRef<HTMLInputElement>(null);

  const digits = (s: string, n: number) => s.replace(/\D/g, "").slice(0, n);

  const onPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData("text").trim();
    const m = /^(\d{1,2})[/.\-\s](\d{1,2})[/.\-\s](\d{4})$/.exec(text);
    if (!m) return;
    e.preventDefault();
    onChange({ month: m[1].padStart(2, "0"), day: m[2].padStart(2, "0"), year: m[3] });
    yearRef.current?.focus();
  };

  const keyDown = (prev: React.RefObject<HTMLInputElement>, empty: boolean) => (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && empty) prev.current?.focus();
    if (e.key === "Enter") onEnter?.();
  };

  const box =
    look === "pill"
      ? `flex items-center justify-center rounded-full border bg-neutral-900/60 py-3.5 px-6 text-base font-medium tabular-nums text-white transition-all ${
          invalid
            ? "border-rose-500/80 shadow-[0_0_15px_rgba(244,63,94,0.2)]"
            : "border-neutral-800 focus-within:border-neutral-500 focus-within:ring-1 focus-within:ring-neutral-500"
        }`
      : `inline-flex items-center border bg-white/[0.04] px-3 py-2 text-[15px] tabular-nums text-white ${
          invalid ? "border-[#E8202A]" : "border-white/20 focus-within:border-white"
        }`;

  const field = "bg-transparent text-center text-white placeholder-neutral-500 outline-none";

  return (
    <div role="group" aria-label="Date of birth, month day year" className={box}>
      <input
        ref={monthRef}
        type="text"
        inputMode="numeric"
        autoComplete="bday-month"
        aria-label="Month (MM)"
        placeholder="MM"
        value={value.month}
        autoFocus={autoFocus}
        onPaste={onPaste}
        onChange={(e) => {
          const month = digits(e.target.value, 2);
          onChange({ ...value, month });
          // "2" through "9" can only be a single-digit month.
          if (month.length === 2 || (month.length === 1 && Number(month) > 1)) {
            if (month.length === 1) onChange({ ...value, month: `0${month}` });
            dayRef.current?.focus();
          }
        }}
        onKeyDown={(e) => e.key === "Enter" && onEnter?.()}
        className={`w-10 ${field}`}
      />
      <span className="text-neutral-500">/</span>
      <input
        ref={dayRef}
        type="text"
        inputMode="numeric"
        autoComplete="bday-day"
        aria-label="Day (DD)"
        placeholder="DD"
        value={value.day}
        onPaste={onPaste}
        onChange={(e) => {
          const day = digits(e.target.value, 2);
          onChange({ ...value, day });
          if (day.length === 2 || (day.length === 1 && Number(day) > 3)) {
            if (day.length === 1) onChange({ ...value, day: `0${day}` });
            yearRef.current?.focus();
          }
        }}
        onKeyDown={keyDown(monthRef, !value.day)}
        className={`w-10 ${field}`}
      />
      <span className="text-neutral-500">/</span>
      <input
        ref={yearRef}
        type="text"
        inputMode="numeric"
        autoComplete="bday-year"
        aria-label="Year (YYYY)"
        placeholder="YYYY"
        value={value.year}
        onPaste={onPaste}
        onChange={(e) => onChange({ ...value, year: digits(e.target.value, 4) })}
        onKeyDown={keyDown(dayRef, !value.year)}
        className={`w-16 ${field}`}
      />
    </div>
  );
};

export default BirthdayInput;

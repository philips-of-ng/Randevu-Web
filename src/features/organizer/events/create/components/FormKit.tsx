import React, { useId } from "react";
import { AlertCircle, Calendar, Clock } from "lucide-react";

export function inputClass(error?: string, extra = "") {
  return [
    "w-full rounded-xl border bg-neutral-950/70 px-3.5 py-2.5 text-sm text-white placeholder-neutral-600 outline-none transition-colors",
    "focus:border-neutral-400 focus:ring-4 focus:ring-white/5 disabled:opacity-50 [color-scheme:dark]",
    error ? "border-rose-500/70" : "border-neutral-800 hover:border-neutral-700",
    extra,
  ].join(" ");
}

export function Section({
  title,
  description,
  icon,
  action,
  children,
}: {
  title: string;
  description?: React.ReactNode;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-neutral-800/80 bg-neutral-900/30 p-5 sm:p-6">
      <header className="mb-5 flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          {icon && (
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-neutral-800 bg-neutral-950 text-neutral-300">
              {icon}
            </span>
          )}
          <div>
            <h3 className="text-[15px] font-semibold text-white">{title}</h3>
            {description && <p className="mt-0.5 text-xs leading-relaxed text-neutral-400">{description}</p>}
          </div>
        </div>
        {action}
      </header>
      <div className="space-y-5">{children}</div>
    </section>
  );
}

export function FieldError({ message, id }: { message?: string; id?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="mt-1.5 flex items-start gap-1.5 text-xs text-rose-400">
      <AlertCircle className="mt-px h-3.5 w-3.5 shrink-0" />
      <span>{message}</span>
    </p>
  );
}

export function Field({
  label,
  hint,
  error,
  required,
  optional,
  counter,
  children,
  htmlFor,
}: {
  label: string;
  hint?: React.ReactNode;
  error?: string;
  required?: boolean;
  optional?: boolean;
  counter?: string;
  children: React.ReactNode;
  htmlFor?: string;
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <label htmlFor={htmlFor} className="text-[13px] font-medium text-neutral-200">
          {label}
          {required && <span className="ml-0.5 text-brand-red">*</span>}
          {optional && <span className="ml-1.5 text-xs font-normal text-neutral-500">Optional</span>}
        </label>
        {counter && <span className="text-[11px] tabular-nums text-neutral-500">{counter}</span>}
      </div>
      {children}
      {error ? <FieldError message={error} /> : hint ? <p className="mt-1.5 text-xs text-neutral-500">{hint}</p> : null}
    </div>
  );
}

export function TextInput({
  error,
  className = "",
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { error?: string }) {
  return <input {...props} aria-invalid={!!error || undefined} className={inputClass(error, className)} />;
}

export interface ChoiceOption<T extends string> {
  value: T;
  label: string;
  description?: string;
  icon?: React.ReactNode;
}

/** Card-style radio group. */
export function ChoiceCards<T extends string>({
  value,
  options,
  onChange,
  columns = 2,
  ariaLabel,
}: {
  value: T;
  options: ChoiceOption<T>[];
  onChange: (v: T) => void;
  columns?: 2 | 3;
  ariaLabel: string;
}) {
  return (
    <div role="radiogroup" aria-label={ariaLabel} className={`grid gap-2.5 ${columns === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={`group relative flex items-start gap-3 rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
              active
                ? "border-white/80 bg-white/[0.06] ring-1 ring-white/30"
                : "border-neutral-800 bg-neutral-950/50 hover:border-neutral-600"
            }`}
          >
            <span
              className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                active ? "border-white bg-white" : "border-neutral-600"
              }`}
            >
              {active && <span className="h-1.5 w-1.5 rounded-full bg-black" />}
            </span>
            <span className="min-w-0">
              <span className="flex items-center gap-1.5 text-[13px] font-medium text-white">
                {o.icon}
                {o.label}
              </span>
              {o.description && <span className="mt-0.5 block text-xs leading-snug text-neutral-400">{o.description}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  ariaLabel: string;
}) {
  return (
    <div role="radiogroup" aria-label={ariaLabel} className="inline-flex rounded-xl border border-neutral-800 bg-neutral-950 p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
            o.value === value ? "bg-white text-black shadow" : "text-neutral-400 hover:text-white"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  description?: string;
}) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <label htmlFor={id} className="text-[13px] font-medium text-white cursor-pointer">
          {label}
        </label>
        {description && <p className="mt-0.5 text-xs text-neutral-400">{description}</p>}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors cursor-pointer ${checked ? "bg-brand-red" : "bg-neutral-700"}`}
      >
        <span className={`absolute left-1 top-1 h-4 w-4 rounded-full bg-white shadow transition-transform ${checked ? "translate-x-5" : ""}`} />
      </button>
    </div>
  );
}

export function DateTimeField({
  label,
  date,
  time,
  onChange,
  error,
  hint,
  required,
  minDate,
  invalid,
}: {
  label: string;
  date: string;
  time: string;
  onChange: (next: { date: string; time: string }) => void;
  error?: string;
  /** Highlight without a message (the message is shown elsewhere). */
  invalid?: boolean;
  hint?: React.ReactNode;
  required?: boolean;
  minDate?: string;
}) {
  const id = useId();
  const bad = error || (invalid ? " " : undefined);
  return (
    <Field label={label} error={error} hint={hint} required={required} htmlFor={`${id}-d`}>
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <div className="relative">
          <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
          <input
            id={`${id}-d`}
            type="date"
            value={date}
            min={minDate}
            onChange={(e) => onChange({ date: e.target.value, time })}
            aria-invalid={!!bad || undefined}
            className={inputClass(bad, "pl-9 cursor-pointer")}
          />
        </div>
        <div className="relative w-[132px]">
          <Clock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
          <input
            type="time"
            aria-label={`${label} time`}
            value={time}
            onChange={(e) => onChange({ date, time: e.target.value })}
            aria-invalid={!!bad || undefined}
            className={inputClass(bad, "pl-9 cursor-pointer")}
          />
        </div>
      </div>
    </Field>
  );
}

export const stepMotion = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -8 },
  transition: { duration: 0.2 },
};

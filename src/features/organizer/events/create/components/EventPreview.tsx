import React from "react";
import { CalendarDays, ImageIcon, MapPin, Video } from "lucide-react";
import type { CreateEventFormData } from "../types";
import { formatDateTime, getEventWindow, getSalesWindow } from "../lib/schedule";
import { tierPrice } from "../lib/validation";

export function priceLabel(form: CreateEventFormData): string {
  const prices = form.tiers.map(tierPrice);
  if (prices.length === 0) return "";
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  if (max === 0) return "Free";
  const fmt = (n: number) => `$${n % 1 === 0 ? n.toFixed(0) : n.toFixed(2)}`;
  return min === max ? fmt(min) : `From ${min === 0 ? "Free" : fmt(min)}`;
}

export function locationLabel(form: CreateEventFormData): string {
  if (form.isVirtual) return "Online event";
  return [form.venueName.trim() || form.streetAddress.trim(), form.city.trim()].filter(Boolean).join(", ") || "Location to be added";
}

export const EventPreview: React.FC<{ form: CreateEventFormData }> = ({ form }) => {
  const { start } = getEventWindow(form);
  const { salesStart } = getSalesWindow(form);
  const salesLabel =
    form.salesStartMode === "on-publish"
      ? "On sale when published"
      : salesStart
      ? `On sale ${salesStart.toLocaleDateString(undefined, { month: "short", day: "numeric" })}`
      : "Sale date not set";

  return (
    <div className="overflow-hidden rounded-2xl border border-neutral-800 bg-neutral-950 shadow-2xl shadow-black/60">
      <div className="relative aspect-[4/5] w-full bg-neutral-900">
        {form.flyerUrl ? (
          <img src={form.flyerUrl} alt="" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[radial-gradient(circle_at_30%_20%,rgba(232,32,42,0.25),transparent_60%),radial-gradient(circle_at_80%_90%,rgba(245,158,11,0.15),transparent_55%)] text-neutral-500">
            <ImageIcon className="h-7 w-7" />
            <span className="text-xs">Your flyer appears here</span>
          </div>
        )}
        <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/90 to-transparent" />
        {form.eventType && (
          <span className="absolute left-3 top-3 rounded-full border border-white/10 bg-black/60 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-white backdrop-blur">
            {form.eventType}
          </span>
        )}
        <span className="absolute right-3 top-3 rounded-full bg-brand-red px-2.5 py-1 text-[10px] font-semibold text-white">{priceLabel(form)}</span>
        <div className="absolute inset-x-0 bottom-0 p-4">
          <h3 className="line-clamp-2 font-serif text-xl leading-tight text-white">{form.title.trim() || "Your event name"}</h3>
        </div>
      </div>
      <div className="space-y-2 p-4 text-xs text-neutral-300">
        <p className="flex items-center gap-2">
          <CalendarDays className="h-3.5 w-3.5 shrink-0 text-neutral-500" />
          {start ? formatDateTime(start) : "Date and time to be added"}
        </p>
        <p className="flex items-center gap-2">
          {form.isVirtual ? <Video className="h-3.5 w-3.5 shrink-0 text-neutral-500" /> : <MapPin className="h-3.5 w-3.5 shrink-0 text-neutral-500" />}
          <span className="truncate">{locationLabel(form)}</span>
        </p>
        <div className="flex items-center justify-between border-t border-neutral-900 pt-3">
          <span className="text-neutral-500">{salesLabel}</span>
          <span className="rounded-lg bg-white px-3 py-1.5 text-[11px] font-semibold text-black">Get tickets</span>
        </div>
      </div>
    </div>
  );
};

export default EventPreview;

import React from "react";
import type { CreateEventFormData } from "../types";
import { formatDateTime, getEventWindow, getSalesWindow } from "../lib/schedule";

/**
 * Two bands on one axis: when tickets are on sale, and when the event runs.
 * Makes the difference between the two sets of dates obvious at a glance.
 */
export const SalesTimeline: React.FC<{ form: CreateEventFormData; compact?: boolean }> = ({ form, compact }) => {
  const now = new Date();
  const { start, end } = getEventWindow(form);
  const { salesStart, salesEnd } = getSalesWindow(form, now);
  if (!start || !end || end <= start) return null;

  const axisStart = Math.min(salesStart?.getTime() ?? now.getTime(), now.getTime(), start.getTime());
  const axisEnd = end.getTime();
  const span = Math.max(1, axisEnd - axisStart);
  const pct = (t: number) => Math.min(100, Math.max(0, ((t - axisStart) / span) * 100));

  const salesOk = salesStart && salesEnd && salesEnd > salesStart;
  const sLeft = salesOk ? pct(salesStart!.getTime()) : 0;
  const sWidth = salesOk ? Math.max(1.5, pct(salesEnd!.getTime()) - sLeft) : 0;
  const eLeft = pct(start.getTime());
  const eWidth = Math.max(2, pct(end.getTime()) - eLeft);

  const opensLabel = form.salesStartMode === "on-publish" ? "When you publish" : formatDateTime(salesStart);

  return (
    <div className={`rounded-xl border border-neutral-800 bg-neutral-950/60 ${compact ? "p-3" : "p-4"}`}>
      <div className="relative h-9">
        <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-neutral-800" />
        {salesOk && (
          <div
            className="absolute top-1 h-3 rounded-full bg-gradient-to-r from-brand-red/70 to-brand-red shadow-[0_0_14px_rgba(232,32,42,0.45)]"
            style={{ left: `${sLeft}%`, width: `${sWidth}%` }}
            title="Ticket sales"
          />
        )}
        <div
          className="absolute bottom-1 h-3 rounded-full bg-white"
          style={{ left: `${eLeft}%`, width: `${eWidth}%` }}
          title="Event"
        />
        <div className="absolute top-0 h-full w-px bg-amber-400/70" style={{ left: `${pct(now.getTime())}%` }} title="Now" />
      </div>
      <div className={`mt-3 grid gap-3 text-xs ${compact ? "grid-cols-1" : "sm:grid-cols-2"}`}>
        <div className="flex items-start gap-2">
          <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-brand-red" />
          <div>
            <p className="font-medium text-white">Ticket sales</p>
            <p className="text-neutral-400">
              {salesOk ? (
                <>
                  {opensLabel} → {formatDateTime(salesEnd)}
                </>
              ) : (
                "Set when sales open and close"
              )}
            </p>
          </div>
        </div>
        <div className="flex items-start gap-2">
          <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-white" />
          <div>
            <p className="font-medium text-white">The event</p>
            <p className="text-neutral-400">
              {formatDateTime(start)} → {formatDateTime(end)}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SalesTimeline;

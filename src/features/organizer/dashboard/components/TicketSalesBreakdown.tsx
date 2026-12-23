import React, { useMemo } from "react";

export interface TierSaleItem {
  id?: string;
  tier: string;
  sold: number;
  revenue?: number;
}

interface TicketSalesBreakdownProps {
  tiers: TierSaleItem[];
  isLoading?: boolean;
}

/** Sales per ticket tier, as bars relative to the best-selling tier. */
export const TicketSalesBreakdown: React.FC<TicketSalesBreakdownProps> = ({
  tiers,
  isLoading = false,
}) => {
  const sorted = useMemo(() => [...tiers].sort((a, b) => b.sold - a.sold), [tiers]);
  const total = useMemo(() => tiers.reduce((sum, t) => sum + (Number(t.sold) || 0), 0), [tiers]);
  const max = sorted[0]?.sold || 0;

  return (
    <section className="border border-white/10">
      <header className="flex items-baseline justify-between border-b border-white/10 px-5 py-4">
        <h2 className="text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-400">
          By ticket type
        </h2>
        <span className="text-[12px] font-semibold tabular-nums text-neutral-500">
          {isLoading ? "" : `${total.toLocaleString()} sold`}
        </span>
      </header>

      {isLoading ? (
        <div className="space-y-5 p-5">
          {[0, 1, 2].map((i) => (
            <div key={i} className="space-y-2">
              <div className="h-3 w-1/2 animate-pulse bg-white/[0.06]" />
              <div className="h-[3px] w-full bg-white/[0.06]" />
            </div>
          ))}
        </div>
      ) : sorted.length === 0 ? (
        <p className="px-5 py-10 text-center text-[13px] text-neutral-500">
          No tickets sold in this period.
        </p>
      ) : (
        <ul className="divide-y divide-white/[0.06]">
          {sorted.map((item, idx) => {
            const pct = max > 0 ? (item.sold / max) * 100 : 0;
            return (
              <li key={item.id || `${item.tier}-${idx}`} className="px-5 py-4">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="truncate text-[14px] font-semibold text-white">{item.tier}</span>
                  <span className="shrink-0 text-[13px] font-semibold tabular-nums text-white">
                    {item.sold.toLocaleString()}
                  </span>
                </div>
                <div className="mt-2.5 h-[3px] w-full bg-white/10">
                  <div
                    className={`h-full ${idx === 0 ? "bg-[#E8202A]" : "bg-white/40"}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                {typeof item.revenue === "number" && item.revenue > 0 && (
                  <p className="mt-2 text-[12px] tabular-nums text-neutral-500">
                    ${item.revenue.toLocaleString(undefined, { maximumFractionDigits: 2 })} revenue
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};

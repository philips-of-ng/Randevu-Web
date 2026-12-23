import React from "react";

export interface AnalyticsMetrics {
  ticketsSold: number;
  totalCapacity: number;
  ticketsSoldDelta?: string | null;
  totalRevenue: number;
  revenueDelta?: string | null;
  pageVisits: number;
  pageVisitsDelta?: string | null;
}

interface AnalyticsCardsProps {
  metrics: AnalyticsMetrics;
  isLoading?: boolean;
  rangeLabel: string;
}

/** Whole dollars stay whole; anything with cents shows both digits ($4,822.40). */
const money = (n: number) => {
  const cents = Math.round(n * 100) % 100 !== 0;
  return `$${n.toLocaleString(undefined, { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: 2 })}`;
};

const Delta: React.FC<{ value?: string | null; fallback: string }> = ({ value, fallback }) => {
  if (!value) return <span className="text-neutral-500">{fallback}</span>;
  const negative = value.trim().startsWith("-");
  return (
    <span className={negative ? "text-[#ff4d55]" : "text-emerald-400"}>
      {value} <span className="text-neutral-500">vs previous period</span>
    </span>
  );
};

/** Headline numbers for the selected range, in the same ruled grid as the events page. */
export const AnalyticsCards: React.FC<AnalyticsCardsProps> = ({
  metrics,
  isLoading = false,
  rangeLabel,
}) => {
  const sellThrough =
    metrics.totalCapacity > 0
      ? Math.min(100, Math.round((metrics.ticketsSold / metrics.totalCapacity) * 100))
      : 0;

  const cells = [
    {
      label: "Revenue",
      value: money(metrics.totalRevenue),
      foot: <Delta value={metrics.revenueDelta} fallback={rangeLabel} />,
    },
    {
      label: "Tickets sold",
      value: metrics.ticketsSold.toLocaleString(),
      foot: <Delta value={metrics.ticketsSoldDelta} fallback={rangeLabel} />,
    },
    {
      label: "Sell-through",
      value: `${sellThrough}%`,
      foot: (
        <span className="text-neutral-500">
          of {metrics.totalCapacity.toLocaleString()} capacity
        </span>
      ),
      bar: sellThrough,
    },
    {
      label: "Page views",
      value: metrics.pageVisits.toLocaleString(),
      foot: metrics.pageVisits > 0 && metrics.ticketsSold > 0 ? (
        <span className="text-neutral-500">
          {Math.min(100, Math.round((metrics.ticketsSold / metrics.pageVisits) * 100))}% bought a ticket
          {metrics.pageVisitsDelta ? <span className={metrics.pageVisitsDelta.trim().startsWith("-") ? " text-[#ff4d55]" : " text-emerald-400"}> · {metrics.pageVisitsDelta}</span> : null}
        </span>
      ) : (
        <Delta value={metrics.pageVisitsDelta} fallback={rangeLabel} />
      ),
    },
  ];

  return (
    <div className="grid gap-px border border-white/10 bg-white/10 sm:grid-cols-2 lg:grid-cols-4">
      {cells.map((cell) => (
        <div key={cell.label} className="bg-[#0b0b0c] p-5 sm:p-6">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500">
            {cell.label}
          </p>
          <p className="mt-3 font-serif text-4xl leading-none tabular-nums text-white">
            {isLoading ? <span className="text-neutral-700">—</span> : cell.value}
          </p>
          {cell.bar !== undefined && (
            <div className="mt-4 h-[3px] w-full bg-white/10">
              <div
                className="h-full bg-[#E8202A] transition-[width] duration-700"
                style={{ width: isLoading ? 0 : `${cell.bar}%` }}
              />
            </div>
          )}
          <p className="mt-3 text-[12px] font-medium tabular-nums">{isLoading ? " " : cell.foot}</p>
        </div>
      ))}
    </div>
  );
};

import React, { useMemo } from "react";
import { Star } from "lucide-react";
import { motion } from "framer-motion";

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

const TIER_STYLES = [
  "text-neutral-400 border-neutral-700 shadow-neutral-700/20",
  "text-sky-400 border-sky-500/50 shadow-sky-500/20",
  "text-amber-400 border-amber-500/50 shadow-amber-500/20",
  "text-purple-400 border-purple-500/50 shadow-purple-500/20",
  "text-rose-400 border-rose-500/50 shadow-rose-500/20",
  "text-emerald-400 border-emerald-500/50 shadow-emerald-500/20",
];

export const TicketSalesBreakdown: React.FC<TicketSalesBreakdownProps> = ({
  tiers,
  isLoading = false,
}) => {
  const totalDistributed = useMemo(
    () => tiers.reduce((sum, item) => sum + (Number(item.sold) || 0), 0),
    [tiers],
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: 0.15 }}
      className="h-full rounded-2xl border border-neutral-800/80 bg-neutral-900/40 p-5 sm:p-6 shadow-xl backdrop-blur-md flex flex-col justify-between"
    >
      <div>
        <h3 className="mb-5 font-serif text-base font-normal tracking-tight text-white">
          Tickets sales
        </h3>

        {isLoading ? (
          <div className="py-10 text-center text-xs text-neutral-400">
            Loading tier breakdown...
          </div>
        ) : tiers.length === 0 ? (
          <div className="rounded-xl border border-dashed border-neutral-800 bg-neutral-950/40 p-6 text-center text-xs text-neutral-500">
            No ticket tier sales recorded yet.
          </div>
        ) : (
          <div className="space-y-3.5">
            {tiers.map((item, idx) => {
              const colorClass = TIER_STYLES[idx % TIER_STYLES.length];
              return (
                <motion.div
                  key={item.id || `${item.tier}-${idx}`}
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.25, delay: 0.1 + idx * 0.04 }}
                  whileHover={{ x: 3 }}
                  className="flex items-center justify-between py-1 border-b border-neutral-900/60 pb-2.5 last:border-b-0"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border shadow-sm ${colorClass}`}
                    >
                      <Star className="h-3 w-3 fill-current" />
                    </div>
                    <span className="text-xs font-semibold text-neutral-200 truncate">
                      {item.tier}
                    </span>
                  </div>
                  <span className="font-sans text-xs font-semibold tabular-nums text-white shrink-0 pl-2">
                    {item.sold.toLocaleString()} sold
                  </span>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>

      <div className="mt-6 rounded-xl border border-neutral-800/80 bg-neutral-950/60 p-3.5 text-center">
        <span className="text-[11px] text-neutral-400">
          Total volume distributed:
        </span>
        <p className="mt-0.5 font-sans text-lg font-semibold tabular-nums text-white">
          {isLoading ? "—" : `${totalDistributed.toLocaleString()} Passes`}
        </p>
      </div>
    </motion.div>
  );
};
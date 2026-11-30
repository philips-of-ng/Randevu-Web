import React, { useState } from "react";
import { Ticket, MessageSquare, Check } from "lucide-react";
import { motion } from "framer-motion";

export interface ActivityItem {
  id: string;
  type: "purchase" | "feedback" | "checkin";
  title: string;
  subtitle: string;
  amount?: string;
  time: string;
}

interface RecentActivitiesProps {
  activities: ActivityItem[];
  isLoading?: boolean;
}

export const RecentActivities: React.FC<RecentActivitiesProps> = ({
  activities,
  isLoading = false,
}) => {
  const [showAll, setShowAll] = useState(false);
  const visibleActivities = showAll ? activities : activities.slice(0, 5);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-serif text-base font-normal tracking-tight text-white">
          Recent activities
        </h3>
        {activities.length > 5 && (
          <button
            type="button"
            onClick={() => setShowAll((prev) => !prev)}
            className="text-[11px] font-semibold text-neutral-400 hover:text-white cursor-pointer transition-colors"
          >
            {showAll ? "Show less" : "View all"}
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="rounded-2xl border border-neutral-800/60 bg-neutral-900/30 p-6 text-center text-xs text-neutral-400">
          Loading recent activity...
        </div>
      ) : visibleActivities.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-neutral-800 bg-neutral-900/20 p-6 text-center text-xs text-neutral-500">
          No recent activity for this filter yet.
        </div>
      ) : (
        <motion.div
          initial="hidden"
          animate="show"
          variants={{
            hidden: { opacity: 0 },
            show: { opacity: 1, transition: { staggerChildren: 0.05 } },
          }}
          className="space-y-2.5"
        >
          {visibleActivities.map((act) => (
            <motion.div
              key={act.id}
              variants={{
                hidden: { opacity: 0, x: -10 },
                show: { opacity: 1, x: 0, transition: { duration: 0.25 } },
              }}
              whileHover={{ scale: 1.008 }}
              className="flex items-center justify-between rounded-2xl border border-neutral-800/60 bg-neutral-900/30 p-3 sm:p-4 transition-colors hover:border-neutral-700/80 hover:bg-neutral-900/60"
            >
              <div className="flex items-center gap-3 sm:gap-3.5 min-w-0">
                <div className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl bg-neutral-800/70 text-neutral-300">
                  {act.type === "purchase" && (
                    <Ticket className="h-4 w-4 sm:h-5 sm:w-5" />
                  )}
                  {act.type === "feedback" && (
                    <MessageSquare className="h-4 w-4 sm:h-5 sm:w-5" />
                  )}
                  {act.type === "checkin" && (
                    <Check className="h-4 w-4 sm:h-5 sm:w-5 text-emerald-400" />
                  )}
                </div>
                <div className="truncate">
                  <p className="text-xs font-semibold text-white truncate">
                    {act.title}
                  </p>
                  <p className="text-[11px] text-neutral-400 truncate">
                    {act.subtitle}
                  </p>
                </div>
              </div>

              <div className="text-right shrink-0 pl-3">
                {act.amount && (
                  <p className="font-sans text-xs font-semibold tabular-nums text-white">
                    {act.amount}
                  </p>
                )}
                <p className="text-[10px] text-neutral-500 whitespace-nowrap">
                  {act.time}
                </p>
              </div>
            </motion.div>
          ))}
        </motion.div>
      )}
    </div>
  );
};
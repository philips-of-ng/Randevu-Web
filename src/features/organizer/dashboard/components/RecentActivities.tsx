import React, { useState } from "react";
import { Ticket, MessageSquare, ScanLine } from "lucide-react";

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

const ICONS = {
  purchase: Ticket,
  feedback: MessageSquare,
  checkin: ScanLine,
} as const;

/** A ruled feed of purchases and door check-ins. */
export const RecentActivities: React.FC<RecentActivitiesProps> = ({
  activities,
  isLoading = false,
}) => {
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? activities : activities.slice(0, 6);

  return (
    <section className="border border-white/10">
      <header className="flex items-baseline justify-between border-b border-white/10 px-5 py-4">
        <h2 className="text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-400">
          Latest activity
        </h2>
        {activities.length > 6 && (
          <button
            type="button"
            onClick={() => setShowAll((prev) => !prev)}
            className="text-[12px] font-semibold text-neutral-400 transition-colors hover:text-white"
          >
            {showAll ? "Show less" : `Show all ${activities.length}`}
          </button>
        )}
      </header>

      {isLoading ? (
        <ul className="divide-y divide-white/[0.06]">
          {[0, 1, 2, 3].map((i) => (
            <li key={i} className="flex items-center gap-4 px-5 py-4">
              <div className="h-9 w-9 animate-pulse bg-white/[0.06]" />
              <div className="flex-1 space-y-2">
                <div className="h-3 w-1/3 animate-pulse bg-white/[0.06]" />
                <div className="h-3 w-1/2 animate-pulse bg-white/[0.04]" />
              </div>
            </li>
          ))}
        </ul>
      ) : visible.length === 0 ? (
        <p className="px-5 py-12 text-center text-[13px] text-neutral-500">
          Nothing yet. Sales and check-ins show up here as they happen.
        </p>
      ) : (
        <ul className="divide-y divide-white/[0.06]">
          {visible.map((act) => {
            const Icon = ICONS[act.type] ?? Ticket;
            return (
              <li key={act.id} className="flex items-center gap-4 px-5 py-3.5">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center border ${
                    act.type === "checkin"
                      ? "border-emerald-400/30 text-emerald-400"
                      : "border-white/10 text-neutral-300"
                  }`}
                >
                  <Icon className="h-4 w-4" strokeWidth={1.75} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-semibold text-white">{act.title}</p>
                  <p className="truncate text-[12px] text-neutral-500">{act.subtitle}</p>
                </div>
                <div className="shrink-0 text-right">
                  {act.amount && (
                    <p className="text-[14px] font-semibold tabular-nums text-white">{act.amount}</p>
                  )}
                  <p className="whitespace-nowrap text-[11px] text-neutral-500">{act.time}</p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};

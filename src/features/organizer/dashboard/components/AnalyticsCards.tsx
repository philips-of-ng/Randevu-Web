import React from "react";
import { Ticket, DollarSign, Eye } from "lucide-react";
import { motion } from "framer-motion";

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
}

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.1 },
  },
};

const cardVariants = {
  hidden: { opacity: 0, y: 15 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] as const },
  },
};

export const AnalyticsCards: React.FC<AnalyticsCardsProps> = ({
  metrics,
  isLoading = false,
}) => {
  const soldRatio =
    metrics.totalCapacity > 0
      ? Math.min(1, metrics.ticketsSold / metrics.totalCapacity)
      : 0;

  const ticketBars = [20, 32, 40, 28, 44, 38, 48, 42, 44, 40, 48, 44].map(
    (h) => Math.max(8, Math.round(h * (soldRatio > 0 ? Math.max(0.35, soldRatio) : 0.25))),
  );

  const revenueBars = [16, 24, 32, 28, 38, 36, 44, 38, 34, 30, 24, 18].map(
    (h) =>
      metrics.totalRevenue > 0
        ? h
        : Math.max(8, Math.round(h * 0.25)),
  );

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="show"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
    >
      {/* 1. Tickets Sold Card */}
      <motion.div
        variants={cardVariants}
        whileHover={{ y: -2 }}
        className="flex flex-col justify-between rounded-2xl border border-neutral-800/80 bg-neutral-900/40 p-5 shadow-lg backdrop-blur-md transition-colors hover:border-neutral-700"
      >
        <div className="flex items-center gap-2 text-xs font-medium text-neutral-400">
          <Ticket className="h-4 w-4 text-neutral-500" />
          <span>Tickets sold</span>
        </div>
        <div className="mt-4">
          <div className="flex items-baseline gap-1 font-sans text-2xl font-semibold tabular-nums text-white">
            {isLoading ? "—" : metrics.ticketsSold.toLocaleString()}
            <span className="text-sm font-medium tabular-nums text-neutral-500">
              /{isLoading ? "—" : metrics.totalCapacity.toLocaleString()}
            </span>
          </div>
          <span className="text-[11px] font-semibold tabular-nums text-emerald-400">
            {metrics.ticketsSoldDelta || `${Math.round(soldRatio * 100)}% sold`}
          </span>
        </div>

        {/* Animated Neon Green Equalizer Bars */}
        <div className="mt-6 flex h-14 items-end gap-1.5 overflow-hidden">
          {ticketBars.map((height, i) => (
            <motion.div
              key={i}
              initial={{ height: 0 }}
              animate={{ height: `${height}px` }}
              transition={{
                type: "spring",
                stiffness: 260,
                damping: 20,
                delay: 0.05 + i * 0.03,
              }}
              className="flex-1 rounded-full bg-lime-400 shadow-[0_0_10px_rgba(163,230,53,0.5)]"
            />
          ))}
        </div>
      </motion.div>

      {/* 2. Revenue Card */}
      <motion.div
        variants={cardVariants}
        whileHover={{ y: -2 }}
        className="flex flex-col justify-between rounded-2xl border border-neutral-800/80 bg-neutral-900/40 p-5 shadow-lg backdrop-blur-md transition-colors hover:border-neutral-700"
      >
        <div className="flex items-center gap-2 text-xs font-medium text-neutral-400">
          <DollarSign className="h-4 w-4 text-neutral-500" />
          <span>Revenue</span>
        </div>
        <div className="mt-4">
          <div className="font-sans text-2xl font-semibold tabular-nums text-white">
            {isLoading ? "—" : `$${metrics.totalRevenue.toLocaleString()}`}
          </div>
          <span className="text-[11px] font-semibold tabular-nums text-emerald-400">
            {metrics.revenueDelta || "Live settled sales"}
          </span>
        </div>

        {/* Animated Amber Bars */}
        <div className="mt-6 flex h-14 items-end gap-1.5 overflow-hidden">
          {revenueBars.map((height, i) => (
            <motion.div
              key={i}
              initial={{ height: 0 }}
              animate={{ height: `${height}px` }}
              transition={{
                type: "spring",
                stiffness: 260,
                damping: 20,
                delay: 0.1 + i * 0.03,
              }}
              className={`flex-1 rounded-full ${
                i > 7
                  ? "bg-amber-700/40"
                  : "bg-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.4)]"
              }`}
            />
          ))}
        </div>
      </motion.div>

      {/* 3. Page Visits Card */}
      <motion.div
        variants={cardVariants}
        whileHover={{ y: -2 }}
        className="flex flex-col justify-between rounded-2xl border border-neutral-800/80 bg-neutral-900/40 p-5 shadow-lg backdrop-blur-md transition-colors hover:border-neutral-700 sm:col-span-2 lg:col-span-1"
      >
        <div className="flex items-center gap-2 text-xs font-medium text-neutral-400">
          <Eye className="h-4 w-4 text-neutral-500" />
          <span>Page visits</span>
        </div>
        <div className="mt-4">
          <div className="font-sans text-2xl font-semibold tabular-nums text-white">
            {isLoading ? "—" : metrics.pageVisits.toLocaleString()}
          </div>
          <span className="text-[11px] font-semibold tabular-nums text-cyan-400">
            {metrics.pageVisitsDelta || "Event page views"}
          </span>
        </div>

        {/* Animated Cyan Path Curve */}
        <div className="mt-6 flex h-14 w-full items-center">
          <svg
            viewBox="0 0 200 60"
            className="h-full w-full overflow-visible"
            fill="none"
          >
            <motion.path
              d="M0 45 C 30 45, 40 25, 60 40 C 80 55, 90 50, 110 40 C 130 30, 140 10, 160 20 C 180 30, 190 45, 200 45"
              stroke="#06b6d4"
              strokeWidth="2.5"
              strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{
                duration: 1.2,
                ease: [0.65, 0, 0.35, 1],
                delay: 0.2,
              }}
              className="drop-shadow-[0_0_10px_rgba(6,182,212,0.8)]"
            />
          </svg>
        </div>
      </motion.div>
    </motion.div>
  );
};
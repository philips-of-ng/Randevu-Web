import React, { useState, useEffect, useMemo, useRef } from "react";
import { ChevronDown, Download, Check, AlertCircle } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { apiClient } from "@/lib/api-client";
import { AnalyticsCards, AnalyticsMetrics } from "../components/AnalyticsCards";
import {
  RecentActivities,
  ActivityItem,
} from "../components/RecentActivities";
import {
  TicketSalesBreakdown,
  TierSaleItem,
} from "../components/TicketSalesBreakdown";

export type AnalyticsRange = "7d" | "30d" | "all";

interface OrganizerEventSummary {
  id: string;
  title: string;
  status?: string;
}

const RANGE_OPTIONS: { value: AnalyticsRange; label: string }[] = [
  { value: "7d", label: "Last 7 Days" },
  { value: "30d", label: "Last 30 Days" },
  { value: "all", label: "All Time" },
];

export const DashboardPage: React.FC = () => {
  const [range, setRange] = useState<AnalyticsRange>("7d");
  const [selectedEventId, setSelectedEventId] = useState<string>("all");
  const [openDropdown, setOpenDropdown] = useState<"range" | "event" | null>(
    null,
  );

  const [events, setEvents] = useState<OrganizerEventSummary[]>([]);
  const [metrics, setMetrics] = useState<AnalyticsMetrics>({
    ticketsSold: 0,
    totalCapacity: 0,
    ticketsSoldDelta: null,
    totalRevenue: 0,
    revenueDelta: null,
    pageVisits: 0,
    pageVisitsDelta: null,
  });
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [tierSales, setTierSales] = useState<TierSaleItem[]>([]);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setOpenDropdown(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Load organizer events for the event filter dropdown
  useEffect(() => {
    let cancelled = false;

    const loadOrganizerEvents = async () => {
      try {
        const res = await apiClient.get("/organizer/events");
        const rawList =
          res.data?.data?.events ||
          res.data?.data ||
          res.data?.events ||
          res.data ||
          [];

        if (cancelled || !Array.isArray(rawList)) return;
        setEvents(
          rawList.map((evt: any, idx: number) => ({
            id: String(evt.id || evt._id || `event-${idx}`),
            title: String(evt.title || "Untitled Event"),
            status: evt.status,
          })),
        );
      } catch (err) {
        console.warn("GET /organizer/events failed:", err);
      }
    };

    loadOrganizerEvents();
    return () => {
      cancelled = true;
    };
  }, []);

  // Fetch real-time analytics & recent activities whenever range or event changes
  useEffect(() => {
    let cancelled = false;

    const fetchDashboardAnalytics = async () => {
      try {
        setIsLoading(true);
        setError(null);

        const params = {
          range,
          eventId: selectedEventId,
        };

        const [analyticsRes, activitiesRes] = await Promise.all([
          apiClient.get("/organizer/analytics", { params }),
          apiClient.get("/organizer/activities", { params }),
        ]);

        if (cancelled) return;

        const analyticsData = analyticsRes.data?.data || analyticsRes.data || {};
        const rawActivities =
          activitiesRes.data?.data?.activities ||
          activitiesRes.data?.data ||
          activitiesRes.data?.activities ||
          activitiesRes.data ||
          [];

        const rawTiers =
          analyticsData?.tierBreakdown ||
          analyticsData?.tiers ||
          analyticsData?.ticketSales ||
          [];

        setMetrics({
          ticketsSold: Number(analyticsData?.ticketsSold) || 0,
          totalCapacity: Number(analyticsData?.totalCapacity) || 0,
          ticketsSoldDelta: analyticsData?.ticketsSoldDelta ?? null,
          totalRevenue: Number(analyticsData?.totalRevenue) || 0,
          revenueDelta: analyticsData?.revenueDelta ?? null,
          pageVisits: Number(analyticsData?.pageVisits) || 0,
          pageVisitsDelta: analyticsData?.pageVisitsDelta ?? null,
        });

        setTierSales(
          Array.isArray(rawTiers)
            ? rawTiers.map((t: any, idx: number) => ({
                id: String(t.id || t.tierId || `tier-${idx}`),
                tier: String(
                  t.tier || t.tierName || t.name || "General Admission",
                ),
                sold: Number(t.sold ?? t.ticketsSold) || 0,
                revenue: Number(t.revenue) || 0,
              }))
            : [],
        );

        setActivities(
          Array.isArray(rawActivities)
            ? rawActivities.map((act: any, idx: number) => ({
                id: String(act.id || `act-${idx}`),
                type:
                  act.type === "feedback" || act.type === "checkin"
                    ? act.type
                    : "purchase",
                title: String(act.title || "Activity"),
                subtitle: String(act.subtitle || ""),
                amount:
                  typeof act.amount === "number"
                    ? `+$${act.amount.toLocaleString()}`
                    : act.amount,
                time: String(act.time || act.createdAt || "Just now"),
              }))
            : [],
        );
      } catch (err: any) {
        if (cancelled) return;
        console.error(
          "Failed to fetch dashboard analytics:",
          err?.response?.data || err,
        );
        setError(
          err?.response?.data?.message ||
            "Could not load dashboard analytics from the server.",
        );
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    fetchDashboardAnalytics();
    return () => {
      cancelled = true;
    };
  }, [range, selectedEventId]);

  const activeRangeLabel = useMemo(
    () => RANGE_OPTIONS.find((opt) => opt.value === range)?.label || "Last 7 Days",
    [range],
  );

  const activeEventLabel = useMemo(() => {
    if (selectedEventId === "all") return "All Events";
    return (
      events.find((evt) => evt.id === selectedEventId)?.title || "Selected Event"
    );
  }, [selectedEventId, events]);

  const handleDownloadReport = async () => {
    try {
      setIsExporting(true);
      const res = await apiClient.get("/organizer/analytics/export", {
        params: { range, eventId: selectedEventId },
        responseType: "blob",
      });

      const url = URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement("a");
      link.href = url;
      link.download = `randevu-report-${range}-${selectedEventId}.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      // Fallback CSV generated from current dashboard state
      const lines = [
        ["Metric", "Value"],
        ["Range", activeRangeLabel],
        ["Event Filter", activeEventLabel],
        ["Tickets Sold", `${metrics.ticketsSold}/${metrics.totalCapacity}`],
        ["Total Revenue ($)", metrics.totalRevenue.toFixed(2)],
        ["Page Visits", String(metrics.pageVisits)],
        [],
        ["Tier", "Sold", "Revenue ($)"],
        ...tierSales.map((t) => [
          `"${t.tier.replace(/"/g, '""')}"`,
          String(t.sold),
          (t.revenue ?? 0).toFixed(2),
        ]),
      ];

      const csvContent = lines.map((row) => row.join(",")).join("\n");
      const url = URL.createObjectURL(
        new Blob([csvContent], { type: "text/csv;charset=utf-8;" }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = `randevu-report-${range}-${selectedEventId}.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
      className="space-y-6 sm:space-y-8"
    >
      {/* Analytics Controls Header */}
      <div
        ref={dropdownRef}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5"
      >
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-4 text-xs font-semibold text-white">
          <span className="font-serif text-lg sm:text-xl font-normal tracking-tight text-white">
            Analytics
          </span>

          {/* Time range selector */}
          <div className="relative">
            <button
              type="button"
              onClick={() =>
                setOpenDropdown((prev) => (prev === "range" ? null : "range"))
              }
              className="flex items-center gap-1.5 rounded-full border border-neutral-800 bg-neutral-900/60 px-3.5 py-1.5 text-xs text-neutral-300 hover:border-neutral-600 transition-colors cursor-pointer"
            >
              <span>{activeRangeLabel}</span>
              <ChevronDown className="h-3.5 w-3.5 text-neutral-500" />
            </button>

            <AnimatePresence>
              {openDropdown === "range" && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4 }}
                  className="absolute left-0 top-full mt-2 z-40 w-40 rounded-2xl border border-neutral-800 bg-[#141416] p-1.5 shadow-2xl"
                >
                  {RANGE_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        setRange(opt.value);
                        setOpenDropdown(null);
                      }}
                      className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs text-neutral-300 hover:bg-neutral-800/80 hover:text-white transition-colors cursor-pointer"
                    >
                      <span>{opt.label}</span>
                      {range === opt.value && (
                        <Check className="h-3.5 w-3.5 text-rose-400" />
                      )}
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Event filter selector */}
          <div className="relative">
            <button
              type="button"
              onClick={() =>
                setOpenDropdown((prev) => (prev === "event" ? null : "event"))
              }
              className="flex items-center gap-1.5 rounded-full border border-neutral-800 bg-neutral-900/60 px-3.5 py-1.5 text-xs text-neutral-300 hover:border-neutral-600 transition-colors max-w-[210px] cursor-pointer"
            >
              <span className="truncate">{activeEventLabel}</span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-neutral-500" />
            </button>

            <AnimatePresence>
              {openDropdown === "event" && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4 }}
                  className="absolute left-0 top-full mt-2 z-40 w-64 max-h-64 overflow-y-auto rounded-2xl border border-neutral-800 bg-[#141416] p-1.5 shadow-2xl"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedEventId("all");
                      setOpenDropdown(null);
                    }}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs text-neutral-300 hover:bg-neutral-800/80 hover:text-white transition-colors cursor-pointer"
                  >
                    <span>All Events</span>
                    {selectedEventId === "all" && (
                      <Check className="h-3.5 w-3.5 text-rose-400" />
                    )}
                  </button>

                  {events.map((evt) => (
                    <button
                      key={evt.id}
                      type="button"
                      onClick={() => {
                        setSelectedEventId(evt.id);
                        setOpenDropdown(null);
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs text-neutral-300 hover:bg-neutral-800/80 hover:text-white transition-colors cursor-pointer"
                    >
                      <span className="truncate">{evt.title}</span>
                      {selectedEventId === evt.id && (
                        <Check className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                      )}
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Export / Download Report */}
        <motion.button
          type="button"
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          disabled={isExporting}
          onClick={handleDownloadReport}
          className="flex items-center justify-center gap-2 rounded-xl border border-neutral-800 bg-neutral-900/80 px-4 py-2 text-xs font-semibold text-neutral-200 hover:bg-neutral-800 hover:text-white transition-colors disabled:opacity-50 cursor-pointer"
        >
          <Download className="h-4 w-4" />
          <span>{isExporting ? "Exporting..." : "Download report"}</span>
        </motion.button>
      </div>

      {error && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-rose-500/30 bg-rose-950/40 p-3.5 text-xs text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {/* Main 2-Column Responsive Dashboard Layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 lg:gap-8">
        {/* Left Column: Metric cards & Activities */}
        <div className="space-y-6 sm:space-y-8 lg:col-span-2">
          <AnalyticsCards metrics={metrics} isLoading={isLoading} />
          <RecentActivities activities={activities} isLoading={isLoading} />
        </div>

        {/* Right Column: Ticket Sales breakdown */}
        <div className="lg:col-span-1">
          <TicketSalesBreakdown tiers={tierSales} isLoading={isLoading} />
        </div>
      </div>
    </motion.div>
  );
};

export default DashboardPage;
import React, { useState, useEffect, useMemo, useRef } from "react";
import { ChevronDown, Download, Check, AlertCircle, Megaphone } from "lucide-react";
import MessageGuestsModal from "@/features/launch/MessageGuestsModal";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/context/AuthContext";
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
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
  { value: "all", label: "All time" },
];

export const DashboardPage: React.FC = () => {
  const [messagingFollowers, setMessagingFollowers] = useState(false);
  const { user } = useAuth();
  const firstName = (user?.fullName?.trim() || user?.username || "").split(/\s+/)[0];
  const [range, setRange] = useState<AnalyticsRange>("7d");
  const [selectedEventId, setSelectedEventId] = useState<string>("all");
  const [openDropdown, setOpenDropdown] = useState<"event" | null>(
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
      } catch {
        // The filter just stays at "All events".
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
                    ? `+$${act.amount.toLocaleString(undefined, { maximumFractionDigits: 2 })}`
                    : act.amount,
                time: String(act.time || act.createdAt || "Just now"),
              }))
            : [],
        );
      } catch (err: any) {
        if (cancelled) return;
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
    () => RANGE_OPTIONS.find((opt) => opt.value === range)?.label || "7 days",
    [range],
  );

  const activeEventLabel = useMemo(() => {
    if (selectedEventId === "all") return "All events";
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

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
      className="mx-auto max-w-6xl space-y-8"
    >
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500">
            {greeting}{firstName ? `, ${firstName}` : ""}
          </p>
          <h1 className="mt-2 font-serif text-4xl leading-none text-white sm:text-5xl">
            Overview
          </h1>
        </div>
        <div className="flex flex-wrap gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setMessagingFollowers(true)}
            className="inline-flex items-center gap-2 bg-white px-4 py-3 text-[13px] font-bold text-black transition-colors hover:bg-[#E8202A] hover:text-white"
          >
            <Megaphone className="h-4 w-4" />
            Message followers
          </button>
          <button
            type="button"
            disabled={isExporting}
            onClick={handleDownloadReport}
            className="inline-flex items-center gap-2 border border-white/15 px-4 py-3 text-[13px] font-bold text-white transition-colors hover:border-white/40 disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            {isExporting ? "Exporting…" : "Export CSV"}
          </button>
        </div>
      </div>
      <MessageGuestsModal open={messagingFollowers} onClose={() => setMessagingFollowers(false)} followers />

      <div
        ref={dropdownRef}
        className="flex flex-col gap-3 border-b border-white/10 sm:flex-row sm:items-end sm:justify-between"
      >
        <div role="tablist" aria-label="Time range" className="flex gap-6">
          {RANGE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              role="tab"
              aria-selected={range === opt.value}
              onClick={() => setRange(opt.value)}
              className={`relative pb-3 text-[13px] font-bold transition-colors after:absolute after:inset-x-0 after:-bottom-px after:h-[2px] ${
                range === opt.value
                  ? "text-white after:bg-[#E8202A]"
                  : "text-neutral-500 hover:text-neutral-200 after:bg-transparent"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="relative pb-3">
          <button
            type="button"
            aria-haspopup="listbox"
            aria-expanded={openDropdown === "event"}
            onClick={() => setOpenDropdown((prev) => (prev === "event" ? null : "event"))}
            className="flex max-w-[260px] items-center gap-2 text-[13px] font-semibold text-neutral-300 transition-colors hover:text-white"
          >
            <span className="text-neutral-500">Event</span>
            <span className="truncate text-white">{activeEventLabel}</span>
            <ChevronDown className="h-4 w-4 shrink-0 text-neutral-500" />
          </button>

          <AnimatePresence>
            {openDropdown === "event" && (
              <motion.ul
                role="listbox"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 4 }}
                transition={{ duration: 0.15 }}
                className="absolute right-0 top-full z-40 mt-1 max-h-72 w-72 overflow-y-auto border border-white/10 bg-[#141416] py-1 shadow-2xl"
              >
                {[{ id: "all", title: "All events" }, ...events].map((evt) => (
                  <li key={evt.id}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={selectedEventId === evt.id}
                      onClick={() => {
                        setSelectedEventId(evt.id);
                        setOpenDropdown(null);
                      }}
                      className="flex w-full items-center justify-between gap-2 px-4 py-2.5 text-left text-[13px] text-neutral-300 transition-colors hover:bg-white/[0.06] hover:text-white"
                    >
                      <span className="truncate">{evt.title}</span>
                      {selectedEventId === evt.id && (
                        <Check className="h-4 w-4 shrink-0 text-[#E8202A]" />
                      )}
                    </button>
                  </li>
                ))}
              </motion.ul>
            )}
          </AnimatePresence>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-3 border border-[#E8202A]/40 bg-[#E8202A]/10 px-4 py-3 text-[13px] text-[#ff4d55]">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <AnalyticsCards
        metrics={metrics}
        isLoading={isLoading}
        rangeLabel={range === "all" ? "Since you started" : `Last ${activeRangeLabel}`}
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <RecentActivities activities={activities} isLoading={isLoading} />
        <TicketSalesBreakdown tiers={tierSales} isLoading={isLoading} />
      </div>
    </motion.div>
  );
};

export default DashboardPage;
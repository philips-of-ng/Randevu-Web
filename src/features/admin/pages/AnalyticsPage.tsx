import React, { useEffect, useState } from "react";
import { Download, RefreshCw } from "lucide-react";
import { exportMyOrganizerAnalytics, getAnalyticsOverview, getErrorMessage, getEventAnalytics, getMyOrganizerEvents } from "../api/adminApi";
import type { AdminEvent } from "../types";
import { ErrorBanner, Panel, KpiCard, EmptyState } from "../components/AdminUi";

export const AnalyticsPage: React.FC = () => {
  const [overview, setOverview] = useState<Record<string, unknown> | null>(null);
  const [events, setEvents] = useState<AdminEvent[]>([]);
  const [eventId, setEventId] = useState("");
  const [eventAnalytics, setEventAnalytics] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setBusy(true); setError(null);
    try {
      const [ov, evs] = await Promise.all([getAnalyticsOverview().catch(() => ({})), getMyOrganizerEvents().catch(() => [])]);
      setOverview(ov as Record<string, unknown>);
      setEvents(evs);
      if (evs[0]?.id) setEventId((prev) => prev || evs[0].id);
    } catch (e) { setError(getErrorMessage(e, "Failed to load analytics.")); }
    finally { setBusy(false); }
  };
  useEffect(() => { void load(); }, []);

  const loadEvent = async () => {
    if (!eventId.trim()) return;
    setBusy(true); setError(null);
    try { setEventAnalytics(await getEventAnalytics(eventId.trim()) as Record<string, unknown>); }
    catch (e) { setError(getErrorMessage(e, "Failed to load event analytics.")); }
    finally { setBusy(false); }
  };

  const onExport = async () => {
    setBusy(true); setError(null);
    try {
      const blob = await exportMyOrganizerAnalytics();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a"); a.href = url; a.download = "randevu-organizer-analytics.csv"; a.click(); URL.revokeObjectURL(url);
    } catch (e) { setError(getErrorMessage(e, "Export failed (endpoint may be unavailable or scoped).")); }
    finally { setBusy(false); }
  };

  const num = (obj: Record<string, unknown> | null, k: string) => {
    const v = obj?.[k]; return typeof v === "number" ? v.toLocaleString() : typeof v === "string" ? v : "—";
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-neutral-500">Admin / Analytics</p>
          <h1 className="mt-1 font-serif text-2xl font-normal tracking-tight text-white">Analytics & Exports</h1>
          <p className="mt-1 text-xs text-neutral-400">Platform overview + per-event analytics. Export is scoped to the acting admin organizer context.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => void load()} className="inline-flex items-center gap-2 rounded-full border border-neutral-800 px-4 py-2 text-xs font-semibold text-neutral-300 cursor-pointer"><RefreshCw className="h-3.5 w-3.5" />Refresh</button>
          <button type="button" disabled={busy} onClick={() => void onExport()} className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-semibold text-black disabled:opacity-50 cursor-pointer"><Download className="h-3.5 w-3.5" />Export CSV</button>
        </div>
      </div>
      <ErrorBanner message={error} />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiCard label="Total Revenue" value={num(overview, "totalRevenue")} hint="USD" />
        <KpiCard label="Tickets Sold" value={num(overview, "ticketsSold")} />
        <KpiCard label="Active Events" value={num(overview, "activeEvents")} />
        <KpiCard label="Total Orders" value={num(overview, "totalOrders")} />
      </div>

      <Panel title="Event Analytics" action={<span className="text-[10px] text-neutral-500">GET /api/analytics/event/:eventId</span>}>
        <div className="mb-4 flex flex-col gap-2 sm:flex-row">
          <select value={eventId} onChange={(e) => setEventId(e.target.value)} className="w-full rounded-xl border border-neutral-800 bg-neutral-900 px-3 py-2 text-xs text-white outline-none focus:border-neutral-600 sm:max-w-md">
            <option value="">Select event...</option>
            {events.map((ev) => <option key={ev.id} value={ev.id}>{ev.title || ev.id}</option>)}
          </select>
          <button type="button" onClick={() => void loadEvent()} className="rounded-xl bg-white px-4 py-2 text-xs font-semibold text-black cursor-pointer">Load</button>
        </div>
        {!eventAnalytics ? <EmptyState message="Select an event to load analytics." /> : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <KpiCard label="Gross Revenue" value={num(eventAnalytics, "grossRevenue")} />
              <KpiCard label="Net Payout" value={num(eventAnalytics, "netPayout")} />
              <KpiCard label="Tickets Sold" value={num(eventAnalytics, "ticketsSold")} />
              <KpiCard label="Check-ins" value={num(eventAnalytics, "checkInCount")} />
            </div>
            <pre className="max-h-72 overflow-auto rounded-2xl border border-neutral-800 bg-black/60 p-4 text-[10px] leading-relaxed text-neutral-300">{JSON.stringify(eventAnalytics, null, 2)}</pre>
          </div>
        )}
      </Panel>

      <Panel title="Overview Payload (raw)">
        <pre className="max-h-64 overflow-auto rounded-2xl border border-neutral-800 bg-black/60 p-4 text-[10px] leading-relaxed text-neutral-300">{JSON.stringify(overview || {}, null, 2)}</pre>
      </Panel>
    </div>
  );
};
export default AnalyticsPage;

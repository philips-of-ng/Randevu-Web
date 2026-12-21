import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Search } from "lucide-react";
import { getAnalyticsOverview, getErrorMessage, getMyOrganizerActivities } from "../api/adminApi";
import { ErrorBanner, KpiCard, Panel, EmptyState } from "../components/AdminUi";
import { adminPath } from "../routes/adminPaths";

export const OverviewPage: React.FC = () => {
  const navigate = useNavigate();
  const [overview, setOverview] = useState<Record<string, unknown> | null>(null);
  const [activities, setActivities] = useState<Array<Record<string, unknown>>>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [eventId, setEventId] = useState("");
  const [orderId, setOrderId] = useState("");
  const [qr, setQr] = useState("");

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        const [ov, acts] = await Promise.all([
          getAnalyticsOverview().catch(() => ({} as Record<string, unknown>)),
          getMyOrganizerActivities().catch(() => [] as Array<Record<string, unknown>>),
        ]);
        setOverview(ov as Record<string, unknown>);
        setActivities(acts);
      } catch (e) { setError(getErrorMessage(e, "Failed to load overview.")); }
      finally { setLoading(false); }
    })();
  }, []);

  const num = (k: string) => {
    const v = overview?.[k];
    return typeof v === "number" ? v.toLocaleString() : typeof v === "string" ? v : "—";
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-neutral-500">Admin / Overview</p>
        <h1 className="mt-1 font-serif text-2xl font-normal tracking-tight text-white sm:text-3xl">Platform Overview</h1>
        <p className="mt-1 text-xs text-neutral-400">High-level metrics and quick admin lookups. Data requires ADMIN privileges.</p>
      </div>
      <ErrorBanner message={error} />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiCard label="Total Revenue" value={loading ? "..." : num("totalRevenue")} hint="USD / platform" />
        <KpiCard label="Tickets Sold" value={loading ? "..." : num("ticketsSold")} />
        <KpiCard label="Active Events" value={loading ? "..." : num("activeEvents")} />
        <KpiCard label="Orders" value={loading ? "..." : num("totalOrders")} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Panel title="Quick Lookup" className="lg:col-span-2">
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-neutral-400">Event ID</label>
              <div className="flex gap-2">
                <input value={eventId} onChange={(e) => setEventId(e.target.value)} placeholder="evt_..." className="w-full rounded-xl border border-neutral-800 bg-neutral-900 px-3 py-2 text-xs text-white outline-none focus:border-neutral-600" />
                <button type="button" onClick={() => eventId.trim() && navigate(`${adminPath("events")}?eventId=${encodeURIComponent(eventId.trim())}`)} className="rounded-xl bg-white px-3 py-2 text-xs font-semibold text-black cursor-pointer"><Search className="h-3.5 w-3.5" /></button>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-neutral-400">Order ID</label>
              <div className="flex gap-2">
                <input value={orderId} onChange={(e) => setOrderId(e.target.value)} placeholder="ord_..." className="w-full rounded-xl border border-neutral-800 bg-neutral-900 px-3 py-2 text-xs text-white outline-none focus:border-neutral-600" />
                <button type="button" onClick={() => orderId.trim() && navigate(`${adminPath("orders")}?orderId=${encodeURIComponent(orderId.trim())}`)} className="rounded-xl bg-white px-3 py-2 text-xs font-semibold text-black cursor-pointer"><Search className="h-3.5 w-3.5" /></button>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-neutral-400">QR Signature</label>
              <div className="flex gap-2">
                <input value={qr} onChange={(e) => setQr(e.target.value)} placeholder="signature..." className="w-full rounded-xl border border-neutral-800 bg-neutral-900 px-3 py-2 text-xs text-white outline-none focus:border-neutral-600" />
                <button type="button" onClick={() => qr.trim() && navigate(`${adminPath("tickets")}?qr=${encodeURIComponent(qr.trim())}`)} className="rounded-xl bg-white px-3 py-2 text-xs font-semibold text-black cursor-pointer"><Search className="h-3.5 w-3.5" /></button>
              </div>
            </div>
          </div>
          <p className="mt-3 text-[11px] text-neutral-500">Lookups use ADMIN-privileged endpoints. Results render only after successful authorized responses.</p>
        </Panel>

        <Panel title="Admin Actions">
          <div className="space-y-2">
            {[
              { label: "Review Events (incl. DRAFT/CANCELLED)", to: adminPath("events") },
              { label: "Inspect Orders", to: adminPath("orders") },
              { label: "Tickets / Check-in Tools", to: adminPath("tickets") },
              { label: "Review Organizer KYC", to: adminPath("organizers") },
            ].map((a) => (
              <button key={a.to} type="button" onClick={() => navigate(a.to)} className="flex w-full items-center justify-between rounded-xl border border-neutral-800 bg-neutral-900/40 px-3 py-2.5 text-left text-xs font-medium text-neutral-200 hover:border-neutral-700 cursor-pointer">
                <span>{a.label}</span><ArrowRight className="h-3.5 w-3.5 text-neutral-500" />
              </button>
            ))}
          </div>
        </Panel>
      </div>

      <Panel title="Recent Activity (acting admin context)" action={<span className="text-[10px] text-neutral-500">Scoped to req.user.userId</span>}>
        {loading ? <div className="text-xs text-neutral-500">Loading...</div> : activities.length === 0 ? <EmptyState message="No recent activity returned for this admin account." /> : (
          <div className="divide-y divide-neutral-800/70">
            {activities.slice(0, 8).map((a, i) => (
              <div key={String(a.id || i)} className="flex items-center justify-between gap-3 py-3 text-xs">
                <div className="min-w-0">
                  <p className="truncate font-medium text-white">{String(a.title || a.type || "Activity")}</p>
                  <p className="truncate text-neutral-500">{String(a.subtitle || a.description || a.eventTitle || "")}</p>
                </div>
                <span className="shrink-0 font-mono text-[10px] tabular-nums text-neutral-500">{a.time ? String(a.time) : a.createdAt ? new Date(String(a.createdAt)).toLocaleString() : ""}</span>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
};
export default OverviewPage;

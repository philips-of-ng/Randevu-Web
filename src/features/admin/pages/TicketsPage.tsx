import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Search, ShieldCheck } from "lucide-react";
import { getErrorMessage, getTicketStats, inspectTicket, verifyTicket } from "../api/adminApi";
import type { TicketInspectResult, TicketStats } from "../types";
import { ErrorBanner, Panel, StatusPill, EmptyState, KpiCard } from "../components/AdminUi";

export const TicketsPage: React.FC = () => {
  const [sp, setSp] = useSearchParams();
  const [qr, setQr] = useState(sp.get("qr") || "");
  const [eventId, setEventId] = useState(sp.get("eventId") || "");
  const [inspect, setInspect] = useState<TicketInspectResult | null>(null);
  const [stats, setStats] = useState<TicketStats | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const doInspect = async (value: string) => {
    if (!value.trim()) return;
    setBusy(true); setError(null); setMsg(null);
    try { const r = await inspectTicket(value.trim()); setInspect(r); setSp((p) => { p.set("qr", value.trim()); return p; }, { replace: true }); }
    catch (e) { setError(getErrorMessage(e, "Inspect failed.")); setInspect(null); }
    finally { setBusy(false); }
  };
  const doVerify = async () => {
    if (!qr.trim()) return;
    setBusy(true); setError(null); setMsg(null);
    try { const r = await verifyTicket({ qrSignature: qr.trim(), eventId: eventId.trim() || undefined }); setInspect(r); setMsg(r.message || "Ticket verification request completed."); }
    catch (e) { setError(getErrorMessage(e, "Verify failed.")); }
    finally { setBusy(false); }
  };
  const loadStats = async (id: string) => {
    if (!id.trim()) return;
    setBusy(true); setError(null);
    try { const s = await getTicketStats(id.trim()); setStats(s); setSp((p) => { p.set("eventId", id.trim()); return p; }, { replace: true }); }
    catch (e) { setError(getErrorMessage(e, "Failed to load ticket stats.")); setStats(null); }
    finally { setBusy(false); }
  };

  useEffect(() => { const q = sp.get("qr"); const ev = sp.get("eventId"); if (q) void doInspect(q); if (ev) void loadStats(ev); }, []); // eslint-disable-line

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-neutral-500">Admin / Tickets</p>
        <h1 className="mt-1 font-serif text-2xl font-normal tracking-tight text-white">Tickets & Check-in Tools</h1>
        <p className="mt-1 text-xs text-neutral-400">Inspect QR signatures, verify tickets, and view per-event check-in stats.</p>
      </div>
      <ErrorBanner message={error} />
      {msg && <div className="rounded-2xl border border-emerald-500/30 bg-emerald-950/40 px-4 py-3 text-xs text-emerald-300">{msg}</div>}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Panel title="Inspect / Verify by QR Signature">
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-neutral-400">QR Signature / Payload</label>
              <textarea value={qr} onChange={(e) => setQr(e.target.value)} rows={4} placeholder="Paste qrSignature..." className="w-full rounded-2xl border border-neutral-800 bg-neutral-900 px-3 py-2.5 font-mono text-[11px] text-white outline-none focus:border-neutral-600" />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-neutral-400">Event ID (optional for verify)</label>
              <input value={eventId} onChange={(e) => setEventId(e.target.value)} placeholder="eventId..." className="w-full rounded-xl border border-neutral-800 bg-neutral-900 px-3 py-2 text-xs text-white outline-none focus:border-neutral-600" />
            </div>
            <div className="flex gap-2">
              <button type="button" disabled={busy} onClick={() => void doInspect(qr)} className="inline-flex items-center gap-2 rounded-full border border-neutral-700 px-4 py-2 text-xs font-semibold text-white hover:bg-neutral-900 disabled:opacity-50 cursor-pointer"><Search className="h-3.5 w-3.5" />Inspect</button>
              <button type="button" disabled={busy} onClick={() => void doVerify()} className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-semibold text-black disabled:opacity-50 cursor-pointer"><ShieldCheck className="h-3.5 w-3.5" />Verify</button>
            </div>
          </div>
        </Panel>

        <Panel title="Inspection Result" action={inspect ? <StatusPill value={inspect.status || (inspect.valid ? "VALID" : "UNKNOWN")} /> : undefined}>
          {!inspect ? <EmptyState message="Inspect a QR signature to see ticket details." /> : (
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2">
                {[ ["Ticket Code", inspect.ticketCode], ["Event ID", inspect.eventId], ["Event", inspect.eventTitle], ["Attendee", inspect.attendeeName], ["Checked In At", inspect.checkedInAt ? new Date(String(inspect.checkedInAt)).toLocaleString() : "—"] ].map(([k,v]) => (
                  <div key={String(k)} className="rounded-xl border border-neutral-800 bg-neutral-900/40 p-3"><p className="text-[11px] text-neutral-500">{k}</p><p className="mt-1 break-all text-neutral-200">{String(v || "—")}</p></div>
                ))}
              </div>
              <pre className="max-h-44 overflow-auto rounded-2xl border border-neutral-800 bg-black/60 p-3 text-[10px] text-neutral-300">{JSON.stringify(inspect, null, 2)}</pre>
            </div>
          )}
        </Panel>
      </div>

      <Panel title="Per-Event Check-in Stats">
        <div className="mb-4 flex gap-2">
          <input value={eventId} onChange={(e) => setEventId(e.target.value)} placeholder="Event ID..." className="w-full max-w-sm rounded-xl border border-neutral-800 bg-neutral-900 px-3 py-2 text-xs text-white outline-none focus:border-neutral-600" />
          <button type="button" disabled={busy} onClick={() => void loadStats(eventId)} className="rounded-xl bg-white px-4 py-2 text-xs font-semibold text-black disabled:opacity-50 cursor-pointer">Load Stats</button>
        </div>
        {!stats ? <EmptyState message="Load stats for an event to see check-in totals." /> : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <KpiCard label="Total Tickets" value={String(stats.totalTickets ?? "—")} />
            <KpiCard label="Checked In" value={String(stats.checkedIn ?? "—")} />
            <KpiCard label="Pending" value={String(stats.pending ?? "—")} />
            <KpiCard label="Event" value={<span className="font-mono text-sm">{String(stats.eventId || eventId)}</span>} />
          </div>
        )}
      </Panel>
    </div>
  );
};
export default TicketsPage;

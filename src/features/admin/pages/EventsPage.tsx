import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Ban, EyeOff, Plus, RefreshCw, RotateCcw, Search, Trash2 } from "lucide-react";
import { adminCancelEvent, adminEventHistory, adminListEvents, adminRestoreEvent, adminTakeDownEvent, createEvent, createEventTier, deleteEvent, getEventById, getEventGuests, getErrorMessage, updateEvent, type ModerationEntry } from "../api/adminApi";
import type { AdminEvent, AdminGuest } from "../types";
import { ConfirmModal, EmptyState, ErrorBanner, Panel, ReasonModal, StatusPill } from "../components/AdminUi";

export const EventsPage: React.FC = () => {
  const [sp, setSp] = useSearchParams();
  const [events, setEvents] = useState<AdminEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState(sp.get("eventId") || "");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState({ total: 0, totalPages: 1 });
  const [selected, setSelected] = useState<AdminEvent | null>(null);
  const [guests, setGuests] = useState<AdminGuest[]>([]);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [moderate, setModerate] = useState<null | "takedown" | "restore" | "cancel">(null);
  const [modError, setModError] = useState<string | null>(null);
  const [history, setHistory] = useState<ModerationEntry[]>([]);

  const load = async (opts: { q?: string; status?: string; page?: number } = {}) => {
    setLoading(true); setError(null);
    try {
      const r = await adminListEvents({ q: (opts.q ?? q).trim() || undefined, status: opts.status ?? status, page: opts.page ?? page, limit: 25 });
      setEvents(r.items); setPages({ total: r.total, totalPages: r.totalPages });
    }
    catch (e) { setError(getErrorMessage(e, "Failed to load events.")); }
    finally { setLoading(false); }
  };
  // Search runs on the server; wait for typing to pause.
  useEffect(() => { const t = setTimeout(() => void load({ q, status, page }), 300); return () => clearTimeout(t); }, [q, status, page]); // eslint-disable-line
  useEffect(() => { const id = sp.get("eventId"); if (id) void openEvent(id); }, []); // eslint-disable-line
  const filtered = events;
  const money = (n?: number) => `$${(Number(n) || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const openEvent = async (id: string) => {
    setError(null); setBusy(true);
    try {
      const [ev, gs, hist] = await Promise.all([
        getEventById(id),
        getEventGuests(id).catch(() => [] as AdminGuest[]),
        adminEventHistory(id).catch(() => [] as ModerationEntry[]),
      ]);
      setSelected(ev); setGuests(gs); setHistory(hist); setSp({ eventId: id }, { replace: true });
    } catch (e) { setError(getErrorMessage(e, "Failed to fetch event (check ID / ADMIN access).")); }
    finally { setBusy(false); }
  };

  const onCreate = async () => {
    const title = window.prompt("Event title (quick create):"); if (!title) return;
    setBusy(true); setError(null);
    try { const ev = await createEvent({ title, description: "Created by admin", eventType: "Experience" }); await load(); if (ev?.id) await openEvent(String(ev.id)); }
    catch (e) { setError(getErrorMessage(e, "Create event failed (schema may differ).")); }
    finally { setBusy(false); }
  };
  const onEdit = async () => {
    if (!selected?.id) return;
    const title = window.prompt("New title:", selected.title || ""); if (title == null) return;
    const currentStatus = String(selected.status || "DRAFT").toUpperCase();
    const isCancelled = currentStatus === "CANCELLED";
    const statusInput = isCancelled
      ? "CANCELLED" // A cancelled event can't change status (API returns 409).
      : window.prompt("Status (DRAFT/PUBLISHED/CANCELLED):", currentStatus);
    if (statusInput == null) return;
    const status = (statusInput.trim() || currentStatus).toUpperCase();
    if (status === "CANCELLED" && !isCancelled) {
      const ok = window.confirm(
        "Cancel this event?\n\nEvery paid order will be refunded automatically, the event can't be published again, and its tickets will be rejected at check-in. This can't be undone."
      );
      if (!ok) return;
    }
    setBusy(true); setError(null);
    try { await updateEvent(selected.id, isCancelled ? { title } : { title, status }); await openEvent(selected.id); await load(); }
    catch (e) { setError(getErrorMessage(e, "Update failed.")); }
    finally { setBusy(false); }
  };
  const onAddTier = async () => {
    if (!selected?.id) return;
    const name = window.prompt("Tier name:", "General Admission"); if (!name) return;
    const price = Number(window.prompt("Price (USD):", "0") || "0");
    const qty = Number(window.prompt("Quantity:", "100") || "100");
    setBusy(true); setError(null);
    try { await createEventTier(selected.id, { name, title: name, price, quantity: qty, totalCapacity: qty }); await openEvent(selected.id); }
    catch (e) { setError(getErrorMessage(e, "Add tier failed (schema may differ).")); }
    finally { setBusy(false); }
  };
  const onModerate = async (reason: string) => {
    if (!selected?.id || !moderate) return;
    setBusy(true); setModError(null);
    try {
      if (moderate === "takedown") await adminTakeDownEvent(selected.id, reason);
      else if (moderate === "restore") await adminRestoreEvent(selected.id, reason || undefined);
      else await adminCancelEvent(selected.id, reason);
      setModerate(null);
      await Promise.all([openEvent(selected.id), load()]);
    } catch (e) { setModError(getErrorMessage(e, "That didn't work.")); }
    finally { setBusy(false); }
  };
  const selStatus = String(selected?.status || "").toUpperCase();

  const onDelete = async () => {
    if (!selected?.id) return;
    setBusy(true); setError(null);
    try { await deleteEvent(selected.id); setConfirmDelete(false); setSelected(null); setGuests([]); await load(); }
    catch (e) { setError(getErrorMessage(e, "Delete failed.")); }
    finally { setBusy(false); }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-neutral-500">Admin / Events</p>
          <h1 className="mt-1 font-serif text-2xl font-normal tracking-tight text-white">Events Management</h1>
          <p className="mt-1 text-xs text-neutral-400">Every organizer's events. Search, filter by status, inspect, edit, manage tiers, view guests.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => void load()} className="inline-flex items-center gap-2 rounded-full border border-neutral-800 px-4 py-2 text-xs font-semibold text-neutral-300 hover:text-white cursor-pointer"><RefreshCw className="h-3.5 w-3.5" />Refresh</button>
          <button type="button" onClick={() => void onCreate()} className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-semibold text-black cursor-pointer"><Plus className="h-3.5 w-3.5" />Create Event</button>
        </div>
      </div>
      <ErrorBanner message={error} />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <Panel title="Events" className="xl:col-span-7" action={<span className="text-[10px] text-neutral-500">{pages.total.toLocaleString()} total</span>}>
          <div className="mb-3 flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-500" />
              <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Title, venue, city, organizer or event ID" className="w-full rounded-xl border border-neutral-800 bg-neutral-900 py-2 pl-9 pr-3 text-xs text-white outline-none focus:border-neutral-600" />
            </div>
            <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Status" className="rounded-xl border border-neutral-800 bg-neutral-900 px-3 py-2 text-xs text-white outline-none [color-scheme:dark]">
              <option value="">All statuses</option>
              {["PUBLISHED", "DRAFT", "TAKEN_DOWN", "CANCELLED", "COMPLETED"].map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <button type="button" onClick={() => q.trim() && void openEvent(q.trim())} className="rounded-xl border border-neutral-800 px-3 py-2 text-xs font-semibold text-neutral-200 hover:border-neutral-700 cursor-pointer">Lookup ID</button>
          </div>
          {loading ? <div className="text-xs text-neutral-500">Loading events...</div> : filtered.length === 0 ? <EmptyState message="No events match." /> : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-neutral-800 text-neutral-400"><tr><th className="py-2 pr-3 font-medium">Event</th><th className="py-2 pr-3 font-medium">Status</th><th className="py-2 pr-3 font-medium">Date</th><th className="py-2 pr-3 font-medium text-right">Sold</th><th className="py-2 font-medium text-right">Gross</th></tr></thead>
                <tbody className="divide-y divide-neutral-900">
                  {filtered.map((e) => (
                    <tr key={e.id} onClick={() => void openEvent(e.id)} className={`cursor-pointer hover:bg-neutral-900/50 ${selected?.id === e.id ? "bg-neutral-900/60" : ""}`}>
                      <td className="py-3 pr-3"><p className="font-medium text-white">{e.title || "Untitled"}</p><p className="text-[10px] text-neutral-500">{[e.organizer?.fullName || e.organizer?.email, e.city].filter(Boolean).join(" · ") || e.id}</p></td>
                      <td className="py-3 pr-3"><StatusPill value={e.status} /></td>
                      <td className="py-3 pr-3 text-neutral-400">{e.startDate ? new Date(e.startDate).toLocaleDateString() : "—"}</td>
                      <td className="py-3 pr-3 text-right tabular-nums text-neutral-300">{typeof e.ticketsSold === "number" ? `${e.ticketsSold}${e.totalCapacity ? ` / ${e.totalCapacity}` : ""}` : "—"}</td>
                      <td className="py-3 text-right tabular-nums text-neutral-300">{typeof e.grossRevenue === "number" ? money(e.grossRevenue) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {pages.totalPages > 1 && (
                <div className="mt-3 flex items-center justify-between text-[11px] text-neutral-400">
                  <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-full border border-neutral-800 px-3 py-1.5 disabled:opacity-40 cursor-pointer">Previous</button>
                  <span>Page {page} of {pages.totalPages}</span>
                  <button type="button" disabled={page >= pages.totalPages} onClick={() => setPage((p) => p + 1)} className="rounded-full border border-neutral-800 px-3 py-1.5 disabled:opacity-40 cursor-pointer">Next</button>
                </div>
              )}
            </div>
          )}
        </Panel>

        <Panel title="Event Detail" className="xl:col-span-5" action={selected ? <div className="flex gap-2"><button type="button" onClick={() => void onEdit()} className="rounded-full border border-neutral-800 px-3 py-1.5 text-[11px] font-semibold text-neutral-200 cursor-pointer">Edit</button><button type="button" onClick={() => void onAddTier()} className="rounded-full border border-neutral-800 px-3 py-1.5 text-[11px] font-semibold text-neutral-200 cursor-pointer">Add Tier</button><button type="button" onClick={() => setConfirmDelete(true)} className="rounded-full border border-rose-500/30 px-3 py-1.5 text-[11px] font-semibold text-rose-300 cursor-pointer"><Trash2 className="inline h-3 w-3" /></button></div> : undefined}>
          {!selected ? <EmptyState message="Select an event or lookup by ID to inspect details, guests, and tiers." /> : (
            <div className="space-y-4 text-xs">
              <div className="flex items-start justify-between gap-3">
                <div><p className="text-sm font-semibold text-white">{selected.title}</p><p className="mt-1 font-mono text-[10px] text-neutral-500 break-all">{selected.id}</p></div>
                <StatusPill value={selected.status} />
              </div>
              <div className="flex flex-wrap gap-2">
                {(selStatus === "PUBLISHED" || selStatus === "DRAFT") && (
                  <button type="button" onClick={() => { setModError(null); setModerate("takedown"); }} className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/40 px-3 py-1.5 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/10 cursor-pointer"><EyeOff className="h-3 w-3" />Take down</button>
                )}
                {selStatus === "TAKEN_DOWN" && (
                  <button type="button" onClick={() => { setModError(null); setModerate("restore"); }} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[11px] font-semibold text-black cursor-pointer"><RotateCcw className="h-3 w-3" />Restore</button>
                )}
                {selStatus !== "CANCELLED" && selStatus !== "COMPLETED" && (
                  <button type="button" onClick={() => { setModError(null); setModerate("cancel"); }} className="inline-flex items-center gap-1.5 rounded-full border border-neutral-800 px-3 py-1.5 text-[11px] font-semibold text-neutral-300 hover:text-white cursor-pointer"><Ban className="h-3 w-3" />Cancel and refund</button>
                )}
              </div>
              {selStatus === "TAKEN_DOWN" && (
                <div className="rounded-xl border border-rose-500/30 bg-rose-950/30 p-3 text-rose-200">
                  Taken down{selected.takenDownAt ? ` ${new Date(String(selected.takenDownAt)).toLocaleString()}` : ""}
                  {selected.takedownSource === "SUSPENSION" ? " because the host is suspended" : ""}.
                  {selected.takedownReason ? ` Reason: ${String(selected.takedownReason)}` : ""}
                </div>
              )}
              <p className="text-neutral-400 whitespace-pre-line">{selected.description || "No description."}</p>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="rounded-xl border border-neutral-800 bg-neutral-900/40 p-3"><p className="text-neutral-500">Type</p><p className="mt-1 text-white">{selected.eventType || "—"}</p></div>
                <div className="rounded-xl border border-neutral-800 bg-neutral-900/40 p-3"><p className="text-neutral-500">Start</p><p className="mt-1 text-white">{selected.startDate ? new Date(selected.startDate).toLocaleString() : "—"}</p></div>
              </div>
              <div>
                <p className="mb-2 font-semibold text-neutral-300">Tiers ({(selected.tiers || []).length})</p>
                <div className="space-y-2">
                  {(selected.tiers || []).length === 0 ? <p className="text-neutral-500">No tiers returned on event payload.</p> : (selected.tiers || []).map((t, i) => (
                    <div key={String(t.id || i)} className="flex items-center justify-between rounded-xl border border-neutral-800 bg-neutral-900/40 px-3 py-2">
                      <span className="text-neutral-200">{String(t.name || t.title || "Tier")}</span>
                      <span className="font-mono tabular-nums text-neutral-400">${Number(t.price || 0).toFixed(2)} · cap {String(t.totalCapacity ?? t.quantity ?? "—")}</span>
                    </div>
                  ))}
                </div>
              </div>
              {history.length > 0 && (
                <div>
                  <p className="mb-2 font-semibold text-neutral-300">Moderation history</p>
                  <ol className="space-y-2">
                    {history.map((h) => (
                      <li key={h.id} className="rounded-xl border border-neutral-800 bg-neutral-900/30 px-3 py-2">
                        <p className="flex justify-between gap-3"><span className="font-semibold text-neutral-200">{h.action.replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase())}</span><span className="shrink-0 text-[10px] text-neutral-500">{new Date(h.createdAt).toLocaleString()}</span></p>
                        {h.reason && <p className="mt-1 text-neutral-400">{h.reason}</p>}
                        {h.admin && <p className="mt-1 text-[10px] text-neutral-600">by {h.admin.name || h.admin.email}</p>}
                      </li>
                    ))}
                  </ol>
                </div>
              )}
              <div>
                <p className="mb-2 font-semibold text-neutral-300">Guests ({guests.length})</p>
                <div className="max-h-48 overflow-auto rounded-xl border border-neutral-800">
                  {guests.length === 0 ? <div className="p-3 text-neutral-500">No guests returned.</div> : guests.slice(0, 50).map((g, i) => (
                    <div key={String(g.id || i)} className="flex items-center justify-between border-b border-neutral-900 px-3 py-2 last:border-b-0">
                      <span className="truncate text-neutral-200">{g.name || g.email || "Guest"}</span>
                      <span className="ml-3 shrink-0 text-[10px] text-neutral-500">{g.checkedIn ? "CHECKED IN" : "PENDING"}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </Panel>
      </div>

      <ReasonModal
        open={moderate !== null}
        optional={moderate === "restore"}
        danger={moderate !== "restore"}
        title={moderate === "takedown" ? "Take this event down" : moderate === "restore" ? "Put this event back up" : "Cancel this event"}
        body={
          moderate === "takedown"
            ? "It's hidden from the public and stops selling straight away. Tickets already sold still work. We email the host the reason, and they can't edit it until you restore it."
            : moderate === "restore"
              ? "It goes back to being public and on sale, if it hasn't ended."
              : "Every paid order is refunded automatically, ticket holders are told, and the event can't be published again. This can't be undone."
        }
        confirmLabel={moderate === "takedown" ? "Take down" : moderate === "restore" ? "Restore" : "Cancel and refund"}
        busy={busy}
        error={modError}
        onClose={() => setModerate(null)}
        onConfirm={(reason) => void onModerate(reason)}
      />
      <ConfirmModal open={confirmDelete} title="Delete event" danger confirmLabel="Delete Event" busy={busy}
        body={<span>This will call <code className="text-rose-300">DELETE /api/events/:id</code> for <span className="font-mono text-neutral-200">{selected?.id}</span>. This action is destructive.</span>}
        onClose={() => setConfirmDelete(false)} onConfirm={() => void onDelete()} />
    </div>
  );
};
export default EventsPage;

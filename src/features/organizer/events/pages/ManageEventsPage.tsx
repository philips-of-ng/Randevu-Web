import React, { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, MapPin, Plus, RefreshCw, Search } from "lucide-react";
import { apiClient } from "@/lib/api-client";

type Lifecycle = "live" | "draft" | "past" | "cancelled";
type Tab = "all" | Lifecycle;

interface OrganizerEvent {
  id: string;
  title: string;
  category: string;
  start: Date | null;
  end: Date | null;
  place: string;
  lifecycle: Lifecycle;
  sold: number;
  capacity: number;
  gross: number;
  orders: number;
  flyerUrl?: string;
  tierCount: number;
  lowestPrice: number | null;
}

const PAGE_SIZE = 50; // API maximum
const MAX_PAGES = 10;

const toDate = (v: unknown) => {
  if (!v) return null;
  const d = new Date(String(v));
  return Number.isNaN(d.getTime()) ? null : d;
};
const num = (v: unknown) => {
  const n = typeof v === "number" ? v : parseFloat(String(v ?? ""));
  return Number.isFinite(n) ? n : 0;
};

/**
 * GET /events/organizer/my-events returns database rows: startDate/endDate,
 * venue/address/city, bannerUrl, an uppercase status, ticketTiers with
 * price (dollars), totalCapacity, availableCapacity and ticketsSold, and _count.orders.
 */
function toOrganizerEvent(raw: any, now: Date): OrganizerEvent {
  const tiers: any[] = Array.isArray(raw?.ticketTiers) ? raw.ticketTiers : [];
  const start = toDate(raw?.startDate);
  const end = toDate(raw?.endDate) || start;
  const status = String(raw?.status || "").toUpperCase();
  const lifecycle: Lifecycle =
    status === "CANCELLED"
      ? "cancelled"
      : status === "DRAFT"
        ? "draft"
        : status === "COMPLETED" || (end && end < now)
          ? "past"
          : "live";

  // Older rows may lack ticketsSold; fall back to the capacity already used.
  const soldPerTier = (t: any) =>
    t?.ticketsSold != null ? num(t.ticketsSold) : Math.max(0, num(t?.totalCapacity) - num(t?.availableCapacity));
  const sold = tiers.reduce((n, t) => n + soldPerTier(t), 0);
  const prices = tiers.map((t) => num(t?.price));
  const city = raw?.city || "";
  const isOnline = /^online$/i.test(city) || raw?.isVirtual;

  return {
    id: String(raw?.id),
    title: raw?.title || "Untitled event",
    category: raw?.eventType || raw?.category || "Event",
    start,
    end,
    place: isOnline ? "Online" : [raw?.venue, city].filter(Boolean).join(", ") || raw?.address || "Venue TBA",
    lifecycle,
    sold,
    capacity: tiers.reduce((n, t) => n + num(t?.totalCapacity), 0),
    gross: tiers.reduce((sum, t) => sum + soldPerTier(t) * num(t?.price), 0),
    orders: num(raw?._count?.orders),
    flyerUrl: raw?.bannerUrl || raw?.flyerUrl || undefined,
    tierCount: tiers.length,
    lowestPrice: prices.length ? Math.min(...prices) : null,
  };
}

async function fetchAllMyEvents(signal?: AbortSignal) {
  const rows: any[] = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const res = await apiClient.get("/events/organizer/my-events", { params: { page, limit: PAGE_SIZE }, signal });
    const body = res.data;
    const data = Array.isArray(body?.data) ? body.data : Array.isArray(body?.events) ? body.events : Array.isArray(body) ? body : [];
    rows.push(...data);
    const totalPages = num(body?.pagination?.totalPages) || 1;
    if (page >= totalPages || data.length < PAGE_SIZE) break;
  }
  return rows;
}

const money = (n: number) =>
  `$${n.toLocaleString(undefined, { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;

const STATUS_STYLE: Record<Lifecycle, { label: string; cls: string }> = {
  live: { label: "Live", cls: "bg-emerald-400 text-black" },
  draft: { label: "Draft", cls: "bg-amber-300 text-black" },
  past: { label: "Ended", cls: "bg-neutral-700 text-neutral-200" },
  cancelled: { label: "Cancelled", cls: "bg-[#E8202A] text-white" },
};

export const ManageEventsPage: React.FC = () => {
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("all");
  const [query, setQuery] = useState("");

  const { data: rows, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ["organizer", "my-events"],
    queryFn: ({ signal }) => fetchAllMyEvents(signal),
  });

  const events = useMemo(() => {
    const now = new Date();
    const list = (rows || []).map((r) => toOrganizerEvent(r, now));
    // Live events soonest first, then drafts, then past/cancelled most recent first.
    const rank: Record<Lifecycle, number> = { live: 0, draft: 1, past: 2, cancelled: 3 };
    return list.sort((a, b) => {
      if (rank[a.lifecycle] !== rank[b.lifecycle]) return rank[a.lifecycle] - rank[b.lifecycle];
      const at = a.start?.getTime() ?? 0;
      const bt = b.start?.getTime() ?? 0;
      return a.lifecycle === "live" || a.lifecycle === "draft" ? at - bt : bt - at;
    });
  }, [rows]);

  const counts = useMemo(() => {
    const c: Record<Tab, number> = { all: events.length, live: 0, draft: 0, past: 0, cancelled: 0 };
    events.forEach((e) => (c[e.lifecycle] += 1));
    return c;
  }, [events]);

  const totals = useMemo(
    () => ({
      sold: events.reduce((n, e) => n + e.sold, 0),
      gross: events.reduce((n, e) => n + e.gross, 0),
    }),
    [events],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return events.filter(
      (e) =>
        (tab === "all" || e.lifecycle === tab) &&
        (!q || [e.title, e.place, e.category].join(" ").toLowerCase().includes(q)),
    );
  }, [events, tab, query]);

  const tabs: { id: Tab; label: string }[] = [
    { id: "all", label: "All" },
    { id: "live", label: "Live" },
    { id: "draft", label: "Drafts" },
    { id: "past", label: "Ended" },
    ...(counts.cancelled ? [{ id: "cancelled" as Tab, label: "Cancelled" }] : []),
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="font-serif text-4xl leading-none text-white">Your events</h2>
          <p className="mt-2 text-[13px] text-neutral-400">Every event you've created, with live ticket sales.</p>
        </div>
        <Link
          to="/organizer/events/create"
          className="inline-flex items-center justify-center gap-2 bg-[#E8202A] px-5 py-3 text-[13px] font-bold text-white transition hover:bg-[#ff2f39]"
        >
          <Plus className="h-4 w-4" /> Create event
        </Link>
      </div>

      <dl className="grid grid-cols-2 gap-px border border-white/10 bg-white/10 sm:grid-cols-4">
        {[
          ["Events", counts.all.toLocaleString()],
          ["Live now", counts.live.toLocaleString()],
          ["Tickets sold", totals.sold.toLocaleString()],
          ["Gross sales", money(totals.gross)],
        ].map(([label, value]) => (
          <div key={label} className="bg-[#0b0b0c] p-5">
            <dd className="font-serif text-3xl leading-none text-white tabular-nums">{isLoading ? "–" : value}</dd>
            <dt className="mt-2 text-[11px] font-bold uppercase tracking-[0.18em] text-neutral-500">{label}</dt>
          </div>
        ))}
      </dl>

      <div className="flex flex-col gap-4 border-b border-white/10 sm:flex-row sm:items-end sm:justify-between">
        <div role="tablist" aria-label="Filter events" className="scrollbar-hide -mb-px flex gap-6 overflow-x-auto">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`relative shrink-0 cursor-pointer pb-3 text-[14px] font-semibold transition ${
                tab === t.id ? "text-white after:absolute after:inset-x-0 after:bottom-0 after:h-[2px] after:bg-[#E8202A]" : "text-neutral-500 hover:text-white"
              }`}
            >
              {t.label} <span className="ml-0.5 text-neutral-500 tabular-nums">{counts[t.id]}</span>
            </button>
          ))}
        </div>
        <label className="relative mb-3 w-full sm:w-64">
          <span className="sr-only">Search your events</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search title, venue, type"
            className="w-full border border-white/10 bg-white/[0.04] py-2.5 pl-9 pr-3 text-[13px] text-white placeholder-neutral-500 outline-none focus:border-white/40"
          />
        </label>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-28 animate-pulse bg-neutral-900" />
          ))}
        </div>
      ) : isError ? (
        <div className="border border-white/10 p-8 text-center">
          <p className="font-serif text-2xl text-white">We couldn't load your events.</p>
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="mt-5 inline-flex cursor-pointer items-center gap-2 bg-white px-5 py-3 text-[13px] font-bold text-black transition hover:bg-[#E8202A] hover:text-white disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} /> Try again
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="border border-dashed border-white/15 px-6 py-16 text-center">
          <CalendarDays className="mx-auto h-7 w-7 text-neutral-600" />
          <p className="mt-4 font-serif text-2xl text-white">
            {events.length === 0 ? "You haven't created an event yet." : "No events match."}
          </p>
          {events.length === 0 && (
            <Link to="/organizer/events/create" className="mt-5 inline-block bg-white px-5 py-3 text-[13px] font-bold text-black transition hover:bg-[#E8202A] hover:text-white">
              Create your first event
            </Link>
          )}
        </div>
      ) : (
        <ul className="space-y-3">
          {filtered.map((e) => {
            const pct = e.capacity > 0 ? Math.min(100, Math.round((e.sold / e.capacity) * 100)) : 0;
            const st = STATUS_STYLE[e.lifecycle];
            return (
              <li key={e.id}>
                <button
                  type="button"
                  onClick={() => navigate(`/organizer/events/${encodeURIComponent(e.id)}`)}
                  className={`group grid w-full cursor-pointer grid-cols-[84px_1fr] items-stretch gap-0 overflow-hidden border border-white/10 bg-white/[0.02] text-left transition hover:border-white/40 md:grid-cols-[120px_1fr_260px] ${
                    e.lifecycle === "past" || e.lifecycle === "cancelled" ? "opacity-75 hover:opacity-100" : ""
                  }`}
                >
                  <div className="relative min-h-[112px] bg-neutral-900">
                    {e.flyerUrl ? (
                      <img src={e.flyerUrl} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                    ) : (
                      <span className="absolute inset-0 flex items-center justify-center font-serif text-3xl text-neutral-700">{e.title[0]}</span>
                    )}
                  </div>

                  <div className="min-w-0 p-4 md:p-5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.14em] ${st.cls}`}>{st.label}</span>
                      <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-neutral-500">{e.category}</span>
                    </div>
                    <h3 className="mt-2 truncate font-serif text-xl text-white group-hover:underline group-hover:decoration-[#E8202A] group-hover:decoration-2 group-hover:underline-offset-4 md:text-2xl">
                      {e.title}
                    </h3>
                    <p className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-neutral-400">
                      <span className="inline-flex items-center gap-1.5">
                        <CalendarDays className="h-3.5 w-3.5 text-neutral-600" />
                        {e.start
                          ? `${e.start.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" })} · ${e.start.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}`
                          : "Date TBA"}
                      </span>
                      <span className="inline-flex min-w-0 items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-neutral-600" />
                        <span className="truncate">{e.place}</span>
                      </span>
                    </p>
                  </div>

                  <div className="col-span-2 border-t border-white/10 p-4 md:col-span-1 md:border-l md:border-t-0 md:p-5">
                    <div className="flex items-baseline justify-between text-[12px]">
                      <span className="text-neutral-500">Sold</span>
                      <span className="tabular-nums text-white">
                        <span className="font-serif text-xl">{e.sold.toLocaleString()}</span>
                        <span className="text-neutral-500"> / {e.capacity.toLocaleString()}</span>
                      </span>
                    </div>
                    <div className="mt-2 h-[3px] bg-white/10" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Tickets sold">
                      <div className="h-full bg-[#E8202A]" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="mt-3 flex justify-between text-[12px]">
                      <span className="text-neutral-500">
                        {e.tierCount} {e.tierCount === 1 ? "ticket type" : "ticket types"}
                        {e.lowestPrice !== null ? ` · ${e.lowestPrice === 0 ? "Free" : `from ${money(e.lowestPrice)}`}` : ""}
                      </span>
                      <span className="font-semibold tabular-nums text-white">{money(e.gross)}</span>
                    </div>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {!isLoading && !isError && events.length > 0 && (
        <p className="text-[12px] text-neutral-500">
          Gross sales are ticket price × tickets sold. Buyers pay Randevu's service fee on top, so you keep the ticket price. See Payouts for what you'll receive.
        </p>
      )}
    </div>
  );
};

export default ManageEventsPage;

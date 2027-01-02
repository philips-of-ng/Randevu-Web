import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useParams, useNavigate, useLocation, Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  Copy,
  Download,
  Search,
  Plus,
  QrCode,
  ExternalLink,
  X,
  ImageOff,
  Pencil,
  MoreHorizontal,
  EyeOff,
  Eye,
  CopyPlus,
  Ban,
  Trash2,
  Mail,
  ScanLine,
  Megaphone,
  Tag,
  ShieldAlert,
} from "lucide-react";
import MessageGuestsModal from "@/features/launch/MessageGuestsModal";
import PastBuyersModal from "@/features/launch/PastBuyersModal";
import PricePhasesModal, { type TierPhase } from "@/features/launch/PricePhasesModal";
import { DoorSalesSection } from "@/features/launch/DoorSales";
import { apiClient } from "@/lib/api-client";
import { buildGateLink } from "@/lib/gate-session";
import { getTierSaleStatus } from "@/features/discovery/utils/normalizeEvent";
import DoorStaffPanel from "@/features/organizer/door-staff/DoorStaffPanel";
import type { RevealedPin } from "@/features/organizer/door-staff/doorStaffApi";
import { useAuth } from "@/context/AuthContext";
import { isFormDirty, loadDraft, saveDraft } from "../create/lib/draft";
import { eventToDraft } from "../manage/duplicate";
import { ConfirmModal, EditEventModal, PosterQrModal } from "../manage/EventManageModals";

type ManageModal = "edit" | "qr" | "unpublish" | "publish" | "cancel" | "delete" | "duplicate" | null;

interface TicketTier {
  id: string;
  title: string;
  price: number;
  quantity: number;
  sold: number;
  available: number;
  salesStart?: string;
  salesEnd?: string;
  /** The price without any early bird; `price` is what buyers pay right now. */
  regularPrice: number;
  priceLabel: string | null;
  phases: TierPhase[];
}

interface Guest {
  id: string;
  name: string;
  email: string;
  ticketTier: string;
  ticketCode: string;
  checkedIn: boolean;
  purchaseDate: string;
}

/** GET /analytics/event/:id → data */
interface EventAnalytics {
  totalRevenue?: number;
  totalOrders?: number;
  totalTicketsSold?: number;
  totalCheckedIn?: number;
  tierBreakdown?: Array<{ tierId: string; revenue: number }>;
}


type Lifecycle = "live" | "draft" | "past" | "cancelled" | "taken-down";
const STATUS_STYLE: Record<Lifecycle, { label: string; cls: string }> = {
  "taken-down": { label: "Taken down", cls: "bg-[#E8202A] text-white" },
  live: { label: "Live", cls: "bg-emerald-400 text-black" },
  draft: { label: "Draft", cls: "bg-amber-300 text-black" },
  past: { label: "Ended", cls: "bg-neutral-700 text-neutral-200" },
  cancelled: { label: "Cancelled", cls: "bg-[#E8202A] text-white" },
};

/** Whole dollars stay whole; anything with cents shows both digits ($4,822.40). */
const money = (n: number) => {
  const cents = Math.round(n * 100) % 100 !== 0;
  return `$${n.toLocaleString(undefined, { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: 2 })}`;
};

const fmtWhen = (v?: string) => {
  if (!v) return null;
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
};

const fmtShort = (v?: string) => {
  if (!v) return null;
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
};

/** <input type="datetime-local"> wants local time without a zone. */
const toLocalInput = (d: Date) => {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const label = "text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500";
const inputCls =
  "w-full border border-white/10 bg-white/[0.03] px-3.5 py-3 text-[14px] text-white outline-none transition-colors placeholder:text-neutral-600 focus:border-white/40";

function normalizeTier(t: any, idx: number): TicketTier {
  const capacity = Number(t.totalCapacity ?? t.quantity ?? t.capacity) || 0;
  const available =
    typeof t.availableCapacity === "number" ? t.availableCapacity : capacity;
  const sold =
    typeof t.ticketsSold === "number"
      ? t.ticketsSold
      : typeof t.sold === "number"
        ? t.sold
        : Math.max(0, capacity - available);
  return {
    id: String(t.id || t._id || `tier-${idx}`),
    title: String(t.title || t.name || "General admission"),
    price: typeof t.price === "number" ? t.price : parseFloat(t.price) || 0,
    quantity: capacity,
    sold,
    available,
    salesStart: t.salesStart || undefined,
    salesEnd: t.salesEnd || undefined,
    regularPrice: typeof t.regularPrice === "number" ? t.regularPrice : typeof t.price === "number" ? t.price : parseFloat(t.price) || 0,
    priceLabel: typeof t.priceLabel === "string" ? t.priceLabel : null,
    phases: Array.isArray(t.pricePhases)
      ? t.pricePhases.map((p: any) => ({
          id: p.id,
          label: String(p.label || ""),
          price: Number(p.price) || 0,
          endsAt: p.endsAt || null,
          endsAfterSold: typeof p.endsAfterSold === "number" ? p.endsAfterSold : null,
          ended: Boolean(p.ended),
        }))
      : [],
  };
}

export const EventDetailsPage: React.FC = () => {
  const { eventId } = useParams<{ eventId: string }>();
  const navigate = useNavigate();

  const { user } = useAuth();
  const userId = user?.id ? String(user.id) : undefined;
  const [copied, setCopied] = useState<"share" | "gate" | "emails" | null>(null);
  const [modal, setModal] = useState<ManageModal>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  // PINs set in the create-event wizard, passed along once so they can be shared.
  const routerLocation = useLocation();
  const [wizardHandoff] = useState(
    () =>
      (routerLocation.state as {
        doorStaffPins?: RevealedPin[];
        doorStaffError?: string;
      } | null) || {}
  );
  useEffect(() => {
    // Don't keep PINs in browser history once they're on screen.
    if (routerLocation.state) {
      navigate(routerLocation.pathname + routerLocation.search, { replace: true, state: null });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [guestSearch, setGuestSearch] = useState("");
  const [guestTab, setGuestTab] = useState<"all" | "checked-in" | "pending">("all");

  const [eventData, setEventData] = useState<any>(null);
  const [analytics, setAnalytics] = useState<EventAnalytics | null>(null);
  const [guests, setGuests] = useState<Guest[]>([]);
  const [tiers, setTiers] = useState<TicketTier[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showTierModal, setShowTierModal] = useState(false);
  const [tierForm, setTierForm] = useState({
    title: "",
    price: "",
    quantity: "",
    salesStart: "",
    salesEnd: "",
  });
  const [tierError, setTierError] = useState<string | null>(null);
  const [messaging, setMessaging] = useState(false);
  const [toPastBuyers, setToPastBuyers] = useState(false);
  const [sentToPastBuyers, setSentToPastBuyers] = useState(false);
  const [phaseTierId, setPhaseTierId] = useState<string | null>(null);
  const [savingTier, setSavingTier] = useState(false);

  const fetchEventCommandCenter = useCallback(async (opts?: { silent?: boolean }) => {
    if (!eventId) return;
    const silent = Boolean(opts && (opts as { silent?: boolean }).silent === true);
    try {
      if (!silent) setIsLoading(true);
      setError(null);

      const eventRes = await apiClient.get(`/events/${eventId}`);
      const rawEvent = eventRes.data?.event || eventRes.data?.data || eventRes.data;
      if (!rawEvent || typeof rawEvent !== "object") {
        throw new Error("Invalid event payload");
      }

      const rawTiers = rawEvent?.ticketTiers || rawEvent?.tiers || [];

      const [analyticsRes, guestsRes] = await Promise.allSettled([
        apiClient.get(`/analytics/event/${eventId}`),
        apiClient.get(`/events/${eventId}/guests`),
      ]);

      const fetchedAnalytics =
        analyticsRes.status === "fulfilled"
          ? analyticsRes.value.data?.data || analyticsRes.value.data || null
          : null;
      const rawGuests =
        guestsRes.status === "fulfilled"
          ? guestsRes.value.data?.data || guestsRes.value.data?.guests || guestsRes.value.data || []
          : [];

      setEventData(rawEvent);
      setTiers(Array.isArray(rawTiers) ? rawTiers.map(normalizeTier) : []);
      setAnalytics(fetchedAnalytics);
      setGuests(Array.isArray(rawGuests) ? rawGuests : []);
    } catch (err: any) {
      // A background refresh that fails keeps what's on screen.
      if (!silent) {
        setError(err?.response?.data?.message || "Could not load this event. Check your connection and try again.");
      }
    } finally {
      if (!silent) setIsLoading(false);
    }
  }, [eventId]);
  const refreshQuietly = useCallback(() => fetchEventCommandCenter({ silent: true }), [fetchEventCommandCenter]);

  useEffect(() => {
    fetchEventCommandCenter();
  }, [fetchEventCommandCenter]);

  // The backend requires a sales window for every tier; default to the event's.
  const openTierModal = () => {
    const now = new Date();
    const evStart = eventData?.ticketSalesStart ? new Date(eventData.ticketSalesStart) : now;
    const start = evStart > now ? evStart : now;
    const endRaw = eventData?.ticketSalesEnd || eventData?.endDate || eventData?.startDate;
    const end = endRaw ? new Date(endRaw) : new Date(now.getTime() + 7 * 864e5);
    setTierForm({
      title: "",
      price: "",
      quantity: "",
      salesStart: toLocalInput(start),
      salesEnd: toLocalInput(end),
    });
    setTierError(null);
    setShowTierModal(true);
  };

  const handleCreateTier = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = tierForm.title.trim();
    const price = parseFloat(tierForm.price);
    const qty = parseInt(tierForm.quantity, 10);
    if (title.length < 2) return setTierError("Give the ticket a name (at least 2 characters).");
    if (!Number.isFinite(price) || price < 0) return setTierError("Enter a price, or 0 for a free ticket.");
    if (!Number.isFinite(qty) || qty < 1) return setTierError("Enter how many tickets are available.");
    const salesStart = new Date(tierForm.salesStart);
    const salesEnd = new Date(tierForm.salesEnd);
    if (Number.isNaN(salesStart.getTime()) || Number.isNaN(salesEnd.getTime())) {
      return setTierError("Pick when sales open and close.");
    }
    if (salesEnd <= salesStart) return setTierError("Sales must close after they open.");

    try {
      setSavingTier(true);
      setTierError(null);
      const res = await apiClient.post(`/events/${eventId}/tiers`, {
        name: title,
        price,
        totalCapacity: qty,
        salesStart: salesStart.toISOString(),
        salesEnd: salesEnd.toISOString(),
      });
      const created = res.data?.data || res.data?.tier || null;
      if (created && typeof created === "object" && created.id) {
        setTiers((prev) => [...prev, normalizeTier(created, prev.length)]);
      } else {
        await fetchEventCommandCenter();
      }
      setShowTierModal(false);
    } catch (err: any) {
      setTierError(err?.message || "Couldn't add that ticket type. Try again.");
    } finally {
      setSavingTier(false);
    }
  };

  const copy = (kind: "share" | "gate" | "emails") => {
    if (!eventId) return;
    const text =
      kind === "share"
        ? `${window.location.origin}/events/${eventId}`
        : kind === "gate"
          ? buildGateLink(eventId)
          : [...new Set(guests.map((g) => g.email).filter(Boolean))].join(", ");
    navigator.clipboard.writeText(text);
    setCopied(kind);
    setTimeout(() => setCopied(null), 2000);
  };

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(t);
  }, [notice]);

  const setStatus = async (next: "DRAFT" | "PUBLISHED" | "CANCELLED", message: string) => {
    await apiClient.patch(`/events/${encodeURIComponent(eventId!)}`, { status: next });
    setModal(null);
    setNotice(message);
    await fetchEventCommandCenter();
  };

  const deleteEvent = async () => {
    await apiClient.delete(`/events/${encodeURIComponent(eventId!)}`);
    navigate("/organizer/events", { replace: true });
  };

  const duplicate = (force = false) => {
    const existing = loadDraft(userId);
    if (!force && existing && isFormDirty(existing.form)) {
      setModal("duplicate");
      return;
    }
    saveDraft(userId, eventToDraft(eventData));
    navigate("/organizer/events/create");
  };

  const guestList = Array.isArray(guests) ? guests : [];
  const checkedInCount = guestList.filter((g) => g.checkedIn).length;
  const filteredGuests = guestList.filter((g) => {
    const q = guestSearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      g.name?.toLowerCase().includes(q) ||
      g.email?.toLowerCase().includes(q) ||
      g.ticketCode?.toLowerCase().includes(q);
    if (guestTab === "checked-in") return matchesSearch && g.checkedIn;
    if (guestTab === "pending") return matchesSearch && !g.checkedIn;
    return matchesSearch;
  });

  const handleExportGuestsCsv = () => {
    const cell = (v: string) => `"${String(v || "").replace(/"/g, '""')}"`;
    const rows = [
      ["Name", "Email", "Ticket", "Ticket code", "Purchased", "Status"],
      ...filteredGuests.map((g) => [
        cell(g.name),
        cell(g.email),
        cell(g.ticketTier),
        cell(g.ticketCode),
        g.purchaseDate ? new Date(g.purchaseDate).toLocaleDateString() : "",
        g.checkedIn ? "Checked in" : "Not yet",
      ]),
    ];
    const csv = rows.map((r) => r.join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `event-${eventId}-guests.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const { ticketsSold, totalCapacity, grossRevenue, netPayout, percentageSold, checkedIn } =
    useMemo(() => {
      const capacity = tiers.reduce((sum, t) => sum + (t.quantity || 0), 0);
      const tierSold = tiers.reduce((sum, t) => sum + (t.sold || 0), 0);
      const tierRevenue = tiers.reduce((sum, t) => sum + (t.sold || 0) * (t.price || 0), 0);

      const sold =
        typeof analytics?.totalTicketsSold === "number" ? analytics.totalTicketsSold : tierSold;
      const gross =
        typeof analytics?.totalRevenue === "number" ? analytics.totalRevenue : tierRevenue;
      const inCount =
        typeof analytics?.totalCheckedIn === "number" ? analytics.totalCheckedIn : checkedInCount;

      return {
        ticketsSold: sold,
        totalCapacity: capacity,
        grossRevenue: gross,
        // The platform fee is added on top for buyers, so organizers keep the full ticket price.
        netPayout: Number(gross.toFixed(2)),
        percentageSold: capacity > 0 ? Math.min(100, Math.round((sold / capacity) * 100)) : 0,
        checkedIn: inCount,
      };
    }, [tiers, analytics, checkedInCount]);

  if (isLoading) {
    return (
      <div className="mx-auto max-w-6xl space-y-8">
        <div className="h-4 w-24 animate-pulse bg-white/[0.06]" />
        <div className="grid gap-8 lg:grid-cols-[320px_minmax(0,1fr)]">
          <div className="aspect-[4/5] animate-pulse bg-white/[0.04]" />
          <div className="space-y-4">
            <div className="h-12 w-3/4 animate-pulse bg-white/[0.06]" />
            <div className="h-4 w-1/2 animate-pulse bg-white/[0.04]" />
            <div className="h-4 w-1/3 animate-pulse bg-white/[0.04]" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !eventData) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center text-center">
        <p className="font-serif text-3xl text-white">Couldn't open this event</p>
        <p className="mt-3 text-[14px] text-neutral-400">{error || "It may have been deleted."}</p>
        <div className="mt-6 flex gap-2">
          <button
            type="button"
            onClick={() => fetchEventCommandCenter()}
            className="bg-white px-5 py-3 text-[13px] font-bold text-black transition-colors hover:bg-[#E8202A] hover:text-white"
          >
            Try again
          </button>
          <Link
            to="/organizer/events"
            className="border border-white/15 px-5 py-3 text-[13px] font-bold text-white hover:border-white/40"
          >
            All events
          </Link>
        </div>
      </div>
    );
  }

  const flyerSrc = eventData.flyerUrl || eventData.bannerUrl;
  const startDateRaw = eventData.startDate || eventData.schedule?.startDate;
  const endDateRaw = eventData.endDate || eventData.schedule?.endDate;
  const status = String(eventData.status || "").toUpperCase();
  const endAt = endDateRaw ? new Date(endDateRaw) : null;
  const lifecycle: Lifecycle =
    status === "CANCELLED"
      ? "cancelled"
      : status === "TAKEN_DOWN"
        ? "taken-down"
        : status === "DRAFT"
        ? "draft"
        : status === "COMPLETED" || (endAt && endAt < new Date())
          ? "past"
          : "live";
  const st = STATUS_STYLE[lifecycle];
  const isVirtual = Boolean(eventData.isVirtual || eventData.location?.isVirtual);
  const cityLabel =
    eventData.city || eventData.location?.city || (isVirtual ? "Online" : "Location to be announced");
  const addressLabel =
    eventData.venue ||
    eventData.address ||
    [eventData.location?.streetAddress, eventData.location?.stateCountry].filter(Boolean).join(", ");
  const salesOpen = fmtShort(eventData.ticketSalesStart);
  const salesClose = fmtShort(eventData.ticketSalesEnd);

  const meta = [
    {
      k: "When",
      v: fmtWhen(startDateRaw) || "Date to be announced",
      sub: endDateRaw ? `Ends ${fmtWhen(endDateRaw)}` : null,
    },
    {
      k: "Where",
      v: cityLabel,
      sub: addressLabel || null,
    },
    {
      k: "Ticket sales",
      v: salesOpen && salesClose ? `${salesOpen} – ${salesClose}` : "Follows each ticket's dates",
      sub: null,
    },
  ];

  const stats = [
    { k: "Gross sales", v: money(grossRevenue), sub: `${analytics?.totalOrders ?? "—"} orders` },
    { k: "Your payout", v: money(netPayout), sub: "Buyers pay the service fee on top" },
    {
      k: "Sold",
      v: `${ticketsSold.toLocaleString()}`,
      suffix: totalCapacity ? ` / ${totalCapacity.toLocaleString()}` : "",
      bar: percentageSold,
    },
    {
      k: "Checked in",
      v: checkedIn.toLocaleString(),
      suffix: ticketsSold ? ` / ${ticketsSold.toLocaleString()}` : "",
      sub: ticketsSold ? `${Math.round((checkedIn / ticketsSold) * 100)}% arrived` : "At the door",
    },
  ];

  const editable = lifecycle === "live" || lifecycle === "draft";
  const canDelete = ticketsSold === 0 && guestList.length === 0 && !(analytics?.totalOrders);
  const whenLabel = fmtWhen(startDateRaw) || "";
  const icon = "h-4 w-4 shrink-0";
  const menuItems: Array<{ key: string; label?: string; icon?: React.ReactNode; onClick?: () => void; danger?: boolean; divider?: boolean }> = [
    { key: "public", label: "Open public page", icon: <ExternalLink className={icon} />, onClick: () => window.open(`/events/${eventId}`, "_blank", "noopener") },
    { key: "gate", label: copied === "gate" ? "Door link copied" : "Copy door staff link", icon: <Copy className={icon} />, onClick: () => copy("gate") },
    { key: "dup", label: "Duplicate event", icon: <CopyPlus className={icon} />, onClick: () => duplicate() },
    ...(lifecycle === "live"
      ? [{ key: "hide", label: "Hide from public", icon: <EyeOff className={icon} />, onClick: () => setModal("unpublish") }]
      : lifecycle === "draft"
        ? [{ key: "pub", label: "Publish", icon: <Eye className={icon} />, onClick: () => setModal("publish") }]
        : []),
    ...(editable || canDelete ? [{ key: "d1", divider: true }] : []),
    ...(editable ? [{ key: "cancel", label: "Cancel event", icon: <Ban className={icon} />, onClick: () => setModal("cancel"), danger: true }] : []),
    ...(canDelete ? [{ key: "del", label: "Delete event", icon: <Trash2 className={icon} />, onClick: () => setModal("delete"), danger: true }] : []),
  ];

  const phaseTier = phaseTierId ? tiers.find((t) => t.id === phaseTierId) : undefined;

  const guestTabs = [
    { id: "all", label: "Everyone", count: guestList.length },
    { id: "checked-in", label: "Checked in", count: checkedInCount },
    { id: "pending", label: "Not yet", count: guestList.length - checkedInCount },
  ] as const;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
      className="mx-auto max-w-6xl space-y-10 pb-16"
    >
      <Link
        to="/organizer/events"
        className="inline-flex items-center gap-2 text-[13px] font-semibold text-neutral-400 transition-colors hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" />
        All events
      </Link>

      {/* Hero */}
      <section className="grid gap-8 lg:grid-cols-[320px_minmax(0,1fr)]">
        <div className="relative aspect-[4/5] w-full max-w-sm overflow-hidden bg-white/[0.04] lg:max-w-none">
          {flyerSrc ? (
            <img src={flyerSrc} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-neutral-600">
              <ImageOff className="h-6 w-6" />
              <span className="text-[12px]">No flyer</span>
            </div>
          )}
        </div>

        <div className="flex min-w-0 flex-col">
          <div className="flex items-center gap-3">
            <span className={`px-2 py-1 text-[10px] font-bold uppercase tracking-[0.15em] ${st.cls}`}>
              {st.label}
            </span>
            {eventData.eventType && (
              <span className={label}>{String(eventData.eventType)}</span>
            )}
          </div>
          <h1 className="mt-4 font-serif text-4xl leading-[1.02] text-white sm:text-5xl">
            {eventData.title}
          </h1>

          <dl className="mt-8 grid gap-px border border-white/10 bg-white/10 sm:grid-cols-3">
            {meta.map((m) => (
              <div key={m.k} className="bg-[#0b0b0c] p-4">
                <dt className={label}>{m.k}</dt>
                <dd className="mt-2 text-[14px] font-semibold text-white">{m.v}</dd>
                {m.sub && <dd className="mt-1 text-[12px] text-neutral-500">{m.sub}</dd>}
              </div>
            ))}
          </dl>

          {eventData.description && (
            <p className="mt-6 line-clamp-4 max-w-2xl whitespace-pre-line text-[14px] leading-relaxed text-neutral-400">
              {eventData.description}
            </p>
          )}

          {lifecycle === "taken-down" && (
            <div className="mt-6 flex items-start gap-3 border border-[#E8202A]/40 bg-[#E8202A]/[0.07] px-4 py-3">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#ff4d55]" />
              <div className="text-[13px] leading-relaxed text-neutral-200">
                <p className="font-semibold text-white">Randevu took this event down, so it's hidden and not selling tickets.</p>
                {eventData.takedownReason && <p className="mt-1 text-neutral-300">Reason: {eventData.takedownReason}</p>}
                <p className="mt-1 text-neutral-400">
                  Existing tickets still work. If you think this is a mistake,{" "}
                  <Link to="/help/contact" state={{ category: "OTHER", eventId }} className="font-semibold text-white underline underline-offset-4">
                    contact support
                  </Link>
                  .
                </p>
              </div>
            </div>
          )}

          {lifecycle === "draft" && (
            <div className="mt-6 flex flex-wrap items-center gap-3 border border-amber-300/30 bg-amber-300/[0.06] px-4 py-3">
              <EyeOff className="h-4 w-4 shrink-0 text-amber-300" />
              <p className="flex-1 text-[13px] text-neutral-200">
                Hidden. Only you can see this event, and nobody can buy tickets.
              </p>
              <button
                type="button"
                onClick={() => setModal("publish")}
                className="bg-white px-4 py-2 text-[12px] font-bold text-black hover:bg-[#E8202A] hover:text-white"
              >
                Publish
              </button>
            </div>
          )}

          <div className="mt-auto flex flex-wrap gap-2 pt-8">
            {editable && (
              <button
                type="button"
                onClick={() => setModal("edit")}
                className="inline-flex items-center gap-2 bg-[#E8202A] px-5 py-3 text-[13px] font-bold text-white transition-colors hover:bg-[#ff2f39]"
              >
                <Pencil className="h-4 w-4" />
                Edit event
              </button>
            )}
            <button
              type="button"
              onClick={() => copy("share")}
              className="inline-flex items-center gap-2 bg-white px-5 py-3 text-[13px] font-bold text-black transition-colors hover:bg-[#E8202A] hover:text-white"
            >
              {copied === "share" ? <CheckCircle2 className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied === "share" ? "Link copied" : "Copy share link"}
            </button>
            <button
              type="button"
              onClick={() => setModal("qr")}
              className="inline-flex items-center gap-2 border border-white/15 px-4 py-3 text-[13px] font-bold text-white transition-colors hover:border-white/40"
            >
              <QrCode className="h-4 w-4" />
              QR & poster
            </button>
            <button
              type="button"
              onClick={() => navigate(`/organizer/scanner?eventId=${encodeURIComponent(eventId || "")}`)}
              className="inline-flex items-center gap-2 border border-white/15 px-4 py-3 text-[13px] font-bold text-white transition-colors hover:border-white/40"
            >
              <ScanLine className="h-4 w-4" />
              Scan tickets
            </button>
            {(lifecycle === "live" || lifecycle === "past") && (
              <button
                type="button"
                onClick={() => setMessaging(true)}
                className="inline-flex items-center gap-2 border border-white/15 px-4 py-3 text-[13px] font-bold text-white transition-colors hover:border-white/40"
              >
                <Megaphone className="h-4 w-4" />
                Message guests
              </button>
            )}
            {lifecycle === "live" && !eventData?.pastBuyersNotifiedAt && !sentToPastBuyers && (
              <button
                type="button"
                onClick={() => setToPastBuyers(true)}
                className="inline-flex items-center gap-2 border border-white/15 px-4 py-3 text-[13px] font-bold text-white transition-colors hover:border-white/40"
              >
                <Mail className="h-4 w-4" />
                Send to past buyers
              </button>
            )}
            <div className="relative">
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={moreOpen}
                aria-label="More actions"
                onClick={() => setMoreOpen((v) => !v)}
                className="inline-flex h-full items-center gap-2 border border-white/15 px-3.5 py-3 text-[13px] font-bold text-white transition-colors hover:border-white/40"
              >
                <MoreHorizontal className="h-4 w-4" />
                <span className="sm:hidden">More</span>
              </button>
              {moreOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setMoreOpen(false)} aria-hidden="true" />
                  <div
                    role="menu"
                    onClick={() => setMoreOpen(false)}
                    className="absolute left-0 z-40 mt-2 w-64 border border-white/10 bg-[#111113] py-1 shadow-2xl sm:left-auto sm:right-0"
                  >
                    {menuItems.map((m) =>
                      m.divider ? (
                        <div key={m.key} className="my-1 h-px bg-white/10" />
                      ) : (
                        <button
                          key={m.key}
                          type="button"
                          role="menuitem"
                          onClick={m.onClick}
                          className={`flex w-full items-center gap-3 px-4 py-2.5 text-left text-[13px] font-semibold transition-colors hover:bg-white/[0.05] ${
                            m.danger ? "text-[#ff4d55]" : "text-neutral-200"
                          }`}
                        >
                          {m.icon}
                          {m.label}
                        </button>
                      ),
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
          {notice && (
            <p role="status" className="mt-4 border border-emerald-500/30 bg-emerald-950/30 px-4 py-3 text-[13px] text-emerald-200">
              {notice}
            </p>
          )}
        </div>
      </section>

      {/* Numbers */}
      <section className="grid grid-cols-2 gap-px border border-white/10 bg-white/10 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.k} className="bg-[#0b0b0c] p-5">
            <p className={label}>{s.k}</p>
            <p className="mt-3 font-serif text-3xl leading-none tabular-nums text-white sm:text-4xl">
              {s.v}
              {s.suffix && <span className="font-sans text-[14px] font-semibold text-neutral-500">{s.suffix}</span>}
            </p>
            {"bar" in s && s.bar !== undefined ? (
              <div className="mt-4 h-[3px] w-full bg-white/10">
                <div className="h-full bg-[#E8202A]" style={{ width: `${s.bar}%` }} />
              </div>
            ) : (
              <p className="mt-3 text-[12px] text-neutral-500">{s.sub}</p>
            )}
          </div>
        ))}
      </section>

      {/* Ticket types */}
      <section>
        <div className="mb-4 flex items-end justify-between gap-4">
          <div>
            <p className={label}>Tickets</p>
            <h2 className="mt-1 font-serif text-3xl leading-none text-white">Ticket types</h2>
          </div>
          {editable && (
            <button
              type="button"
              onClick={openTierModal}
              className="inline-flex items-center gap-2 border border-white/15 px-4 py-2.5 text-[13px] font-bold text-white transition-colors hover:border-white/40"
            >
              <Plus className="h-4 w-4" />
              Add ticket type
            </button>
          )}
        </div>

        {tiers.length === 0 ? (
          <p className="border border-dashed border-white/10 px-5 py-10 text-center text-[13px] text-neutral-500">
            No ticket types yet.
          </p>
        ) : (
          <ul className="divide-y divide-white/[0.06] border border-white/10">
            {tiers.map((tier) => {
              const pct = tier.quantity > 0 ? Math.min(100, (tier.sold / tier.quantity) * 100) : 0;
              const sale = getTierSaleStatus(
                { quantity: tier.available, salesStart: tier.salesStart, salesEnd: tier.salesEnd },
                eventData
              );
              const saleLabel =
                sale.state === "on-sale"
                  ? { t: "On sale", c: "text-emerald-400" }
                  : sale.state === "sold-out"
                    ? { t: "Sold out", c: "text-[#ff4d55]" }
                    : sale.state === "upcoming"
                      ? { t: `Opens ${fmtShort(sale.opensAt?.toISOString())}`, c: "text-amber-300" }
                      : { t: "Sales ended", c: "text-neutral-500" };
              return (
                <li
                  key={tier.id}
                  className="grid gap-3 px-5 py-4 sm:grid-cols-[minmax(0,1.4fr)_100px_minmax(0,1fr)_110px] sm:items-center sm:gap-6"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-semibold text-white">{tier.title}</p>
                    <p className={`mt-0.5 text-[12px] font-semibold ${saleLabel.c}`}>{saleLabel.t}</p>
                    {editable && tier.regularPrice > 0 && (
                      <button
                        type="button"
                        onClick={() => setPhaseTierId(tier.id)}
                        className="mt-1.5 inline-flex cursor-pointer items-center gap-1 text-[12px] font-semibold text-neutral-400 transition hover:text-white"
                      >
                        <Tag className="h-3 w-3" />
                        {tier.phases.length
                          ? `${tier.phases.length} early bird ${tier.phases.length === 1 ? "price" : "prices"} · Edit`
                          : "Add early bird prices"}
                      </button>
                    )}
                  </div>
                  <div>
                    <p className="text-[15px] font-semibold tabular-nums text-white">
                      {tier.price > 0 ? money(tier.price) : "Free"}
                    </p>
                    {tier.priceLabel && (
                      <p className="mt-0.5 text-[11px] font-bold uppercase tracking-[0.12em] text-amber-300">
                        {tier.priceLabel}
                        {tier.regularPrice !== tier.price && (
                          <span className="ml-1 font-semibold normal-case tracking-normal text-neutral-500 line-through">{money(tier.regularPrice)}</span>
                        )}
                      </p>
                    )}
                  </div>
                  <div>
                    <div className="flex justify-between text-[12px] tabular-nums text-neutral-400">
                      <span>
                        <span className="font-semibold text-white">{tier.sold.toLocaleString()}</span> sold
                      </span>
                      <span>{tier.quantity.toLocaleString()}</span>
                    </div>
                    <div className="mt-2 h-[3px] w-full bg-white/10">
                      <div className="h-full bg-[#E8202A]" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                  <p className="text-[13px] font-semibold tabular-nums text-neutral-300 sm:text-right">
                    {money(
                      analytics?.tierBreakdown?.find((b) => b.tierId === tier.id)?.revenue ?? tier.sold * tier.regularPrice
                    )}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {eventId && (
        <DoorStaffPanel
          eventId={eventId}
          eventTitle={eventData?.title}
          initialReveals={wizardHandoff.doorStaffPins}
          initialError={wizardHandoff.doorStaffError}
          disabled={lifecycle === "cancelled"}
        />
      )}

      {eventId && (
        <DoorSalesSection
          eventId={eventId}
          canSell={lifecycle === "live"}
          tiers={tiers.map((t) => ({ id: t.id, title: t.title, price: t.price, available: t.available }))}
          onSold={refreshQuietly}
        />
      )}

      {/* Guests */}
      <section>
        <div className="mb-4 flex items-end justify-between gap-4">
          <div>
            <p className={label}>Guest list</p>
            <h2 className="mt-1 font-serif text-3xl leading-none text-white">Who's coming</h2>
          </div>
          <div className="flex gap-2">
          <button
            type="button"
            onClick={() => copy("emails")}
            disabled={guestList.length === 0}
            title="Copy every guest's email, ready to paste into your mail app"
            className="inline-flex items-center gap-2 border border-white/15 px-4 py-2.5 text-[13px] font-bold text-white transition-colors hover:border-white/40 disabled:opacity-40"
          >
            {copied === "emails" ? <CheckCircle2 className="h-4 w-4 text-emerald-400" /> : <Mail className="h-4 w-4" />}
            {copied === "emails" ? "Emails copied" : "Copy emails"}
          </button>
          <button
            type="button"
            onClick={handleExportGuestsCsv}
            disabled={filteredGuests.length === 0}
            className="inline-flex items-center gap-2 border border-white/15 px-4 py-2.5 text-[13px] font-bold text-white transition-colors hover:border-white/40 disabled:opacity-40"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </button>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-b border-white/10 sm:flex-row sm:items-end sm:justify-between">
          <div role="tablist" className="flex gap-6">
            {guestTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={guestTab === tab.id}
                onClick={() => setGuestTab(tab.id)}
                className={`relative pb-3 text-[13px] font-bold transition-colors after:absolute after:inset-x-0 after:-bottom-px after:h-[2px] ${
                  guestTab === tab.id
                    ? "text-white after:bg-[#E8202A]"
                    : "text-neutral-500 after:bg-transparent hover:text-neutral-200"
                }`}
              >
                {tab.label} <span className="ml-1 tabular-nums text-neutral-500">{tab.count}</span>
              </button>
            ))}
          </div>
          <label className="relative mb-3 block w-full sm:w-64">
            <span className="sr-only">Search guests</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
            <input
              type="search"
              value={guestSearch}
              onChange={(e) => setGuestSearch(e.target.value)}
              placeholder="Name, email or ticket code"
              className="w-full border border-white/10 bg-white/[0.03] py-2.5 pl-9 pr-3 text-[13px] text-white outline-none placeholder:text-neutral-600 focus:border-white/40"
            />
          </label>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left">
            <thead>
              <tr className="border-b border-white/10">
                {["Guest", "Ticket", "Code", "Bought", "Status"].map((h, i) => (
                  <th key={h} className={`py-3 pr-4 ${label} ${i === 4 ? "text-right" : ""}`}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {filteredGuests.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-[13px] text-neutral-500">
                    {guestList.length === 0 ? "No tickets sold yet." : "No guests match."}
                  </td>
                </tr>
              ) : (
                filteredGuests.map((guest) => (
                  <tr key={guest.id} className="transition-colors hover:bg-white/[0.02]">
                    <td className="py-3.5 pr-4">
                      <p className="text-[14px] font-semibold text-white">{guest.name}</p>
                      <p className="text-[12px] text-neutral-500">{guest.email}</p>
                    </td>
                    <td className="py-3.5 pr-4 text-[13px] text-neutral-300">{guest.ticketTier}</td>
                    <td className="py-3.5 pr-4 font-mono text-[12px] text-neutral-400">
                      {guest.ticketCode || "—"}
                    </td>
                    <td className="py-3.5 pr-4 text-[13px] text-neutral-400">
                      {guest.purchaseDate ? new Date(guest.purchaseDate).toLocaleDateString() : "—"}
                    </td>
                    <td className="py-3.5 text-right">
                      <span
                        className={`inline-flex px-2 py-1 text-[10px] font-bold uppercase tracking-[0.12em] ${
                          guest.checkedIn
                            ? "bg-emerald-400 text-black"
                            : "border border-white/15 text-neutral-400"
                        }`}
                      >
                        {guest.checkedIn ? "Checked in" : "Not yet"}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <AnimatePresence>
        {modal === "edit" && (
          <EditEventModal
            event={eventData}
            hasSales={ticketsSold > 0}
            onClose={() => setModal(null)}
            onSaved={async () => {
              setModal(null);
              setNotice("Changes saved.");
              await fetchEventCommandCenter();
            }}
          />
        )}
        {modal === "qr" && eventId && (
          <PosterQrModal eventId={eventId} title={eventData.title || "Event"} when={whenLabel} onClose={() => setModal(null)} />
        )}
        {modal === "unpublish" && (
          <ConfirmModal
            title="Hide this event?"
            body={
              <>
                <p>It disappears from Discover and its link stops selling tickets. Tickets already sold stay valid.</p>
                <p>You can publish it again any time.</p>
              </>
            }
            confirmLabel="Hide event"
            onClose={() => setModal(null)}
            onConfirm={() => setStatus("DRAFT", "Event hidden. Only you can see it now.")}
          />
        )}
        {modal === "publish" && (
          <ConfirmModal
            title="Publish this event?"
            body={<p>It shows up on Discover and anyone with the link can buy tickets while sales are open.</p>}
            confirmLabel="Publish"
            onClose={() => setModal(null)}
            onConfirm={() => setStatus("PUBLISHED", "Event published. It's live on Discover.")}
          />
        )}
        {modal === "cancel" && (
          <ConfirmModal
            title="Cancel this event?"
            danger
            typeToConfirm="CANCEL"
            body={
              <>
                <p>
                  Ticket sales stop straight away
                  {ticketsSold > 0
                    ? ` and all ${ticketsSold.toLocaleString()} ${ticketsSold === 1 ? "ticket" : "tickets"} are refunded in full to the card that paid.`
                    : "."}
                </p>
                {ticketsSold > 0 && <p>Every ticket holder gets an email saying the event is cancelled.</p>}
                <p className="text-neutral-400">This can't be undone. To run it again later, duplicate the event.</p>
              </>
            }
            confirmLabel="Cancel event"
            onClose={() => setModal(null)}
            onConfirm={() =>
              setStatus(
                "CANCELLED",
                ticketsSold > 0 ? "Event cancelled. Refunds are on their way to every buyer." : "Event cancelled.",
              )
            }
          />
        )}
        {modal === "delete" && (
          <ConfirmModal
            title="Delete this event?"
            danger
            body={<p>Nobody has bought a ticket, so it can be removed completely. This can't be undone.</p>}
            confirmLabel="Delete"
            onClose={() => setModal(null)}
            onConfirm={deleteEvent}
          />
        )}
        {modal === "duplicate" && (
          <ConfirmModal
            title="Replace your draft?"
            body={<p>You have an unfinished event in the create form. Duplicating this one replaces that draft.</p>}
            confirmLabel="Replace and duplicate"
            onClose={() => setModal(null)}
            onConfirm={async () => duplicate(true)}
          />
        )}
      </AnimatePresence>

      {/* Add ticket type */}
      <AnimatePresence>
        {showTierModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
            onMouseDown={(e) => e.target === e.currentTarget && !savingTier && setShowTierModal(false)}
          >
            <motion.form
              initial={{ y: 24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 24, opacity: 0 }}
              transition={{ duration: 0.2 }}
              onSubmit={handleCreateTier}
              role="dialog"
              aria-modal="true"
              aria-labelledby="tier-title"
              className="w-full max-w-md border border-white/10 bg-[#111113] p-6 sm:p-7"
            >
              <div className="flex items-start justify-between">
                <h3 id="tier-title" className="font-serif text-3xl leading-none text-white">
                  New ticket type
                </h3>
                <button
                  type="button"
                  aria-label="Close"
                  onClick={() => setShowTierModal(false)}
                  className="-mr-2 -mt-2 p-2 text-neutral-500 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="mt-6 space-y-4">
                <label className="block">
                  <span className={label}>Name</span>
                  <input
                    autoFocus
                    value={tierForm.title}
                    onChange={(e) => setTierForm((f) => ({ ...f, title: e.target.value }))}
                    placeholder="e.g. VIP table, Late entry"
                    className={`mt-2 ${inputCls}`}
                  />
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className={label}>Price (USD)</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      inputMode="decimal"
                      value={tierForm.price}
                      onChange={(e) => setTierForm((f) => ({ ...f, price: e.target.value }))}
                      placeholder="0 for free"
                      className={`mt-2 tabular-nums ${inputCls}`}
                    />
                  </label>
                  <label className="block">
                    <span className={label}>Quantity</span>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      inputMode="numeric"
                      value={tierForm.quantity}
                      onChange={(e) => setTierForm((f) => ({ ...f, quantity: e.target.value }))}
                      placeholder="100"
                      className={`mt-2 tabular-nums ${inputCls}`}
                    />
                  </label>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className={label}>Sales open</span>
                    <input
                      type="datetime-local"
                      value={tierForm.salesStart}
                      onChange={(e) => setTierForm((f) => ({ ...f, salesStart: e.target.value }))}
                      className={`mt-2 [color-scheme:dark] ${inputCls}`}
                    />
                  </label>
                  <label className="block">
                    <span className={label}>Sales close</span>
                    <input
                      type="datetime-local"
                      value={tierForm.salesEnd}
                      onChange={(e) => setTierForm((f) => ({ ...f, salesEnd: e.target.value }))}
                      className={`mt-2 [color-scheme:dark] ${inputCls}`}
                    />
                  </label>
                </div>
                <p className="text-[12px] leading-relaxed text-neutral-500">
                  Sales have to sit inside the event's ticket-sale window and close before the event ends.
                </p>
              </div>

              {tierError && (
                <p className="mt-4 flex items-start gap-2 text-[13px] text-[#ff4d55]">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  {tierError}
                </p>
              )}

              <div className="mt-7 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowTierModal(false)}
                  className="px-4 py-3 text-[13px] font-bold text-neutral-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingTier}
                  className="bg-[#E8202A] px-5 py-3 text-[13px] font-bold text-white transition-colors hover:bg-[#ff2f39] disabled:opacity-60"
                >
                  {savingTier ? "Adding…" : "Add ticket type"}
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
      {eventId && (
        <>
        <MessageGuestsModal open={messaging} onClose={() => setMessaging(false)} eventId={eventId} eventTitle={eventData?.title} />
        <PastBuyersModal
          open={toPastBuyers}
          onClose={() => setToPastBuyers(false)}
          onSent={() => setSentToPastBuyers(true)}
          eventId={eventId}
          eventTitle={eventData?.title}
        />
        </>
      )}
      {eventId && phaseTier && (
        <PricePhasesModal
          open={Boolean(phaseTierId)}
          onClose={() => setPhaseTierId(null)}
          onSaved={refreshQuietly}
          eventId={eventId}
          tier={{
            id: phaseTier.id,
            title: phaseTier.title,
            regularPrice: phaseTier.regularPrice,
            quantity: phaseTier.quantity,
            sold: phaseTier.sold,
            salesStart: phaseTier.salesStart,
            salesEnd: phaseTier.salesEnd,
            phases: phaseTier.phases,
          }}
        />
      )}
    </motion.div>
  );
};

export default EventDetailsPage;

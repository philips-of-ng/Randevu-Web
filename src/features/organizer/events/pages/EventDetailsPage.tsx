import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useParams, useNavigate, useSearchParams, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Calendar,
  Clock,
  MapPin,
  Edit3,
  QrCode,
  Users,
  DollarSign,
  Ticket,
  CheckCircle2,
  AlertCircle,
  Copy,
  Download,
  Search,
  Plus,
  TrendingUp,
  CreditCard,
} from "lucide-react";
import { apiClient } from "@/lib/api-client";
import { buildGateLink } from "@/lib/gate-session";
import DoorStaffPanel from "@/features/organizer/door-staff/DoorStaffPanel";
import type { RevealedPin } from "@/features/organizer/door-staff/doorStaffApi";

interface TicketTier {
  id: string;
  title: string;
  price: number;
  quantity: number;
  sold?: number;
  capacity?: number;
  benefits?: string[];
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

export const EventDetailsPage: React.FC = () => {
  const { eventId } = useParams<{ eventId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedGateLink, setCopiedGateLink] = useState(false);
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
  const [guestTab, setGuestTab] = useState<"all" | "checked-in" | "pending">(
    "all"
  );

  // API State
  const [eventData, setEventData] = useState<any>(null);
  const [analytics, setAnalytics] = useState<any>(null);
  const [guests, setGuests] = useState<Guest[]>([]);
  const [tiers, setTiers] = useState<TicketTier[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Checkout State
  const [checkingOutTierId, setCheckingOutTierId] = useState<string | null>(null);
  const [checkoutBanner, setCheckoutBanner] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  // New Tier Modal State
  const [showTierModal, setShowTierModal] = useState(false);
  const [newTierTitle, setNewTierTitle] = useState("");
  const [newTierPrice, setNewTierPrice] = useState("");
  const [newTierQty, setNewTierQty] = useState("");

  const fetchEventCommandCenter = useCallback(async () => {
    if (!eventId) return;
    try {
      setIsLoading(true);
      setError(null);

      const eventRes = await apiClient.get(`/events/${eventId}`);
      const rawEvent =
        eventRes.data?.event || eventRes.data?.data || eventRes.data;

      if (!rawEvent || typeof rawEvent !== "object") {
        throw new Error("Invalid event payload");
      }

      const rawTiers =
        rawEvent?.ticketTiers ||
        rawEvent?.tiers ||
        rawEvent?.ticketing?.ticketTiers ||
        rawEvent?.ticketing?.tiers ||
        eventRes.data?.tiers ||
        [];

      const normalizedTiers: TicketTier[] = Array.isArray(rawTiers)
        ? rawTiers.map((t: any, idx: number) => {
            const capacity =
              Number(
                t.totalCapacity ??
                  t.quantity ??
                  t.capacity ??
                  t.availableCapacity
              ) || 0;
            const available =
              typeof t.availableCapacity === "number"
                ? t.availableCapacity
                : capacity;
            const sold =
              typeof t.ticketsSold === "number"
                ? t.ticketsSold
                : typeof t.sold === "number"
                ? t.sold
                : Math.max(0, capacity - available);
            return {
              id: String(t.id || t._id || `tier-${idx}`),
              title: String(t.title || t.name || "General Admission"),
              price:
                typeof t.price === "number"
                  ? t.price
                  : parseFloat(t.price) || 0,
              quantity: capacity,
              sold,
              capacity,
              benefits: Array.isArray(t.benefits) ? t.benefits : undefined,
            };
          })
        : [];

      let fetchedAnalytics: any = null;
      try {
        const analyticsRes = await apiClient.get(
          `/analytics/event/${eventId}`
        );
        fetchedAnalytics =
          analyticsRes.data?.analytics ||
          analyticsRes.data?.data ||
          analyticsRes.data ||
          null;
      } catch {
        fetchedAnalytics = null;
      }

      let fetchedGuests: Guest[] = [];
      try {
        const guestsRes = await apiClient.get(`/events/${eventId}/guests`);
        const rawGuests =
          guestsRes.data?.guests || guestsRes.data?.data || guestsRes.data || [];
        fetchedGuests = Array.isArray(rawGuests) ? rawGuests : [];
      } catch {
        fetchedGuests = [];
      }

      setEventData(rawEvent);
      setTiers(normalizedTiers);
      setAnalytics(fetchedAnalytics);
      setGuests(fetchedGuests);
    } catch (err: any) {
      console.error("Failed to load event details from API:", err);
      setError(
        err?.response?.data?.message ||
          "Could not load event data. Please verify your connection."
      );
    } finally {
      setIsLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    fetchEventCommandCenter();
  }, [fetchEventCommandCenter]);

  // Handle Stripe Checkout return query params
  useEffect(() => {
    const checkoutStatus = searchParams.get("checkout");
    const sessionId = searchParams.get("session_id");

    if (checkoutStatus === "success") {
      setCheckoutBanner({
        type: "success",
        message: sessionId
          ? `Payment completed (Session ${sessionId.slice(0, 12)}...). Refreshing ticket roster.`
          : "Payment completed. Your ticket order is being recorded.",
      });
      setSearchParams({}, { replace: true });
      fetchEventCommandCenter();
    } else if (checkoutStatus === "canceled") {
      setCheckoutBanner({
        type: "error",
        message: "Checkout was canceled before payment completed.",
      });
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams, fetchEventCommandCenter]);

  const handleStartCheckout = async (tier: TicketTier) => {
    if (!eventId) return;
    try {
      setCheckingOutTierId(tier.id);
      setCheckoutBanner(null);

      let res;
      try {
        res = await apiClient.post(`/events/${eventId}/checkout`, {
          ticketTierId: tier.id,
          quantity: 1,
        });
      } catch (primaryErr: any) {
        if (primaryErr?.response?.status === 404) {
          res = await apiClient.post("/checkout/session", {
            eventId,
            ticketTierId: tier.id,
            quantity: 1,
          });
        } else {
          throw primaryErr;
        }
      }

      const checkoutUrl =
        res.data?.url || res.data?.checkoutUrl || res.data?.data?.url;

      if (!checkoutUrl) {
        throw new Error("No Stripe Checkout URL returned by server.");
      }

      window.location.href = checkoutUrl;
    } catch (err: any) {
      setCheckingOutTierId(null);
      setCheckoutBanner({
        type: "error",
        message:
          err?.response?.data?.message ||
          err?.message ||
          "Could not start ticket checkout.",
      });
    }
  };

  const handleCreateTier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTierTitle.trim() || !newTierPrice) return;

    try {
      const qty = parseInt(newTierQty, 10) || 50;
      const payload = {
        title: newTierTitle.trim(),
        name: newTierTitle.trim(),
        price: parseFloat(newTierPrice),
        quantity: qty,
        totalCapacity: qty,
      };

      const res = await apiClient.post(`/events/${eventId}/tiers`, payload);
      const createdRaw =
        res.data?.tier || res.data?.data || res.data || payload;
      const createdTier: TicketTier = {
        id: String(createdRaw.id || createdRaw._id || `tier-${Date.now()}`),
        title: String(createdRaw.title || createdRaw.name || payload.title),
        price:
          typeof createdRaw.price === "number"
            ? createdRaw.price
            : parseFloat(createdRaw.price) || payload.price,
        quantity:
          Number(createdRaw.totalCapacity ?? createdRaw.quantity) || qty,
        sold: Number(createdRaw.ticketsSold ?? createdRaw.sold) || 0,
      };

      setTiers((prev) => [...prev, createdTier]);
      setNewTierTitle("");
      setNewTierPrice("");
      setNewTierQty("");
      setShowTierModal(false);
    } catch (err) {
      console.error("Failed to create ticket tier:", err);
      alert("Failed to add ticket tier. Please try again.");
    }
  };

  const handleCopyPublicLink = () => {
    const shareUrl = `${window.location.origin}/events/${eventId}`;
    navigator.clipboard.writeText(shareUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  // Door staff sign in at /gate?event=<id> with their 6-digit access PIN.
  const handleCopyGateLink = () => {
    if (!eventId) return;
    navigator.clipboard.writeText(buildGateLink(eventId));
    setCopiedGateLink(true);
    setTimeout(() => setCopiedGateLink(false), 2000);
  };

  const guestList = Array.isArray(guests) ? guests : [];
  const filteredGuests = guestList.filter((g) => {
    const matchesSearch =
      (g.name && g.name.toLowerCase().includes(guestSearch.toLowerCase())) ||
      (g.email && g.email.toLowerCase().includes(guestSearch.toLowerCase())) ||
      (g.ticketCode &&
        g.ticketCode.toLowerCase().includes(guestSearch.toLowerCase()));

    if (guestTab === "checked-in") return matchesSearch && g.checkedIn;
    if (guestTab === "pending") return matchesSearch && !g.checkedIn;
    return matchesSearch;
  });

  const handleExportGuestsCsv = () => {
    const rows = [
      ["Name", "Email", "Ticket Tier", "Pass Code", "Purchased", "Status"],
      ...filteredGuests.map((g) => [
        `"${String(g.name || "").replace(/"/g, '""')}"`,
        `"${String(g.email || "").replace(/"/g, '""')}"`,
        `"${String(g.ticketTier || "").replace(/"/g, '""')}"`,
        `"${String(g.ticketCode || "").replace(/"/g, '""')}"`,
        g.purchaseDate ? new Date(g.purchaseDate).toLocaleDateString() : "",
        g.checkedIn ? "CHECKED IN" : "PENDING",
      ]),
    ];

    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `event-${eventId}-guests.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const { ticketsSold, totalCapacity, grossRevenue, netPayout, percentageSold } =
    useMemo(() => {
      const tierCapacitySum = tiers.reduce(
        (sum, t) => sum + (Number(t.quantity) || 0),
        0
      );
      const tierSoldSum = tiers.reduce(
        (sum, t) => sum + (Number(t.sold) || 0),
        0
      );
      const tierRevenueSum = tiers.reduce(
        (sum, t) => sum + (Number(t.sold) || 0) * (Number(t.price) || 0),
        0
      );

      const eventCap =
        Number(
          eventData?.totalCapacity ??
            eventData?.capacity ??
            eventData?.ticketing?.totalCapacity
        ) || 0;

      const resolvedCapacity =
        typeof analytics?.totalCapacity === "number" &&
        analytics.totalCapacity > 0
          ? analytics.totalCapacity
          : tierCapacitySum > 0
          ? tierCapacitySum
          : eventCap;

      const resolvedSold =
        typeof analytics?.ticketsSold === "number"
          ? analytics.ticketsSold
          : tierSoldSum;

      const resolvedGross =
        typeof analytics?.grossRevenue === "number"
          ? analytics.grossRevenue
          : tierRevenueSum;

      const resolvedNet =
        typeof analytics?.netPayout === "number"
          ? analytics.netPayout
          : Number((resolvedGross * 0.88).toFixed(2));

      const pct =
        resolvedCapacity > 0
          ? Math.min(100, Math.round((resolvedSold / resolvedCapacity) * 100))
          : 0;

      return {
        ticketsSold: resolvedSold,
        totalCapacity: resolvedCapacity,
        grossRevenue: resolvedGross,
        netPayout: resolvedNet,
        percentageSold: pct,
      };
    }, [tiers, analytics, eventData]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] text-neutral-400 text-xs font-semibold">
        Fetching live event data from database...
      </div>
    );
  }

  if (error || !eventData) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-3 text-center">
        <p className="text-rose-500 text-sm font-semibold">
          {error || "Event not found."}
        </p>
        <button
          type="button"
          onClick={() => navigate("/organizer/events")}
          className="rounded-full bg-white px-4 py-2 text-xs font-semibold text-black cursor-pointer"
        >
          Return to Events
        </button>
      </div>
    );
  }

  const flyerSrc = eventData.flyerUrl || eventData.bannerUrl;
  const startDateRaw = eventData.startDate || eventData.schedule?.startDate;
  const endDateRaw = eventData.endDate || eventData.schedule?.endDate;
  const fmtWhen = (v?: string) =>
    v
      ? new Date(v).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
      : null;
  const salesOpenLabel = fmtWhen(eventData.ticketSalesStart);
  const salesCloseLabel = fmtWhen(eventData.ticketSalesEnd);
  const cityLabel =
    eventData.city ||
    eventData.location?.city ||
    (eventData.isVirtual || eventData.location?.isVirtual
      ? "Virtual Event"
      : "Location TBA");
  const addressLabel =
    eventData.venue ||
    eventData.address ||
    [eventData.location?.streetAddress, eventData.location?.stateCountry]
      .filter(Boolean)
      .join(", ");

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-8 pb-16 max-w-7xl mx-auto"
    >
      {/* Top Breadcrumb & Action Bar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={() => navigate("/organizer/events")}
          className="inline-flex w-fit items-center gap-2 rounded-xl border border-neutral-800 bg-neutral-900/60 px-3.5 py-2 text-xs font-semibold text-neutral-300 hover:border-neutral-700 hover:text-white transition-all cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to All Events</span>
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleCopyPublicLink}
            className="flex items-center gap-1.5 rounded-xl border border-neutral-800 bg-neutral-900/60 px-3.5 py-2 text-xs font-semibold text-neutral-300 hover:border-neutral-700 hover:text-white transition-colors cursor-pointer"
          >
            {copiedLink ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-neutral-400" />
            )}
            <span>{copiedLink ? "Link Copied!" : "Copy Share Link"}</span>
          </button>

          <button
            type="button"
            onClick={() => navigate(`/organizer/scanner?eventId=${encodeURIComponent(eventId || "")}`)}
            className="flex items-center gap-1.5 rounded-xl border border-neutral-800 bg-neutral-900/60 px-3.5 py-2 text-xs font-semibold text-neutral-300 hover:border-neutral-700 hover:text-white transition-colors cursor-pointer"
          >
            <QrCode className="h-3.5 w-3.5 text-amber-400" />
            <span>Open Scanner</span>
          </button>

          <button
            type="button"
            onClick={handleCopyGateLink}
            title="Door staff open this link and enter their 6-digit access PIN"
            className="flex items-center gap-1.5 rounded-xl border border-neutral-800 bg-neutral-900/60 px-3.5 py-2 text-xs font-semibold text-neutral-300 hover:border-neutral-700 hover:text-white transition-colors cursor-pointer"
          >
            {copiedGateLink ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-neutral-400" />
            )}
            <span>{copiedGateLink ? "Gate Link Copied!" : "Copy Door Staff Link"}</span>
          </button>

          <button
            type="button"
            onClick={() => navigate("/organizer/events/create")}
            className="flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-semibold text-black hover:bg-neutral-200 transition-colors cursor-pointer"
          >
            <Edit3 className="h-3.5 w-3.5" />
            <span>Edit Event</span>
          </button>
        </div>
      </div>

      {checkoutBanner && (
        <div
          className={`flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-xs font-medium ${
            checkoutBanner.type === "success"
              ? "border-emerald-500/30 bg-emerald-950/40 text-emerald-300"
              : "border-rose-500/30 bg-rose-950/40 text-rose-300"
          }`}
        >
          {checkoutBanner.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
          )}
          <span>{checkoutBanner.message}</span>
        </div>
      )}

      {/* Hero Showcase Card */}
      <div className="relative overflow-hidden rounded-3xl border border-neutral-800/80 bg-neutral-900/40 p-6 sm:p-8 backdrop-blur-xl">
        <div className="pointer-events-none absolute -top-24 -right-24 h-96 w-96 rounded-full bg-red-600/10 blur-[120px]" />

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-neutral-800/80 shadow-2xl lg:col-span-5 bg-neutral-950">
            {flyerSrc ? (
              <img
                src={flyerSrc}
                alt={eventData.title}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex items-center justify-center h-full text-neutral-600 text-xs">
                No Flyer Uploaded
              </div>
            )}
            <span className="absolute top-3 left-3 rounded-full border border-emerald-500/30 bg-emerald-500/20 px-3 py-1 text-[11px] font-semibold text-emerald-400 backdrop-blur-md">
              {eventData.status || "LIVE & ON SALE"}
            </span>
            <span className="absolute bottom-3 left-3 rounded-full border border-white/10 bg-black/70 px-3 py-1 text-xs font-semibold text-white backdrop-blur-md">
              {eventData.eventType || "Event"}
            </span>
          </div>

          <div className="space-y-5 lg:col-span-7">
            <div>
              <span className="font-sans text-xs font-semibold tabular-nums text-amber-500">
                EVENT ID: {eventId}
              </span>
              <h1 className="mt-1 font-serif text-2xl sm:text-3xl font-normal leading-[1.15] tracking-tight text-white">
                {eventData.title}
              </h1>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
              <div className="flex items-center gap-3 rounded-2xl border border-neutral-800/80 bg-neutral-950/60 p-3">
                <Calendar className="h-4 w-4 text-neutral-400 shrink-0" />
                <div>
                  <p className="font-semibold text-white">
                    {startDateRaw ? fmtWhen(startDateRaw) : "Date TBA"}
                  </p>
                  <p className="text-[11px] text-neutral-400">
                    Event{endDateRaw ? ` · ends ${fmtWhen(endDateRaw)}` : ""}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-2xl border border-neutral-800/80 bg-neutral-950/60 p-3">
                <Clock className="h-4 w-4 text-neutral-400 shrink-0" />
                <div>
                  <p className="font-semibold text-white">
                    {salesOpenLabel && salesCloseLabel
                      ? `${salesOpenLabel} → ${salesCloseLabel}`
                      : "Not scheduled"}
                  </p>
                  <p className="text-[11px] text-neutral-400">Ticket sales</p>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-2xl border border-neutral-800/80 bg-neutral-950/60 p-3 sm:col-span-2">
                <MapPin className="h-4 w-4 text-neutral-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-white">{cityLabel}</p>
                  {addressLabel && (
                    <p className="text-[11px] text-neutral-400">
                      {addressLabel}
                    </p>
                  )}
                </div>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-neutral-400 leading-relaxed">
              {eventData.description}
            </p>
          </div>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-neutral-800/80 bg-neutral-900/40 p-5 backdrop-blur-md">
          <div className="flex items-center gap-2 text-xs text-neutral-400">
            <DollarSign className="h-4 w-4 text-emerald-400" />
            <span>Gross Revenue</span>
          </div>
          <p className="mt-2 font-sans text-2xl font-semibold tabular-nums text-white">
            ${grossRevenue.toLocaleString()}
          </p>
          <span className="text-[10px] font-semibold text-emerald-400">
            12% platform fee accounted
          </span>
        </div>

        <div className="rounded-2xl border border-neutral-800/80 bg-neutral-900/40 p-5 backdrop-blur-md">
          <div className="flex items-center gap-2 text-xs text-neutral-400">
            <Ticket className="h-4 w-4 text-amber-400" />
            <span>Capacity Sold</span>
          </div>
          <div className="mt-2 flex items-baseline gap-1 font-sans text-2xl font-semibold tabular-nums text-white">
            {ticketsSold}
            <span className="font-sans text-xs font-medium tabular-nums text-neutral-500">
              /{totalCapacity} ({percentageSold}%)
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full rounded-full bg-neutral-800 overflow-hidden">
            <div
              style={{ width: `${percentageSold}%` }}
              className="h-full bg-gradient-to-r from-red-500 to-amber-500 rounded-full"
            />
          </div>
        </div>

        <div className="rounded-2xl border border-neutral-800/80 bg-neutral-900/40 p-5 backdrop-blur-md">
          <div className="flex items-center gap-2 text-xs text-neutral-400">
            <Users className="h-4 w-4 text-sky-400" />
            <span>Guests Checked-in</span>
          </div>
          <p className="mt-2 font-sans text-2xl font-semibold tabular-nums text-white">
            {analytics?.checkInCount || 0}
            <span className="font-sans text-xs font-medium tabular-nums text-neutral-500">
              /{ticketsSold}
            </span>
          </p>
          <span className="text-[10px] text-neutral-400">
            Via scanner verification
          </span>
        </div>

        <div className="rounded-2xl border border-neutral-800/80 bg-neutral-900/40 p-5 backdrop-blur-md">
          <div className="flex items-center gap-2 text-xs text-neutral-400">
            <TrendingUp className="h-4 w-4 text-purple-400" />
            <span>Net Payout (88%)</span>
          </div>
          <p className="mt-2 font-sans text-2xl font-semibold tabular-nums text-emerald-400">
            ${netPayout.toLocaleString()}
          </p>
          <span className="text-[10px] text-neutral-400">
            Take-home post 12% fee
          </span>
        </div>
      </div>

      {/* Ticket Tiers Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-lg font-normal tracking-tight text-white">
            Ticket Tiers &amp; Capacities
          </h2>
          <button
            type="button"
            onClick={() => setShowTierModal(true)}
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-black hover:bg-neutral-200 transition-colors cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" /> Add Tier
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {tiers.map((tier) => {
            const soldOut =
              tier.quantity > 0 && (tier.sold || 0) >= tier.quantity;
            const isBuying = checkingOutTierId === tier.id;

            return (
              <div
                key={tier.id}
                className="flex flex-col justify-between rounded-2xl border border-neutral-800/80 bg-neutral-900/30 p-5 backdrop-blur-md space-y-4"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="font-sans text-sm font-semibold text-white tracking-wide">
                      {tier.title}
                    </h3>
                    <span className="font-sans text-base font-semibold tabular-nums text-amber-400">
                      ${tier.price}
                    </span>
                  </div>
                  <div className="mt-4 space-y-1 text-xs text-neutral-400">
                    <div className="flex justify-between">
                      <span>Capacity:</span>
                      <span className="font-sans font-semibold tabular-nums text-white">
                        {tier.quantity} seats
                      </span>
                    </div>
                    {typeof tier.sold === "number" && (
                      <div className="flex justify-between">
                        <span>Sold:</span>
                        <span className="font-sans font-semibold tabular-nums text-emerald-400">
                          {tier.sold}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={soldOut || isBuying}
                  onClick={() => handleStartCheckout(tier)}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-neutral-700 bg-neutral-950 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white hover:text-black transition-colors cursor-pointer disabled:opacity-50"
                >
                  <CreditCard className="h-3.5 w-3.5" />
                  <span>
                    {soldOut
                      ? "Sold Out"
                      : isBuying
                      ? "Redirecting to Checkout..."
                      : tier.price > 0
                      ? `Buy Ticket ($${tier.price})`
                      : "Claim Free Ticket"}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {eventId && (
        <DoorStaffPanel
          eventId={eventId}
          eventTitle={eventData?.title}
          initialReveals={wizardHandoff.doorStaffPins}
          initialError={wizardHandoff.doorStaffError}
          disabled={String(eventData?.status || "").toUpperCase() === "CANCELLED"}
        />
      )}

      {/* Guestlist & Attendee Roster Section */}
      <div className="rounded-3xl border border-neutral-800/80 bg-neutral-900/40 p-6 backdrop-blur-md space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-serif text-lg font-normal tracking-tight text-white">
              Attendee Roster
            </h2>
            <p className="text-xs text-neutral-400">
              Live guest admissions and digital passes issued for this event.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportGuestsCsv}
            className="flex w-fit items-center gap-2 rounded-xl border border-neutral-800 bg-neutral-950 px-3.5 py-2 text-xs font-semibold text-neutral-300 hover:text-white transition-colors cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex w-fit rounded-full border border-neutral-800 bg-neutral-950 p-1 text-xs">
            {(
              [
                { id: "all", label: "All Passes" },
                { id: "checked-in", label: "Checked In" },
                { id: "pending", label: "Pending" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setGuestTab(tab.id)}
                className={`rounded-full px-3.5 py-1.5 font-semibold transition-colors cursor-pointer ${
                  guestTab === tab.id
                    ? "bg-neutral-800 text-white"
                    : "text-neutral-400 hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-500" />
            <input
              type="text"
              value={guestSearch}
              onChange={(e) => setGuestSearch(e.target.value)}
              placeholder="Search by name, email..."
              className="w-full rounded-full border border-neutral-800 bg-neutral-950 py-2 pl-9 pr-4 text-xs font-medium text-white placeholder-neutral-500 outline-none focus:border-neutral-600"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-neutral-800/80 text-neutral-400">
                <th className="pb-3 font-semibold">Attendee</th>
                <th className="pb-3 font-semibold">Ticket Tier</th>
                <th className="pb-3 font-semibold">Pass Code</th>
                <th className="pb-3 font-semibold">Purchased</th>
                <th className="pb-3 font-semibold text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-900/60">
              {filteredGuests.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center py-8 text-neutral-500">
                    No guests found matching your filter.
                  </td>
                </tr>
              ) : (
                filteredGuests.map((guest) => (
                  <tr
                    key={guest.id}
                    className="hover:bg-neutral-900/40 transition-colors"
                  >
                    <td className="py-3">
                      <p className="font-semibold text-white">{guest.name}</p>
                      <p className="text-[11px] text-neutral-400">
                        {guest.email}
                      </p>
                    </td>
                    <td className="py-3 text-neutral-300 font-medium">
                      {guest.ticketTier}
                    </td>
                    <td className="py-3 font-sans font-semibold tabular-nums text-neutral-300">
                      {guest.ticketCode || "N/A"}
                    </td>
                    <td className="py-3 text-neutral-400">
                      {guest.purchaseDate
                        ? new Date(guest.purchaseDate).toLocaleDateString()
                        : "N/A"}
                    </td>
                    <td className="py-3 text-right">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                          guest.checkedIn
                            ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30"
                            : "bg-amber-500/10 text-amber-400 border border-amber-500/30"
                        }`}
                      >
                        {guest.checkedIn ? "CHECKED IN" : "PENDING"}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Tier Modal */}
      {showTierModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <motion.form
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            onSubmit={handleCreateTier}
            className="w-full max-w-md rounded-3xl border border-neutral-800 bg-neutral-950 p-6 space-y-4 shadow-2xl"
          >
            <h3 className="font-serif text-base font-normal tracking-tight text-white">
              Add New Ticket Tier
            </h3>
            <div>
              <label className="block text-xs font-semibold text-neutral-300 mb-1">
                Tier Name
              </label>
              <input
                type="text"
                required
                value={newTierTitle}
                onChange={(e) => setNewTierTitle(e.target.value)}
                placeholder="e.g. VVIP Table, Early Bird"
                className="w-full rounded-full border border-neutral-800 bg-neutral-900 px-4 py-3 text-xs text-white outline-none focus:border-neutral-600"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-1">
                  Price (USD)
                </label>
                <input
                  type="number"
                  required
                  value={newTierPrice}
                  onChange={(e) => setNewTierPrice(e.target.value)}
                  placeholder="50"
                  className="w-full rounded-full border border-neutral-800 bg-neutral-900 px-4 py-3 font-sans text-xs tabular-nums text-white outline-none focus:border-neutral-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-1">
                  Quantity
                </label>
                <input
                  type="number"
                  required
                  value={newTierQty}
                  onChange={(e) => setNewTierQty(e.target.value)}
                  placeholder="100"
                  className="w-full rounded-full border border-neutral-800 bg-neutral-900 px-4 py-3 font-sans text-xs tabular-nums text-white outline-none focus:border-neutral-600"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowTierModal(false)}
                className="rounded-full px-4 py-2 text-xs font-semibold text-neutral-400 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-full bg-white px-5 py-2 text-xs font-semibold text-black hover:bg-neutral-200 cursor-pointer"
              >
                Create Tier
              </button>
            </div>
          </motion.form>
        </div>
      )}
    </motion.div>
  );
};

export default EventDetailsPage;
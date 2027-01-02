import React, { useEffect, useMemo, useState } from "react";
import { SmsConsentText } from "@/components/SmsOptIn";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { AlertCircle, ArrowLeft, Bell, Check, Lock, ShieldCheck } from "lucide-react";
import { apiClient, ApiError } from "../../../lib/api-client";
import { formatMoney } from "../utils/publicEvents";
import { useAuth } from "@/context/AuthContext";
import { accessTokenFrom, rememberGuestOrder } from "@/features/guest/api";
import { usePublicConfig } from "@/lib/publicConfig";
import { formatPercent } from "@/lib/fees";

/* ---------- Buyer details for checkout without an account ---------- */

interface BuyerDetails {
  fullName: string;
  email: string;
  confirmEmail: string;
  phoneNumber: string;
  smsOptIn: boolean;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^\+?[0-9]{7,15}$/;
const BUYER_KEY = "randevu_guest_buyer_v1";
const guestTokenKey = (reservationId: string) => `randevu_guest_checkout:${reservationId}`;

function loadBuyer(): BuyerDetails {
  try {
    const saved = JSON.parse(localStorage.getItem(BUYER_KEY) || "null");
    if (saved && typeof saved.email === "string") {
      return { fullName: saved.fullName || "", email: saved.email, confirmEmail: saved.email, phoneNumber: saved.phoneNumber || "", smsOptIn: saved.smsOptIn === true };
    }
  } catch {
    /* ignore */
  }
  return { fullName: "", email: "", confirmEmail: "", phoneNumber: "", smsOptIn: false };
}

function validateBuyer(b: BuyerDetails): Partial<Record<keyof BuyerDetails, string>> {
  const errors: Partial<Record<keyof BuyerDetails, string>> = {};
  const name = b.fullName.trim();
  if (name.length < 2) errors.fullName = "Enter the name for the tickets.";
  else if (name.length > 100) errors.fullName = "That name is too long.";
  if (!EMAIL_RE.test(b.email.trim())) errors.email = "Enter a valid email. Your tickets are sent here.";
  else if (b.email.trim().toLowerCase() !== b.confirmEmail.trim().toLowerCase()) errors.confirmEmail = "The two email addresses don't match.";
  const phone = b.phoneNumber.replace(/[\s()-]/g, "");
  if (phone && !PHONE_RE.test(phone)) errors.phoneNumber = "Enter a mobile number with its country code, like +14155550123.";
  return errors;
}

const BuyerField: React.FC<{
  label: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}> = ({ label, error, hint, children }) => (
  <label className="block">
    <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500">{label}</span>
    <div className="mt-1.5">{children}</div>
    {error ? <span className="mt-1 block text-[12px] text-[#ff4d55]">{error}</span> : hint ? <span className="mt-1 block text-[12px] text-neutral-500">{hint}</span> : null}
  </label>
);

const inputCls = (bad?: string) =>
  `w-full border bg-white/[0.04] px-3.5 py-3 text-[15px] text-white outline-none placeholder:text-neutral-600 focus:border-white ${bad ? "border-[#E8202A]" : "border-white/15"}`;

interface LineItem {
  ticketTierId: string;
  name: string;
  unitPrice: number;
  quantity: number;
  subtotal: number;
}

interface ReservationView {
  id: string;
  eventId: string;
  items: LineItem[];
  /** Ticket prices only. */
  ticketSubtotal: number;
  /** Platform fee added on top of the tickets (from the API). */
  platformFee: number;
  platformFeePercent?: number;
  /** What the buyer pays: tickets + fee. */
  total: number;
  expiresAt?: string;
  ttlSecondsRemaining?: number;
  eventTitle: string;
  flyerUrl?: string;
  startDate?: string;
  place: string;
  hostId?: string;
  hostName?: string;
}

// Fallback only. The real hold comes from the reservation's expiresAt, and
// POST /orders/checkout extends it to ~36 minutes (returned as data.expiresAt).
const RESERVATION_DURATION_SECONDS = 5 * 60;

function toView(rawRes: any, rawEvent?: any, fallbackId?: string): ReservationView {
  const data = rawRes?.data || rawRes || {};
  const evt = rawEvent || data?.event || {};
  const items: LineItem[] = (Array.isArray(data?.items) ? data.items : []).map((it: any) => {
    const quantity = Number(it?.quantity) || 1;
    const unitPrice = Number(it?.unitPrice ?? it?.price) || 0;
    return {
      ticketTierId: it?.ticketTierId || it?.tierId || "",
      name: it?.name || "Ticket",
      unitPrice,
      quantity,
      subtotal: typeof it?.subtotal === "number" ? it.subtotal : unitPrice * quantity,
    };
  });
  const ticketSubtotal =
    typeof data?.ticketSubtotal === "number"
      ? data.ticketSubtotal
      : typeof data?.totalAmount === "number"
        ? data.totalAmount
        : items.reduce((s, i) => s + i.subtotal, 0);
  // The API adds the platform fee on top and returns what it will charge. Never guess a fee here:
  // if the API sends none, the buyer isn't charged one.
  const platformFee = typeof data?.platformFee === "number" && data.platformFee > 0 ? data.platformFee : 0;
  const total =
    typeof data?.totalDue === "number" ? data.totalDue : Math.round((ticketSubtotal + platformFee) * 100) / 100;
  const city = evt?.city || evt?.location?.city;
  const venue = evt?.venue || evt?.location?.streetAddress;
  const online = /^online$/i.test(city || "") || evt?.isVirtual || evt?.location?.isVirtual;

  return {
    id: data?.reservationId || data?.id || fallbackId || "",
    eventId: data?.eventId || evt?.id || "",
    items,
    ticketSubtotal,
    platformFee,
    platformFeePercent: typeof data?.platformFeePercent === "number" ? data.platformFeePercent : undefined,
    total,
    expiresAt: data?.expiresAt,
    ttlSecondsRemaining: typeof data?.ttlSecondsRemaining === "number" ? data.ttlSecondsRemaining : undefined,
    eventTitle: evt?.title || "Your event",
    flyerUrl: evt?.flyerUrl || evt?.bannerUrl,
    startDate: evt?.startDate || evt?.schedule?.startDate,
    place: online ? "Online event" : [venue, city].filter(Boolean).join(", ") || "Venue to be announced",
    hostId: evt?.organizer?.id || evt?.organizerId || undefined,
    hostName: evt?.organizer?.businessName || evt?.organizer?.fullName || evt?.organizer?.username || undefined,
  };
}

/** A tick box row used for the two checkout choices. */
const ChoiceRow: React.FC<{
  checked: boolean;
  onChange: (value: boolean) => void;
  icon: React.ReactNode;
  title: React.ReactNode;
  detail: React.ReactNode;
  aside?: React.ReactNode;
}> = ({ checked, onChange, icon, title, detail, aside }) => (
  <label
    className={`flex cursor-pointer items-start gap-3.5 border p-4 transition ${
      checked ? "border-[#E8202A]/70 bg-[#E8202A]/[0.07]" : "border-white/10 bg-white/[0.02] hover:border-white/25"
    }`}
  >
    <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
    <span
      aria-hidden="true"
      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center border transition peer-focus-visible:ring-2 peer-focus-visible:ring-white/60 ${
        checked ? "border-[#E8202A] bg-[#E8202A]" : "border-white/30"
      }`}
    >
      {checked && <Check className="h-3.5 w-3.5 text-white" strokeWidth={3} />}
    </span>
    <span className="min-w-0 flex-1">
      <span className="flex items-start justify-between gap-3">
        <span className="flex items-center gap-2 text-[14px] font-semibold text-white">
          <span className="text-neutral-400">{icon}</span>
          {title}
        </span>
        {aside && <span className="shrink-0 text-[13px] font-semibold tabular-nums text-white">{aside}</span>}
      </span>
      <span className="mt-1 block text-[12px] leading-relaxed text-neutral-400">{detail}</span>
    </span>
  </label>
);

function remainingSeconds(r: ReservationView) {
  if (r.expiresAt) {
    const ms = new Date(r.expiresAt).getTime();
    if (!Number.isNaN(ms)) return Math.max(0, Math.floor((ms - Date.now()) / 1000));
  }
  if (typeof r.ttlSecondsRemaining === "number") return Math.max(0, Math.floor(r.ttlSecondsRemaining));
  return RESERVATION_DURATION_SECONDS;
}

const Centered: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center px-4 text-center">{children}</div>
);

export const CheckoutPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const routerLocation = useLocation();
  const reservationId = searchParams.get("reservationId");
  const sessionId = searchParams.get("session_id") || searchParams.get("reference") || searchParams.get("trxref");
  const wasCanceled = searchParams.get("canceled") === "true";
  const navState = (routerLocation.state as { reservation?: any; event?: any }) || {};
  const { user, loading: authLoading } = useAuth();
  // Wait for a stored session to load before treating the buyer as a guest.
  const { smsEnabled, refundProtectionPrice, refundCutoffHours } = usePublicConfig();
  const [refundProtection, setRefundProtection] = useState(false);
  const [hostUpdates, setHostUpdates] = useState(false);
  const isGuest = !authLoading && !user;
  const [buyer, setBuyer] = useState<BuyerDetails>(loadBuyer);
  const [buyerErrors, setBuyerErrors] = useState<Partial<Record<keyof BuyerDetails, string>>>({});
  const setBuyerField = <K extends keyof BuyerDetails>(key: K, value: BuyerDetails[K]) => {
    setBuyer((b) => ({ ...b, [key]: value }));
    if (buyerErrors[key]) setBuyerErrors((e) => ({ ...e, [key]: undefined }));
  };

  const [reservation, setReservation] = useState<ReservationView | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(RESERVATION_DURATION_SECONDS);
  // Length of the current hold, for the progress bar (5 min, or ~36 min once Stripe checkout starts).
  const [holdLength, setHoldLength] = useState(RESERVATION_DURATION_SECONDS);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [orderComplete, setOrderComplete] = useState(false);
  // Paid, but the order couldn't be fulfilled (sold out / event cancelled): the API refunded it.
  const [paymentRefunded, setPaymentRefunded] = useState(false);

  /** After payment: guests go to their private ticket page, account holders to their wallet. */
  const finish = (payload?: any) => {
    setOrderComplete(true);
    queryClient.invalidateQueries({ queryKey: ["my-tickets"] });
    queryClient.invalidateQueries({ queryKey: ["public-events"] });
    const data = payload?.data || payload || {};
    const access = accessTokenFrom(data.accessUrl || data.order?.accessUrl) || accessTokenFrom(data.accessToken || data.order?.accessToken);
    if (reservationId) sessionStorage.removeItem(guestTokenKey(reservationId));
    if (access) {
      rememberGuestOrder({ token: access, eventTitle: reservation?.eventTitle || "Your event", startDate: reservation?.startDate });
    }
    // A door sale (or any guest checkout) comes back with ?access=: those tickets live on their
    // private page even when this phone is signed in to another account.
    const guestOrder = Boolean(searchParams.get("access"));
    const target = isGuest || guestOrder ? (access ? `/t/${encodeURIComponent(access)}` : null) : "/tickets";
    if (target) setTimeout(() => navigate(target, { replace: true }), 1600);
  };

  // Returning from Stripe with ?session_id=…: confirm the payment.
  useEffect(() => {
    if (wasCanceled) {
      setCheckoutError("Payment was cancelled. Your tickets are still held if time remains.");
      return;
    }
    if (!sessionId || authLoading) return;

    (async () => {
      try {
        setIsSubmitting(true);
        setCheckoutError(null);
        // Guests prove the checkout is theirs with the order's access token: the API adds it to
        // Stripe's return URL as ?access=, and we also kept a copy in this tab.
        const guestToken =
          searchParams.get("access") ||
          (!user && reservationId ? sessionStorage.getItem(guestTokenKey(reservationId)) : null) ||
          undefined;
        const res = await apiClient.post("/orders/verify", { reservationId, sessionId, ...(guestToken ? { guestToken } : {}) });
        finish(res.data);
      } catch (err: any) {
        // 409 = sold out or the event was cancelled while paying; the buyer was refunded automatically.
        if (err instanceof ApiError && err.status === 409) setPaymentRefunded(true);
        setCheckoutError(err?.message || "We couldn't confirm your payment. Contact support if you were charged.");
      } finally {
        setIsSubmitting(false);
        setIsLoading(false);
      }
    })();
  }, [sessionId, wasCanceled, reservationId, authLoading]);

  // Load the reservation and the event it belongs to.
  useEffect(() => {
    if (sessionId) return;
    if (!reservationId && !navState.reservation) {
      setLoadError("This checkout link is missing its reservation.");
      setIsLoading(false);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        setIsLoading(true);
        setLoadError(null);
        let res: any = navState.reservation || null;
        let evt: any = navState.event || null;

        if (reservationId) {
          try {
            const r = await apiClient.get(`/reservations/${encodeURIComponent(reservationId)}`);
            const fetched = r.data?.data || r.data?.reservation || r.data;
            if (fetched && typeof fetched === "object") res = { ...(res || {}), ...fetched };
          } catch (e) {
            if (!res) throw e;
          }
        }

        let view = toView(res, evt, reservationId || undefined);
        if (view.eventId && (!evt || !view.startDate || !view.hostId)) {
          try {
            const e = await apiClient.get(`/events/${encodeURIComponent(view.eventId)}`);
            evt = e.data?.event || e.data?.data || e.data;
            view = toView(res, evt, reservationId || undefined);
          } catch {
            /* keep what we have */
          }
        }

        if (cancelled) return;
        setReservation(view);
        const left = remainingSeconds(view);
        setSecondsLeft(left);
        setHoldLength(Math.max(left, RESERVATION_DURATION_SECONDS));
      } catch (err: any) {
        if (!cancelled) setLoadError(err?.message || "This hold has expired or doesn't exist.");
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [reservationId, sessionId]);

  // Signed-in buyers who already asked for this host's updates see the box ticked.
  const hostId = reservation?.hostId;
  useEffect(() => {
    if (!hostId || !user) return;
    let gone = false;
    apiClient
      .get(`/updates/hosts/${encodeURIComponent(hostId)}`)
      .then((r) => {
        if (!gone && (r.data?.data ?? r.data)?.optedIn === true) setHostUpdates(true);
      })
      .catch(() => undefined);
    return () => {
      gone = true;
    };
  }, [hostId, user]);

  // Countdown
  useEffect(() => {
    if (isLoading || loadError || orderComplete) return;
    const t = setInterval(() => setSecondsLeft((s) => (s <= 1 ? 0 : s - 1)), 1000);
    return () => clearInterval(t);
  }, [isLoading, loadError, orderComplete]);

  const isExpired = secondsLeft <= 0 && !isLoading && !loadError && !orderComplete;
  const clock = useMemo(
    () => `${String(Math.floor(secondsLeft / 60)).padStart(2, "0")}:${String(secondsLeft % 60).padStart(2, "0")}`,
    [secondsLeft],
  );
  const totalTickets = reservation?.items.reduce((n, i) => n + i.quantity, 0) || 0;
  const paidTickets = reservation?.items.filter((i) => i.unitPrice > 0).reduce((n, i) => n + i.quantity, 0) || 0;
  // Offered for paid tickets while refunds are still possible (more than a day before the start).
  const startMs = reservation?.startDate ? new Date(reservation.startDate).getTime() : NaN;
  const [openedAt] = useState(() => Date.now());
  const refundOffered =
    refundProtectionPrice > 0 && paidTickets > 0 && Number.isFinite(startMs) && startMs - openedAt > refundCutoffHours * 3600_000;
  const protectionCost = refundOffered && refundProtection ? Math.round(refundProtectionPrice * paidTickets * 100) / 100 : 0;
  const amountDue = reservation ? Math.round((reservation.total + protectionCost) * 100) / 100 : 0;
  const refundDeadline = refundOffered ? new Date(startMs - refundCutoffHours * 3600_000) : null;
  const progress = Math.min(1, secondsLeft / Math.max(holdLength, 1));

  const handlePay = async () => {
    if (!reservation || isExpired || isSubmitting) return;
    let buyerPayload: Record<string, unknown> | undefined;
    if (isGuest) {
      const errors = validateBuyer(buyer);
      setBuyerErrors(errors);
      if (Object.keys(errors).length) {
        document.getElementById("buyer-details")?.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
      const phone = buyer.phoneNumber.replace(/[\s()-]/g, "");
      buyerPayload = {
        fullName: buyer.fullName.trim(),
        email: buyer.email.trim(),
        ...(phone ? { phoneNumber: phone, smsOptIn: smsEnabled && buyer.smsOptIn } : {}),
      };
      try {
        localStorage.setItem(BUYER_KEY, JSON.stringify({ fullName: buyerPayload.fullName, email: buyerPayload.email, phoneNumber: phone, smsOptIn: buyer.smsOptIn }));
      } catch {
        /* ignore */
      }
    }
    try {
      setIsSubmitting(true);
      setCheckoutError(null);
      const callbackUrl = `${window.location.origin}/checkout?reservationId=${encodeURIComponent(reservation.id)}`;
      const res = await apiClient.post("/orders/checkout", {
        reservationId: reservation.id,
        callbackUrl,
        ...(buyerPayload ? { buyer: buyerPayload } : {}),
        refundProtection: refundOffered && refundProtection,
        hostUpdates: Boolean(reservation.hostId) && hostUpdates,
      });
      const payload = res.data?.data || res.data;
      // Proves this browser started the guest checkout when Stripe sends the buyer back.
      const access = payload?.accessToken || accessTokenFrom(payload?.accessUrl);
      if (isGuest && access) sessionStorage.setItem(guestTokenKey(reservation.id), String(access));

      // Checkout extends the hold for the life of the Stripe session (~36 min).
      if (payload?.expiresAt) {
        const extended = { ...reservation, expiresAt: payload.expiresAt };
        setReservation(extended);
        const left = remainingSeconds(extended);
        setSecondsLeft(left);
        setHoldLength(Math.max(left, 1));
      }

      const redirectUrl = payload?.checkoutUrl || payload?.authorizationUrl;
      if (payload?.requiresPayment !== false && redirectUrl) {
        window.location.href = redirectUrl;
        return;
      }
      finish(payload);
    } catch (err: any) {
      const data = err?.response?.data;
      setCheckoutError(data?.errors?.meta?.nextStep || data?.errors?.message || err?.message || "Checkout couldn't start. Try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  /* ---------- States ---------- */

  if (isLoading) {
    return (
      <Centered>
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-white" />
        <p className="mt-4 text-[13px] text-neutral-400">{sessionId ? "Confirming your payment…" : "Holding your tickets…"}</p>
      </Centered>
    );
  }

  if (orderComplete) {
    return (
      <Centered>
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#E8202A]">
          <Check className="h-8 w-8 text-white" strokeWidth={2.5} />
        </div>
        <h1 className="mt-6 font-serif text-5xl leading-none text-white">You're in.</h1>
        <p className="mt-3 text-sm text-neutral-400">
          {isGuest
            ? "Your tickets and receipt are on their way to your email. Opening your tickets now…"
            : "Your tickets are in your wallet. Taking you there now…"}
        </p>
        {isGuest && (
          <Link to="/tickets/find" className="mt-6 text-[13px] font-semibold text-white underline underline-offset-4">
            Didn't open? Get your ticket link by email
          </Link>
        )}
      </Centered>
    );
  }

  if (checkoutError && !reservation) {
    return (
      <Centered>
        <AlertCircle className="h-8 w-8 text-[#ff4d55]" />
        {paymentRefunded && <h1 className="mt-4 font-serif text-4xl text-white">Payment refunded</h1>}
        <p className="mt-3 text-sm leading-relaxed text-neutral-300">{checkoutError}</p>
        <Link to="/events" className="mt-6 bg-white px-5 py-3 text-[13px] font-bold text-black transition hover:bg-[#E8202A] hover:text-white">
          Back to Discover
        </Link>
      </Centered>
    );
  }

  if (loadError || !reservation) {
    return (
      <Centered>
        <p className="font-serif text-4xl text-white">This hold has ended.</p>
        <p className="mt-3 text-sm text-neutral-400">{loadError || "Pick your tickets again to start a new one."}</p>
        <Link to="/events" className="mt-6 bg-white px-5 py-3 text-[13px] font-bold text-black transition hover:bg-[#E8202A] hover:text-white">
          Back to Discover
        </Link>
      </Centered>
    );
  }

  const start = reservation.startDate ? new Date(reservation.startDate) : null;
  const eventLink = reservation.eventId ? `/events/${encodeURIComponent(reservation.eventId)}` : "/events";

  return (
    <div className="mx-auto max-w-5xl px-4 pb-24 pt-6 sm:px-6">
      <Link to={eventLink} className="inline-flex items-center gap-2 text-[13px] font-semibold text-neutral-300 transition hover:text-white">
        <ArrowLeft className="h-4 w-4" /> Back to event
      </Link>

      <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-serif text-5xl leading-none text-white sm:text-6xl">Checkout</h1>
        <div
          role="timer"
          aria-live="off"
          className={`min-w-[220px] border px-4 py-3 ${
            isExpired ? "border-[#E8202A]/60 bg-[#1a0b0c]" : secondsLeft <= 60 ? "border-amber-500/50 bg-amber-950/30" : "border-white/10 bg-white/[0.03]"
          }`}
        >
          <div className="flex items-baseline justify-between gap-4">
            <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-neutral-400">
              {isExpired ? "Hold expired" : "Tickets held for"}
            </span>
            <span className={`font-mono text-xl font-bold tabular-nums ${isExpired ? "text-[#ff4d55]" : "text-white"}`}>{clock}</span>
          </div>
          <div className="mt-2 h-[3px] bg-white/10">
            <div
              className={`h-full transition-[width] duration-1000 ease-linear ${secondsLeft <= 60 ? "bg-amber-400" : "bg-white"}`}
              style={{ width: `${progress * 100}%` }}
            />
          </div>
        </div>
      </div>

      <div className="mt-8 grid items-start gap-6 md:grid-cols-[1fr_380px]">
        <div className="space-y-6">
        {isGuest && (
          <section id="buyer-details" aria-labelledby="buyer-heading" className="scroll-mt-24 border border-white/10 bg-white/[0.03] p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="buyer-heading" className="font-serif text-2xl text-white">
                Your details
              </h2>
              <Link to="/login" state={{ from: routerLocation }} className="text-[12px] font-semibold text-neutral-400 underline-offset-4 hover:text-white hover:underline">
                Have an account? Sign in
              </Link>
            </div>
            <p className="mt-1 text-[13px] text-neutral-400">No account needed. We only use this to send your tickets and receipt.</p>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <BuyerField label="Full name" error={buyerErrors.fullName}>
                  <input value={buyer.fullName} onChange={(e) => setBuyerField("fullName", e.target.value)} autoComplete="name" maxLength={100} className={inputCls(buyerErrors.fullName)} />
                </BuyerField>
              </div>
              <BuyerField label="Email" error={buyerErrors.email}>
                <input type="email" inputMode="email" value={buyer.email} onChange={(e) => setBuyerField("email", e.target.value)} autoComplete="email" maxLength={200} className={inputCls(buyerErrors.email)} />
              </BuyerField>
              <BuyerField label="Confirm email" error={buyerErrors.confirmEmail}>
                <input
                  type="email"
                  inputMode="email"
                  value={buyer.confirmEmail}
                  onChange={(e) => setBuyerField("confirmEmail", e.target.value)}
                  autoComplete="email"
                  maxLength={200}
                  onPaste={(e) => e.preventDefault()}
                  className={inputCls(buyerErrors.confirmEmail)}
                />
              </BuyerField>
              <div className="sm:col-span-2">
                <BuyerField label="Mobile (optional)" error={buyerErrors.phoneNumber} hint={smsEnabled ? "For a text with your ticket link. Include the country code." : "In case the host needs to reach you about the event. Include the country code."}>
                  <input type="tel" inputMode="tel" value={buyer.phoneNumber} onChange={(e) => setBuyerField("phoneNumber", e.target.value)} autoComplete="tel" maxLength={20} placeholder="+14155550123" className={inputCls(buyerErrors.phoneNumber)} />
                </BuyerField>
                {smsEnabled && buyer.phoneNumber.trim() && (
                  <label className="mt-3 flex cursor-pointer items-start gap-2.5 text-[12px] leading-relaxed text-neutral-400">
                    <input type="checkbox" checked={buyer.smsOptIn} onChange={(e) => setBuyerField("smsOptIn", e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-[#E8202A]" />
                    <SmsConsentText />
                  </label>
                )}
              </div>
            </div>
          </section>
        )}
        {/* Ticket preview */}
        <div className="relative overflow-hidden border border-white/10 bg-[#f4efe6] text-black">
          <div className="grid grid-cols-[110px_1fr] sm:grid-cols-[150px_1fr]">
            <div className="relative">
              {reservation.flyerUrl ? (
                <img src={reservation.flyerUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                <div className="h-full w-full bg-neutral-300" />
              )}
            </div>
            <div className="p-5 sm:p-6">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-[#E8202A]">Admit {totalTickets}</p>
              <h2 className="mt-2 font-serif text-2xl leading-tight sm:text-3xl">{reservation.eventTitle}</h2>
              <dl className="mt-4 grid grid-cols-2 gap-4 text-[12px]">
                <div>
                  <dt className="font-bold uppercase tracking-[0.16em] text-black/50">Date</dt>
                  <dd className="mt-1 font-semibold">
                    {start ? start.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" }) : "TBA"}
                  </dd>
                </div>
                <div>
                  <dt className="font-bold uppercase tracking-[0.16em] text-black/50">Time</dt>
                  <dd className="mt-1 font-semibold">{start ? start.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }) : "TBA"}</dd>
                </div>
                <div className="col-span-2">
                  <dt className="font-bold uppercase tracking-[0.16em] text-black/50">Venue</dt>
                  <dd className="mt-1 font-semibold">{reservation.place}</dd>
                </div>
              </dl>
            </div>
          </div>
          <div className="relative border-t-2 border-dashed border-black/20 px-5 py-4 sm:px-6">
            <span aria-hidden="true" className="absolute -left-3 -top-3 h-6 w-6 rounded-full bg-[#0b0b0c]" />
            <span aria-hidden="true" className="absolute -right-3 -top-3 h-6 w-6 rounded-full bg-[#0b0b0c]" />
            <ul className="space-y-1.5 text-[13px]">
              {reservation.items.map((i, n) => (
                <li key={`${i.ticketTierId || i.name}-${n}`} className="flex justify-between gap-3">
                  <span>
                    <span className="font-bold">{i.quantity}×</span> {i.name}
                  </span>
                  <span className="font-semibold tabular-nums">{formatMoney(i.subtotal)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {(refundOffered || reservation.hostId) && (
          <section aria-label="Options" className="space-y-3">
            {refundOffered && (
              <ChoiceRow
                checked={refundProtection}
                onChange={setRefundProtection}
                icon={<ShieldCheck className="h-4 w-4" />}
                title="Make my tickets refundable"
                aside={`+${formatMoney(refundProtectionPrice)}${paidTickets > 1 ? " each" : ""}`}
                detail={
                  <>
                    Change of plans? Refund any ticket yourself, in full, until{" "}
                    <span className="text-neutral-200">
                      {refundDeadline!.toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
                    </span>
                    . You get back the ticket price and service fee; the {formatMoney(refundProtectionPrice)} isn't refunded. Sending a ticket to a friend ends its refund.
                  </>
                }
              />
            )}
            {reservation.hostId && (
              <ChoiceRow
                checked={hostUpdates}
                onChange={setHostUpdates}
                icon={<Bell className="h-4 w-4" />}
                title={`Get updates about future parties from ${reservation.hostName || "this host"}`}
                detail="We'll email you when they post a new party. Unsubscribe anytime from any of those emails."
              />
            )}
          </section>
        )}
        </div>

        {/* Summary */}
        <aside className="border border-white/10 bg-white/[0.03] p-6">
          <h2 className="text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-400">Order summary</h2>
          <ul className="mt-4 space-y-2 border-b border-white/10 pb-4 text-[13px]">
            {reservation.items.map((i, n) => (
              <li key={`${i.ticketTierId || i.name}-${n}`} className="flex justify-between gap-3 text-neutral-300">
                <span>
                  {i.name} × {i.quantity}
                </span>
                <span className="tabular-nums text-white">{formatMoney(i.subtotal)}</span>
              </li>
            ))}
            <li className="flex justify-between gap-3 text-neutral-300">
              <span>
                Service fee
                {reservation.platformFee > 0 && reservation.platformFeePercent !== undefined
                  ? ` (${formatPercent(reservation.platformFeePercent)}%)`
                  : ""}
              </span>
              <span className={reservation.platformFee > 0 ? "tabular-nums text-white" : "text-neutral-500"}>
                {reservation.platformFee > 0 ? formatMoney(reservation.platformFee) : "None"}
              </span>
            </li>
            {protectionCost > 0 && (
              <li className="flex justify-between gap-3 text-neutral-300">
                <span>
                  Refundable ticket{paidTickets > 1 ? ` × ${paidTickets}` : ""}
                </span>
                <span className="tabular-nums text-white">{formatMoney(protectionCost)}</span>
              </li>
            )}
          </ul>
          <div className="mt-4 flex items-baseline justify-between">
            <span className="text-[13px] font-semibold text-neutral-300">Total</span>
            <span className="font-serif text-4xl leading-none text-white">{formatMoney(amountDue)}</span>
          </div>

          {checkoutError && (
            <div role="alert" className="mt-5 flex items-start gap-2.5 border border-[#E8202A]/40 bg-[#1a0b0c] p-3.5 text-[13px] text-neutral-100">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#ff4d55]" />
              <span>{checkoutError}</span>
            </div>
          )}

          {isExpired ? (
            <Link
              to={eventLink}
              className="mt-6 block w-full bg-white py-4 text-center text-[14px] font-bold text-black transition hover:bg-[#E8202A] hover:text-white"
            >
              Choose tickets again
            </Link>
          ) : (
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handlePay}
              className="mt-6 flex w-full cursor-pointer items-center justify-center gap-2 bg-[#E8202A] py-4 text-[14px] font-bold text-white transition hover:bg-[#ff2f39] disabled:opacity-60"
            >
              <Lock className="h-4 w-4" />
              {isSubmitting
                ? "Processing…"
                : amountDue === 0
                  ? "Confirm free tickets"
                  : `Pay ${formatMoney(amountDue)}`}
            </button>
          )}
          <p className="mt-3 text-center text-[11px] leading-relaxed text-neutral-500">
            {amountDue === 0 ? "No payment needed." : "Secure payment by Stripe. You'll come back here when it's done."}
            {isGuest && " Your tickets arrive by email right after."}
          </p>
        </aside>
      </div>
    </div>
  );
};

export default CheckoutPage;

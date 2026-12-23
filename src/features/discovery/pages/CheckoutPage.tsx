import React, { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { AlertCircle, ArrowLeft, Check, Lock } from "lucide-react";
import { apiClient, ApiError } from "../../../lib/api-client";
import { formatMoney } from "../utils/publicEvents";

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
  total: number;
  expiresAt?: string;
  ttlSecondsRemaining?: number;
  eventTitle: string;
  flyerUrl?: string;
  startDate?: string;
  place: string;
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
  const total = typeof data?.totalAmount === "number" ? data.totalAmount : items.reduce((s, i) => s + i.subtotal, 0);
  const city = evt?.city || evt?.location?.city;
  const venue = evt?.venue || evt?.location?.streetAddress;
  const online = /^online$/i.test(city || "") || evt?.isVirtual || evt?.location?.isVirtual;

  return {
    id: data?.reservationId || data?.id || fallbackId || "",
    eventId: data?.eventId || evt?.id || "",
    items,
    total,
    expiresAt: data?.expiresAt,
    ttlSecondsRemaining: typeof data?.ttlSecondsRemaining === "number" ? data.ttlSecondsRemaining : undefined,
    eventTitle: evt?.title || "Your event",
    flyerUrl: evt?.flyerUrl || evt?.bannerUrl,
    startDate: evt?.startDate || evt?.schedule?.startDate,
    place: online ? "Online event" : [venue, city].filter(Boolean).join(", ") || "Venue to be announced",
  };
}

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

  const finish = () => {
    setOrderComplete(true);
    queryClient.invalidateQueries({ queryKey: ["my-tickets"] });
    queryClient.invalidateQueries({ queryKey: ["public-events"] });
    setTimeout(() => navigate("/tickets", { replace: true }), 1600);
  };

  // Returning from Stripe with ?session_id=…: confirm the payment.
  useEffect(() => {
    if (wasCanceled) {
      setCheckoutError("Payment was cancelled. Your tickets are still held if time remains.");
      return;
    }
    if (!sessionId) return;

    (async () => {
      try {
        setIsSubmitting(true);
        setCheckoutError(null);
        await apiClient.post("/orders/verify", { reservationId, sessionId });
        finish();
      } catch (err: any) {
        // 409 = sold out or the event was cancelled while paying; the buyer was refunded automatically.
        if (err instanceof ApiError && err.status === 409) setPaymentRefunded(true);
        setCheckoutError(err?.message || "We couldn't confirm your payment. Contact support if you were charged.");
      } finally {
        setIsSubmitting(false);
        setIsLoading(false);
      }
    })();
  }, [sessionId, wasCanceled, reservationId]);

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
        if (view.eventId && (!evt || !view.startDate)) {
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
  const progress = Math.min(1, secondsLeft / Math.max(holdLength, 1));

  const handlePay = async () => {
    if (!reservation || isExpired || isSubmitting) return;
    try {
      setIsSubmitting(true);
      setCheckoutError(null);
      const callbackUrl = `${window.location.origin}/checkout?reservationId=${encodeURIComponent(reservation.id)}`;
      const res = await apiClient.post("/orders/checkout", { reservationId: reservation.id, callbackUrl });
      const payload = res.data?.data || res.data;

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
      finish();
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
        <p className="mt-3 text-sm text-neutral-400">Your tickets are in your wallet. Taking you there now…</p>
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
              {reservation.items.map((i) => (
                <li key={i.ticketTierId || i.name} className="flex justify-between gap-3">
                  <span>
                    <span className="font-bold">{i.quantity}×</span> {i.name}
                  </span>
                  <span className="font-semibold tabular-nums">{formatMoney(i.subtotal)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Summary */}
        <aside className="border border-white/10 bg-white/[0.03] p-6">
          <h2 className="text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-400">Order summary</h2>
          <ul className="mt-4 space-y-2 border-b border-white/10 pb-4 text-[13px]">
            {reservation.items.map((i) => (
              <li key={i.ticketTierId || i.name} className="flex justify-between gap-3 text-neutral-300">
                <span>
                  {i.name} × {i.quantity}
                </span>
                <span className="tabular-nums text-white">{formatMoney(i.subtotal)}</span>
              </li>
            ))}
            <li className="flex justify-between text-neutral-500">
              <span>Booking fee</span>
              <span>None</span>
            </li>
          </ul>
          <div className="mt-4 flex items-baseline justify-between">
            <span className="text-[13px] font-semibold text-neutral-300">Total</span>
            <span className="font-serif text-4xl leading-none text-white">{formatMoney(reservation.total)}</span>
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
                : reservation.total === 0
                  ? "Confirm free tickets"
                  : `Pay ${formatMoney(reservation.total)}`}
            </button>
          )}
          <p className="mt-3 text-center text-[11px] leading-relaxed text-neutral-500">
            {reservation.total === 0 ? "No payment needed." : "Secure payment by Stripe. You'll come back here when it's done."}
          </p>
        </aside>
      </div>
    </div>
  );
};

export default CheckoutPage;

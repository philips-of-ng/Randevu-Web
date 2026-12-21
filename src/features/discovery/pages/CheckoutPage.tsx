import React, { useState, useEffect, useMemo } from "react";
import { useSearchParams, useNavigate, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Clock,
  Calendar,
  MapPin,
  Lock,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { apiClient, ApiError } from "../../../lib/api-client";

interface ReservationData {
  id: string;
  eventId: string;
  tierId: string;
  quantity: number;
  expiresAt?: string;
  ttlSecondsRemaining?: number;
  eventTitle?: string;
  flyerUrl?: string;
  startDate?: string;
  locationLabel?: string;
  tierTitle?: string;
  unitPrice?: number;
  totalAmount?: number;
}

// Fallback only. The real hold comes from the reservation's expiresAt, and
// POST /orders/checkout extends it to ~36 minutes (returned as data.expiresAt).
const RESERVATION_DURATION_SECONDS = 5 * 60;

export const CheckoutPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const routerLocation = useLocation();
  const reservationId = searchParams.get("reservationId");

  const sessionId =
    searchParams.get("session_id") ||
    searchParams.get("reference") ||
    searchParams.get("trxref");
  const wasCanceled = searchParams.get("canceled") === "true";

  const navState =
    (routerLocation.state as {
      reservation?: any;
      event?: any;
    }) || {};

  const [reservation, setReservation] = useState<ReservationData | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(
    RESERVATION_DURATION_SECONDS,
  );
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [orderComplete, setOrderComplete] = useState<boolean>(false);
  // Paid, but the order couldn't be fulfilled (sold out / event cancelled): the API refunded it.
  const [paymentRefunded, setPaymentRefunded] = useState<boolean>(false);

  const normalizeReservation = (
    rawRes: any,
    rawEvent?: any,
    fallbackId?: string,
  ): ReservationData => {
    const data = rawRes?.data || rawRes || {};
    const firstItem = Array.isArray(data?.items) ? data.items[0] : undefined;
    const evt = rawEvent || data?.event || {};
    const tier = data?.tier || {};

    const quantity = Number(firstItem?.quantity ?? data?.quantity) || 1;

    const unitPrice =
      typeof firstItem?.unitPrice === "number"
        ? firstItem.unitPrice
        : typeof data?.unitPrice === "number"
          ? data.unitPrice
          : typeof data?.price === "number"
            ? data.price
            : typeof tier?.price === "number"
              ? tier.price
              : 0;

    const totalAmount =
      typeof data?.totalAmount === "number"
        ? data.totalAmount
        : typeof firstItem?.subtotal === "number"
          ? firstItem.subtotal
          : unitPrice * quantity;

    const city = evt?.city || evt?.location?.city;
    const street = evt?.venue || evt?.location?.streetAddress || evt?.address;
    const locationLabel =
      data?.locationLabel ||
      (city
        ? street
          ? `${city}, ${street}`
          : city
        : evt?.isVirtual || evt?.location?.isVirtual
          ? "Virtual Event"
          : "Venue TBA");

    return {
      id: data?.reservationId || data?.id || data?._id || fallbackId || "",
      eventId: data?.eventId || evt?.id || evt?._id || "",
      tierId:
        firstItem?.ticketTierId ||
        firstItem?.tierId ||
        data?.tierId ||
        tier?.id ||
        tier?._id ||
        "",
      quantity,
      expiresAt: data?.expiresAt || data?.lockExpiresAt,
      ttlSecondsRemaining:
        typeof data?.ttlSecondsRemaining === "number"
          ? data.ttlSecondsRemaining
          : undefined,
      eventTitle: data?.eventTitle || evt?.title || "Event Experience",
      flyerUrl: data?.flyerUrl || evt?.bannerUrl || evt?.flyerUrl,
      startDate:
        data?.startDate ||
        evt?.startDate ||
        evt?.schedule?.startDate ||
        evt?.date,
      locationLabel,
      tierTitle:
        firstItem?.name ||
        data?.tierTitle ||
        tier?.name ||
        tier?.title ||
        "Selected Tier",
      unitPrice,
      totalAmount,
    };
  };

  const computeRemainingSeconds = (item: ReservationData): number => {
    if (item.expiresAt) {
      const expiryMs = new Date(item.expiresAt).getTime();
      if (!Number.isNaN(expiryMs)) {
        return Math.max(0, Math.floor((expiryMs - Date.now()) / 1000));
      }
    }
    if (typeof item.ttlSecondsRemaining === "number") {
      return Math.max(0, Math.floor(item.ttlSecondsRemaining));
    }
    return RESERVATION_DURATION_SECONDS;
  };

  // Handle Stripe/gateway callback verification when ?session_id=... is in URL
  useEffect(() => {
    if (wasCanceled) {
      setCheckoutError(
        "Payment was canceled. Your hold is still active if time remains.",
      );
      return;
    }
    if (!sessionId) return;

    const verifyPayment = async () => {
      try {
        setIsSubmitting(true);
        setCheckoutError(null);
        await apiClient.post("/orders/verify", {
          reservationId,
          sessionId,
        });
        setOrderComplete(true);
        setTimeout(() => {
          navigate("/tickets", { replace: true });
        }, 1200);
      } catch (err: any) {
        console.error(
          "Stripe verification failed:",
          err?.response?.data || err,
        );
        // 409 = tickets sold out or the event was cancelled while paying.
        // The buyer was refunded automatically; the API message explains it.
        if (err instanceof ApiError && err.status === 409) {
          setPaymentRefunded(true);
        }
        setCheckoutError(
          err?.message ||
            "Payment verification failed. Please contact support if charged.",
        );
      } finally {
        setIsSubmitting(false);
        setIsLoading(false);
      }
    };

    verifyPayment();
  }, [sessionId, wasCanceled, reservationId, navigate]);

  // Load reservation & hydrate event metadata
  useEffect(() => {
    if (sessionId) return;

    if (!reservationId && !navState.reservation) {
      setLoadError("Missing reservation ID.");
      setIsLoading(false);
      return;
    }

    let cancelled = false;

    const loadReservationAndEvent = async () => {
      try {
        setIsLoading(true);
        setLoadError(null);

        let currentRes: any = navState.reservation || null;
        let currentEvent: any = navState.event || null;

        if (reservationId) {
          try {
            const res = await apiClient.get(`/reservations/${reservationId}`);
            const fetchedRes =
              res.data?.data || res.data?.reservation || res.data;
            if (fetchedRes && typeof fetchedRes === "object") {
              currentRes = { ...(currentRes || {}), ...fetchedRes };
            }
          } catch (resErr) {
            if (!currentRes) throw resErr;
          }
        }

        let normalized = normalizeReservation(
          currentRes,
          currentEvent,
          reservationId || undefined,
        );

        if (
          normalized.eventId &&
          (!currentEvent ||
            normalized.eventTitle === "Event Experience" ||
            !normalized.flyerUrl ||
            !normalized.startDate)
        ) {
          try {
            const evtResp = await apiClient.get(
              `/events/${normalized.eventId}`,
            );
            const fetchedEvt =
              evtResp.data?.event || evtResp.data?.data || evtResp.data;
            if (fetchedEvt) {
              currentEvent = fetchedEvt;
              normalized = normalizeReservation(
                currentRes,
                currentEvent,
                reservationId || undefined,
              );
            }
          } catch {
            // Keep existing normalized data if event hydration fails
          }
        }

        if (cancelled) return;
        setReservation(normalized);
        setSecondsLeft(computeRemainingSeconds(normalized));
      } catch (err: any) {
        if (cancelled) return;
        console.error(
          "Failed to fetch reservation:",
          err?.response?.data || err,
        );
        setLoadError(err?.message || "Reservation not found or expired.");
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    loadReservationAndEvent();

    return () => {
      cancelled = true;
    };
  }, [reservationId, sessionId]);

  // Countdown tick
  useEffect(() => {
    if (isLoading || loadError || orderComplete) return;

    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isLoading, loadError, orderComplete]);

  const isExpired =
    secondsLeft <= 0 && !isLoading && !loadError && !orderComplete;

  const formattedTimer = useMemo(() => {
    const mins = Math.floor(secondsLeft / 60);
    const secs = secondsLeft % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }, [secondsLeft]);

  const subtotal = useMemo(() => {
    if (!reservation) return 0;
    if (typeof reservation.totalAmount === "number") {
      return reservation.totalAmount;
    }
    return (reservation.unitPrice || 0) * reservation.quantity;
  }, [reservation]);

  const handleCompleteCheckout = async () => {
    if (!reservation || isExpired || isSubmitting) return;

    try {
      setIsSubmitting(true);
      setCheckoutError(null);

      const callbackUrl = `${window.location.origin}/checkout?reservationId=${reservation.id}`;
      const res = await apiClient.post("/orders/checkout", {
        reservationId: reservation.id,
        callbackUrl,
      });

      const payload = res.data?.data || res.data;

      // Checkout extends the hold for the life of the Stripe session (~36 min).
      if (payload?.expiresAt) {
        const extended = { ...reservation, expiresAt: payload.expiresAt };
        setReservation(extended);
        setSecondsLeft(computeRemainingSeconds(extended));
      }

      const redirectUrl = payload?.checkoutUrl || payload?.authorizationUrl;
      if (payload?.requiresPayment !== false && redirectUrl) {
        window.location.href = redirectUrl;
        return;
      }

      setOrderComplete(true);
      setTimeout(() => {
        navigate("/tickets", { replace: true });
      }, 1200);
    } catch (err: any) {
      console.error(
        "Checkout initialization failed:",
        err?.response?.data || err,
      );
      const data = err?.response?.data;
      const gatewayMsg =
        data?.errors?.meta?.nextStep ||
        data?.errors?.message ||
        err?.message ||
        "Could not initialize checkout.";
      setCheckoutError(gatewayMsg);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center text-xs font-semibold text-neutral-400">
        {sessionId ? "Verifying payment..." : "Locking your ticket hold..."}
      </div>
    );
  }

  if (orderComplete) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center space-y-3 px-4 text-center">
        <CheckCircle2 className="h-10 w-10 text-emerald-400" />
        <h2 className="text-xl font-black uppercase tracking-tight text-white">
          Tickets Confirmed
        </h2>
        <p className="text-xs text-neutral-400">
          Taking you to your tickets...
        </p>
      </div>
    );
  }

  if (checkoutError && !reservation) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center space-y-4 px-4 text-center">
        <AlertCircle className="h-7 w-7 text-rose-500" />
        {paymentRefunded && (
          <h2 className="text-lg font-black uppercase tracking-tight text-white">
            Payment Refunded
          </h2>
        )}
        <p className="text-sm font-bold text-rose-400 max-w-md">
          {checkoutError}
        </p>
        <button
          type="button"
          onClick={() => navigate("/events")}
          className="rounded-full bg-white px-5 py-2.5 text-xs font-bold text-black hover:bg-neutral-200 transition-colors cursor-pointer"
        >
          Back to Explore
        </button>
      </div>
    );
  }

  if (loadError || !reservation) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center space-y-4 px-4 text-center">
        <AlertCircle className="h-7 w-7 text-rose-500" />
        <p className="text-sm font-bold text-rose-400">
          {loadError || "Reservation unavailable."}
        </p>
        <button
          type="button"
          onClick={() => navigate("/events")}
          className="rounded-full bg-white px-5 py-2.5 text-xs font-bold text-black hover:bg-neutral-200 transition-colors cursor-pointer"
        >
          Back to Explore
        </button>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="max-w-4xl mx-auto px-4 py-8 pb-28 space-y-8 text-neutral-200"
    >
      {/* Top Bar: Back + Countdown */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={() =>
            reservation.eventId
              ? navigate(`/events/${reservation.eventId}`)
              : navigate("/events")
          }
          className="inline-flex items-center gap-2 rounded-xl border border-neutral-800 bg-neutral-900/60 px-3.5 py-2 text-xs font-semibold text-neutral-300 hover:border-neutral-700 hover:text-white transition-all cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Event</span>
        </button>

        <div
          className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-mono font-bold ${
            isExpired
              ? "border-rose-800/70 bg-rose-950/60 text-rose-400"
              : secondsLeft <= 60
                ? "border-amber-700/70 bg-amber-950/50 text-amber-300"
                : "border-neutral-800 bg-neutral-900/80 text-white"
          }`}
        >
          <Clock className="h-3.5 w-3.5" />
          <span>
            {isExpired ? "Hold Expired" : `Hold Expires in ${formattedTimer}`}
          </span>
        </div>
      </div>

      {/* Main Checkout Grid */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
        {/* Left: Event & Pass Summary */}
        <div className="md:col-span-7 rounded-3xl border border-neutral-800 bg-neutral-900/50 p-6 space-y-6">
          <div className="flex gap-4 items-center">
            <div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-neutral-800 bg-neutral-950">
              {reservation.flyerUrl ? (
                <img
                  src={reservation.flyerUrl}
                  alt={reservation.eventTitle}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-[10px] text-neutral-600">
                  No Flyer
                </div>
              )}
            </div>

            <div className="space-y-1 min-w-0">
              <h1 className="text-lg sm:text-xl font-black uppercase tracking-tight text-white truncate">
                {reservation.eventTitle}
              </h1>
              <div className="flex items-center gap-1.5 text-xs text-neutral-400">
                <Calendar className="h-3.5 w-3.5 text-rose-400 shrink-0" />
                <span className="truncate">
                  {reservation.startDate
                    ? new Date(reservation.startDate).toLocaleString("en-US", {
                        weekday: "short",
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })
                    : "Date TBA"}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-xs text-neutral-400">
                <MapPin className="h-3.5 w-3.5 text-neutral-500 shrink-0" />
                <span className="truncate">{reservation.locationLabel}</span>
              </div>
            </div>
          </div>

          <div className="border-t border-neutral-800/80 pt-5 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-neutral-400">Pass Tier</span>
              <span className="font-bold text-white">
                {reservation.tierTitle}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-neutral-400">Quantity</span>
              <span className="font-mono font-bold text-white">
                {reservation.quantity}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-neutral-400">Unit Price</span>
              <span className="font-mono font-semibold text-neutral-200">
                ${(reservation.unitPrice || 0).toFixed(2)}
              </span>
            </div>
          </div>
        </div>

        {/* Right: Total & Action Box */}
        <div className="md:col-span-5 rounded-3xl border border-neutral-800 bg-neutral-900/70 p-6 space-y-6">
          <h2 className="text-sm font-black uppercase tracking-wider text-white">
            Order Summary
          </h2>

          <div className="space-y-2.5 border-b border-neutral-800 pb-4 text-xs">
            <div className="flex items-center justify-between text-neutral-400">
              <span>Subtotal</span>
              <span className="font-mono text-white">
                ${subtotal.toFixed(2)}
              </span>
            </div>
            <div className="flex items-center justify-between text-neutral-400">
              <span>Fees</span>
              <span className="font-mono text-white">$0.00</span>
            </div>
          </div>

          <div className="flex items-baseline justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-neutral-400">
              Total
            </span>
            <span className="text-2xl font-mono font-extrabold text-white">
              ${subtotal.toFixed(2)}
            </span>
          </div>

          {checkoutError && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-rose-500/30 bg-rose-950/40 p-3.5 text-xs text-rose-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{checkoutError}</span>
            </div>
          )}

          {isExpired ? (
            <button
              type="button"
              onClick={() =>
                reservation.eventId
                  ? navigate(`/events/${reservation.eventId}`)
                  : navigate("/events")
              }
              className="w-full rounded-2xl bg-white py-3.5 text-xs font-extrabold uppercase tracking-wider text-black hover:bg-neutral-200 transition-colors cursor-pointer"
            >
              Re-select Tickets
            </button>
          ) : (
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleCompleteCheckout}
              className="w-full flex items-center justify-center gap-2 rounded-2xl bg-white py-3.5 text-xs font-extrabold uppercase tracking-wider text-black hover:bg-neutral-200 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>
                {isSubmitting ? "Processing..." : "Complete Reservation"}
              </span>
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
};

export default CheckoutPage;

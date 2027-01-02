import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { QRCodeSVG } from "qrcode.react";
import { AlertCircle, Check, ChevronLeft, ChevronRight, Gift, Mail, Receipt, RotateCcw, Send, ShieldCheck, Sun, UserPlus } from "lucide-react";
import TransferTicketModal from "@/features/launch/TransferTicketModal";
import RefundTicketModal from "@/features/launch/RefundTicketModal";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api-client";
import { money, printReceipt } from "@/lib/receipt";
import MapsMenu from "@/components/ui/MapsMenu";
import AppleWalletButton from "@/components/ui/AppleWalletButton";
import CalendarMenu from "@/features/discovery/components/ui/CalendarMenu";
import { appleWalletUrl, claimAccount, getAccessOrder, rememberGuestOrder, resendConfirmation, sendClaimCode, type AccessOrder } from "../api";

const STAMP: Record<string, string> = { USED: "Checked in", REFUNDED: "Refunded", CANCELLED: "Cancelled" };

const TicketPass: React.FC<{ data: AccessOrder; token: string }> = ({ data, token }) => {
  const [i, setI] = useState(0);
  const [sending, setSending] = useState(false);
  const [refunding, setRefunding] = useState(false);
  const queryClient = useQueryClient();
  const tickets = data.tickets;
  const total = tickets.length;
  // After a ticket is sent the list gets shorter; keep the index in range.
  useEffect(() => {
    if (i > 0 && i >= total) setI(Math.max(0, total - 1));
  }, [i, total]);
  const t = tickets[Math.min(i, Math.max(0, total - 1))];
  if (!t) return null;
  const stamp = STAMP[t.status];
  const start = data.event.startDate ? new Date(data.event.startDate) : null;
  const place = data.event.isVirtual ? "Online event" : [data.event.venue, data.event.city].filter(Boolean).join(", ") || "Venue TBA";

  return (
    <div>
      <motion.div
        key={t.id}
        initial={{ opacity: 0, y: 10, rotate: -0.6 }}
        animate={{ opacity: 1, y: 0, rotate: 0 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        className="relative mx-auto w-full max-w-sm overflow-hidden bg-[#f4efe6] text-black shadow-[0_40px_80px_-30px_rgba(0,0,0,0.9)]"
      >
        <div className="relative h-28 overflow-hidden">
          {data.event.bannerUrl && <img src={data.event.bannerUrl} alt="" className="h-full w-full object-cover" />}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-black/10" />
          <div className="absolute inset-x-5 bottom-3 text-white">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-white/70">{t.tierName}</p>
            <h2 className="mt-1 line-clamp-2 font-serif text-2xl leading-tight">{data.event.title}</h2>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4 px-5 pt-4 text-[12px]">
          <div>
            <p className="font-bold uppercase tracking-[0.16em] text-black/45">Date</p>
            <p className="mt-0.5 font-semibold">{start ? start.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" }) : "TBA"}</p>
          </div>
          <div>
            <p className="font-bold uppercase tracking-[0.16em] text-black/45">Time</p>
            <p className="mt-0.5 font-semibold">{start ? start.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }) : "TBA"}</p>
          </div>
          <div className="col-span-2">
            <p className="font-bold uppercase tracking-[0.16em] text-black/45">Venue</p>
            <p className="mt-0.5 font-semibold">{place}</p>
          </div>
        </div>
        <div className="relative mt-5 border-t-2 border-dashed border-black/20 px-5 pb-6 pt-6">
          <span aria-hidden="true" className="absolute -left-3 -top-3 h-6 w-6 rounded-full bg-[#0b0b0c]" />
          <span aria-hidden="true" className="absolute -right-3 -top-3 h-6 w-6 rounded-full bg-[#0b0b0c]" />
          <div className="relative mx-auto w-fit bg-white p-3">
            <QRCodeSVG value={t.qrPayload || t.ticketCode} size={208} level="M" className={stamp ? "opacity-25" : ""} />
            {stamp && (
              <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-12 whitespace-nowrap border-[3px] border-[#E8202A] bg-white/80 px-3 py-1 font-serif text-2xl uppercase text-[#E8202A]">
                {stamp}
              </span>
            )}
          </div>
          <div className="mt-4 text-center">
            <p className="font-mono text-lg font-bold tracking-[0.12em]">{t.ticketCode}</p>
            <p className="mt-1 text-[12px] text-black/60">
              {t.status === "VALID"
                ? "Show this at the door. Staff can also type the code."
                : t.status === "USED" && t.checkedInAt
                  ? `Checked in ${new Date(t.checkedInAt).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}`
                  : t.status === "REFUNDED" && t.refundedAt
                    ? `You refunded this ticket${typeof t.refundAmount === "number" ? ` (${money(t.refundAmount, data.order.currency.toUpperCase())} back to your card)` : ""}.`
                    : "This ticket can't be used."}
            </p>
            {t.status === "VALID" && t.canRefund && t.refundableUntil && (
              <p className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800">
                <ShieldCheck className="h-3 w-3" /> Refundable until{" "}
                {new Date(t.refundableUntil).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
              </p>
            )}
          </div>
        </div>
      </motion.div>

      <div className="mt-5 flex items-center justify-center gap-4 text-white">
        {total > 1 && (
          <button type="button" onClick={() => setI((x) => (x - 1 + total) % total)} aria-label="Previous ticket" className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white/10 hover:bg-white/20">
            <ChevronLeft className="h-5 w-5" />
          </button>
        )}
        <p className="text-[13px] font-semibold tabular-nums text-neutral-300">{total > 1 ? `Ticket ${i + 1} of ${total}` : "1 ticket"}</p>
        {total > 1 && (
          <button type="button" onClick={() => setI((x) => (x + 1) % total)} aria-label="Next ticket" className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white/10 hover:bg-white/20">
            <ChevronRight className="h-5 w-5" />
          </button>
        )}
      </div>
      {t.status === "VALID" && (
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <AppleWalletButton href={appleWalletUrl({ accessToken: token, ticketId: t.id })} />
          {data.canTransfer && (
            <button
              type="button"
              onClick={() => setSending(true)}
              className="inline-flex cursor-pointer items-center gap-2 border border-white/15 bg-white/5 px-4 py-2.5 text-[12px] font-bold uppercase tracking-[0.12em] text-white transition hover:border-white/40"
            >
              <Send className="h-3.5 w-3.5" /> Send to a friend
            </button>
          )}
          {t.canRefund && !data.order.received && (
            <button
              type="button"
              onClick={() => setRefunding(true)}
              className="inline-flex cursor-pointer items-center gap-2 border border-white/15 bg-white/5 px-4 py-2.5 text-[12px] font-bold uppercase tracking-[0.12em] text-white transition hover:border-white/40"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Refund ticket
            </button>
          )}
        </div>
      )}
      <RefundTicketModal
        open={refunding}
        onClose={() => setRefunding(false)}
        onDone={() => queryClient.invalidateQueries({ queryKey: ["access-order", token] })}
        ticket={t}
        eventTitle={data.event.title}
        accessToken={token}
        useLink
      />
      <TransferTicketModal
        open={sending}
        onClose={() => setSending(false)}
        onDone={(to) => {
          if (data.order.received) {
            // A ticket link stops working once its ticket moves on; show that here instead of an error.
            queryClient.setQueryData<AccessOrder>(["access-order", token], {
              ...data,
              tickets: [],
              canTransfer: false,
              transferred: [{ id: t.id, tierName: t.tierName, to }],
            });
          } else {
            queryClient.invalidateQueries({ queryKey: ["access-order", token] });
          }
        }}
        ticket={t}
        eventTitle={data.event.title}
        accessToken={token}
        useLink
      />
      <p className="mt-3 flex items-center justify-center gap-1.5 text-[12px] text-neutral-500">
        <Sun className="h-3.5 w-3.5" /> Turn your screen brightness up for faster scanning
      </p>
    </div>
  );
};

/**
 * Optional account from a guest order. The buyer confirms the email with a code first, so a
 * ticket bought with someone else's address can't be used to open an account in their name.
 */
const ClaimAccount: React.FC<{ token: string; email: string }> = ({ token, email }) => {
  const { setAuthSession } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState<"closed" | "code">("closed");
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [sentAt, setSentAt] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const sendCode = async () => {
    if (!email) {
      setError("This order has no email address. Sign up from the home page instead.");
      return;
    }
    try {
      setBusy(true);
      setError(null);
      await sendClaimCode(email);
      setSentAt(Date.now());
      setStep("code");
    } catch (err) {
      setError(err instanceof Error ? err.message : "We couldn't send the code. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(otp.trim())) {
      setError("Enter the 6-digit code from your email.");
      return;
    }
    if (password.length < 8) {
      setError("Use at least 8 characters for your password.");
      return;
    }
    try {
      setBusy(true);
      setError(null);
      const { token: session, user } = await claimAccount({ token, otp: otp.trim(), password });
      if (!session || !user) throw new Error("Your account was created. Sign in with your email to continue.");
      setAuthSession(session, user);
      navigate("/tickets", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "That didn't work. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="border border-white/10 bg-white/[0.03] p-6">
      <div className="flex items-start gap-4">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10">
          <UserPlus className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-serif text-2xl text-white">Keep your tickets in one place</h2>
          <p className="mt-1 text-[13px] leading-relaxed text-neutral-400">
            Optional. Add a password and these tickets, and any you buy later with {email || "this email"}, stay in your Randévu account. You can also message hosts and save events.
          </p>
          {step === "code" ? (
            <form onSubmit={submit} noValidate className="mt-4 space-y-3">
              <p className="text-[13px] text-neutral-300">
                We sent a 6-digit code to <strong className="text-white">{email}</strong>.
              </p>
              <input type="email" value={email} readOnly autoComplete="username" className="sr-only" aria-hidden="true" tabIndex={-1} />
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500">Code</span>
                  <input
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    autoFocus
                    className="mt-1.5 w-full border border-white/15 bg-white/[0.04] px-3 py-2.5 font-mono text-[16px] tracking-[0.3em] text-white outline-none focus:border-white"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500">Choose a password</span>
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    maxLength={100}
                    className="mt-1.5 w-full border border-white/15 bg-white/[0.04] px-3 py-2.5 text-[15px] text-white outline-none focus:border-white"
                  />
                </label>
              </div>
              {error && (
                <p role="alert" className="text-[13px] text-[#ff4d55]">
                  {error}{" "}
                  {/already has an account|log in/i.test(error) && (
                    <Link to="/login" className="font-semibold text-white underline underline-offset-4">
                      Sign in
                    </Link>
                  )}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-4">
                <button type="submit" disabled={busy} className="cursor-pointer bg-white px-5 py-3 text-[13px] font-bold text-black transition hover:bg-[#E8202A] hover:text-white disabled:opacity-50">
                  {busy ? "Creating…" : "Create my account"}
                </button>
                <button
                  type="button"
                  onClick={sendCode}
                  disabled={busy || (sentAt !== null && Date.now() - sentAt < 30_000)}
                  className="cursor-pointer text-[12px] font-semibold text-neutral-400 underline-offset-4 hover:text-white hover:underline disabled:cursor-default disabled:opacity-50 disabled:no-underline"
                >
                  Send a new code
                </button>
              </div>
            </form>
          ) : (
            <>
              {error && (
                <p role="alert" className="mt-3 text-[13px] text-[#ff4d55]">
                  {error}
                </p>
              )}
              <button
                type="button"
                onClick={sendCode}
                disabled={busy}
                className="mt-4 cursor-pointer border border-white/20 px-5 py-2.5 text-[13px] font-bold text-white transition hover:border-white disabled:opacity-60"
              >
                {busy ? "Sending code…" : "Create an account"}
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  );
};

export const GuestTicketsPage: React.FC = () => {
  const { token = "" } = useParams<{ token: string }>();
  const { user } = useAuth();
  const [resend, setResend] = useState<"idle" | "busy" | "done" | "error">("idle");

  const { data, isLoading, error } = useQuery({
    queryKey: ["access-order", token],
    enabled: Boolean(token),
    retry: (n, err) => !(err instanceof ApiError && (err.status === 404 || err.status === 401 || err.status === 403)) && n < 2,
    queryFn: () => getAccessOrder(token),
    refetchInterval: (q) => (q.state.data && !q.state.data.tickets.length && q.state.data.transferred.length ? false : 60_000),
  });

  // Remember this order on the device so "Find my tickets" can offer it again.
  useEffect(() => {
    if (data?.event?.title) rememberGuestOrder({ token, eventTitle: data.event.title, startDate: data.event.startDate });
  }, [data?.event?.title, data?.event?.startDate, token]);

  const receipt = useMemo(
    () =>
      data && {
        id: data.order.id,
        createdAt: data.order.createdAt || new Date().toISOString(),
        total: data.order.totalAmount,
        currency: String(data.order.currency || "USD").toUpperCase(),
        refunded: data.tickets.length > 0 && data.tickets.every((t) => t.status === "REFUNDED"),
        lines: data.order.items.map((it) => ({ name: it.tier, quantity: it.quantity, unitPrice: it.unitPrice, subtotal: it.subtotal })),
        serviceFee: data.order.platformFee,
        event: { id: data.event.id, title: data.event.title, venue: data.event.venue, city: data.event.city, startDate: data.event.startDate },
      },
    [data],
  );

  if (isLoading) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-4">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-white" />
        <p className="mt-4 text-[13px] text-neutral-400">Opening your tickets…</p>
      </div>
    );
  }

  if (!data) {
    const notFound = error instanceof ApiError && (error.status === 404 || error.status === 401 || error.status === 403);
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-4 text-center">
        <AlertCircle className="h-8 w-8 text-[#ff4d55]" />
        <h1 className="mt-4 font-serif text-4xl text-white">{notFound ? "This link isn't working" : "Your tickets didn't load"}</h1>
        <p className="mt-3 text-sm leading-relaxed text-neutral-400">
          {notFound
            ? "The link may be incomplete or out of date. We can email you a fresh one."
            : "Check your connection and try again in a moment."}
        </p>
        <Link to="/tickets/find" className="mt-6 bg-white px-5 py-3 text-[13px] font-bold text-black transition hover:bg-[#E8202A] hover:text-white">
          Email me my tickets
        </Link>
      </div>
    );
  }

  const start = data.event.startDate ? new Date(data.event.startDate) : null;
  const end = data.event.endDate ? new Date(data.event.endDate) : null;
  const mapsQuery = [data.event.venue, data.event.address, data.event.city].filter(Boolean).join(", ");
  const pending = data.order.status === "PENDING";
  const received = Boolean(data.order.received);
  const allSent = data.tickets.length === 0 && data.transferred.length > 0;

  const onResend = async () => {
    try {
      setResend("busy");
      await resendConfirmation(token);
      setResend("done");
    } catch {
      setResend("error");
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 pb-20 pt-8 sm:px-6">
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#E8202A]">
          <Check className="h-5 w-5 text-white" strokeWidth={2.5} />
        </span>
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-400">
          {pending ? "Payment processing" : received ? "A ticket for you" : "Purchase confirmed"}
        </p>
      </motion.div>
      <h1 className="mt-4 font-serif text-5xl leading-[0.95] text-white sm:text-6xl">
        {data.order.buyer.fullName ? `You're in, ${data.order.buyer.fullName.split(" ")[0]}.` : "You're in."}
      </h1>
      <p className="mt-3 max-w-xl text-[14px] leading-relaxed text-neutral-400">
        {allSent
          ? "You passed these tickets on. The new holders have their own QR codes, so the ones that were here no longer work."
          : pending
          ? "We're confirming your payment. Your tickets appear here as soon as it clears; this page refreshes on its own."
          : received
          ? `This ticket was passed to you and it's yours now. Keep this link or the email we sent to ${data.order.buyer.email || "you"}; it opens your ticket any time.`
          : `We sent your tickets and receipt to ${data.order.buyer.email || "your email"}. Bookmark this page or keep the email; this link opens your tickets any time, no app or account needed.`}
      </p>

      <div className="mt-10 grid items-start gap-10 md:grid-cols-[minmax(0,400px)_1fr]">
        <div>
          {data.tickets.length ? (
            <TicketPass data={data} token={token} />
          ) : allSent ? null : (
            <p className="border border-dashed border-white/15 p-6 text-sm text-neutral-400">Tickets are on their way.</p>
          )}
          {data.transferred.length > 0 && (
            <section className={`${data.tickets.length ? "mt-8" : ""} border border-white/10 bg-white/[0.03] p-5`}>
              <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500">
                <Gift className="h-3.5 w-3.5" /> Passed on
              </p>
              <ul className="mt-3 divide-y divide-white/10 text-[13px]">
                {data.transferred.map((x) => (
                  <li key={x.id} className="flex items-center justify-between gap-3 py-2.5">
                    <span className="text-neutral-300">{x.tierName}</span>
                    <span className="truncate text-right text-neutral-500">to {x.to}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <div className="space-y-6">
          <section className="border border-white/10 bg-white/[0.03] p-6">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500">Event</p>
            <Link to={data.event.id ? `/events/${encodeURIComponent(data.event.id)}` : "/events"} className="mt-2 block font-serif text-3xl leading-tight text-white hover:underline">
              {data.event.title}
            </Link>
            <p className="mt-2 text-[14px] text-neutral-300">
              {start ? start.toLocaleString(undefined, { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" }) : "Date to be announced"}
            </p>
            <p className="text-[14px] text-neutral-400">{data.event.isVirtual ? "Online event" : mapsQuery || "Venue to be announced"}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {start && (
                <CalendarMenu
                  id={data.event.id || data.order.id}
                  title={data.event.title}
                  start={start}
                  end={end}
                  location={data.event.isVirtual ? "Online" : mapsQuery}
                  url={data.event.id ? `${window.location.origin}/events/${data.event.id}` : undefined}
                />
              )}
              {!data.event.isVirtual && mapsQuery && (
                <MapsMenu place={{ query: mapsQuery, lat: data.event.latitude, lng: data.event.longitude }} mode="directions" />
              )}
            </div>
          </section>

          {!received && (
          <section className="border border-white/10 bg-white/[0.03] p-6">
            <div className="flex items-center justify-between gap-3">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500">Receipt</p>
              {receipt && (
                <button
                  type="button"
                  onClick={() => printReceipt(receipt, { name: data.order.buyer.fullName, email: data.order.buyer.email })}
                  className="inline-flex cursor-pointer items-center gap-1.5 text-[12px] font-semibold text-neutral-300 hover:text-white"
                >
                  <Receipt className="h-3.5 w-3.5" /> Print or save PDF
                </button>
              )}
            </div>
            <ul className="mt-3 space-y-2 border-b border-white/10 pb-3 text-[13px]">
              {data.order.items.map((it, n) => (
                <li key={`${it.tier}-${n}`} className="flex justify-between gap-3 text-neutral-300">
                  <span>
                    {it.quantity} × {it.tier}
                  </span>
                  <span className="tabular-nums text-white">{money(it.subtotal, data.order.currency.toUpperCase())}</span>
                </li>
              ))}
              {(data.order.platformFee ?? 0) > 0 && (
                <li className="flex justify-between gap-3 text-neutral-300">
                  <span>Service fee</span>
                  <span className="tabular-nums text-white">{money(data.order.platformFee ?? 0, data.order.currency.toUpperCase())}</span>
                </li>
              )}
              {data.order.protectionFee > 0 && (
                <li className="flex justify-between gap-3 text-neutral-300">
                  <span>Refundable ticket</span>
                  <span className="tabular-nums text-white">{money(data.order.protectionFee, data.order.currency.toUpperCase())}</span>
                </li>
              )}
            </ul>
            <div className="mt-3 flex items-baseline justify-between">
              <span className="text-[13px] text-neutral-400">Total paid</span>
              <span className="font-serif text-3xl text-white">
                {data.order.totalAmount > 0 ? money(data.order.totalAmount, data.order.currency.toUpperCase()) : "Free"}
              </span>
            </div>
            <p className="mt-2 text-[12px] text-neutral-500">
              Order {data.order.id.slice(0, 8).toUpperCase()}
              {data.order.createdAt ? ` · ${new Date(data.order.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}` : ""}
            </p>
          </section>
          )}

          <section className="flex flex-wrap items-center gap-3 text-[13px]">
            <button
              type="button"
              onClick={onResend}
              disabled={resend === "busy" || resend === "done"}
              className="inline-flex cursor-pointer items-center gap-2 border border-white/15 px-4 py-2.5 font-semibold text-white transition hover:border-white disabled:cursor-default disabled:opacity-70"
            >
              {resend === "done" ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Mail className="h-3.5 w-3.5" />}
              {resend === "busy" ? "Sending…" : resend === "done" ? "Email sent" : received ? "Email me this ticket again" : "Email me these tickets again"}
            </button>
            {resend === "error" && <span className="text-[#ff4d55]">That didn't send. Try again in a minute.</span>}
            <Link to="/help/contact" state={{ orderId: data.order.id, category: "MISSING_TICKET" }} className="font-semibold text-neutral-400 underline-offset-4 hover:text-white hover:underline">
              Need help with this order?
            </Link>
          </section>

          {!user && !data.hasAccount && !allSent && <ClaimAccount token={token} email={data.order.buyer.email} />}
          {!user && data.hasAccount && (
            <p className="text-[13px] text-neutral-400">
              This email has a Randévu account.{" "}
              <Link to="/login" className="font-semibold text-white underline underline-offset-4">
                Sign in
              </Link>{" "}
              to see these tickets with the rest of yours.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export default GuestTicketsPage;

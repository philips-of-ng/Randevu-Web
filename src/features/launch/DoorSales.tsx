import React, { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { QRCodeCanvas } from "qrcode.react";
import { CheckCircle2, Clock, Loader2, Minus, Plus, ScanLine, Smartphone, Store, XCircle } from "lucide-react";
import { Modal, FormError, fieldInput, fieldLabel, primaryButton, ghostButton } from "@/components/ui/Modal";
import { cancelDoorSale, getDoorSale, listDoorSales, startDoorSale, type DoorSale, type DoorSaleStart } from "./api";

export type DoorTier = { id: string; title: string; price: number; available: number };

const money = (n: number, currency = "USD") =>
  new Intl.NumberFormat(undefined, { style: "currency", currency: currency.toUpperCase(), minimumFractionDigits: n % 1 ? 2 : 0 }).format(n);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX_PER_SALE = 10;

type Stage = { kind: "pick" } | { kind: "pay"; sale: DoorSaleStart } | { kind: "paid"; sale: DoorSale | DoorSaleStart; buyer: string } | { kind: "failed"; why: string };

/**
 * Selling at the door from the host's phone or laptop. The host picks tickets and types the
 * buyer's name and email; the screen shows a QR code, the buyer scans it and pays with Apple
 * Pay, Google Pay or a card on their own phone, and the tickets arrive by email already checked in.
 */
export const DoorSaleModal: React.FC<{ open: boolean; onClose: () => void; eventId: string; tiers: DoorTier[] }> = ({ open, onClose, eventId, tiers }) => {
  const [qty, setQty] = useState<Record<string, number>>({});
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [stage, setStage] = useState<Stage>({ kind: "pick" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const polling = useRef<number | null>(null);

  const reset = () => {
    setQty({});
    setName("");
    setEmail("");
    setStage({ kind: "pick" });
    setError(null);
  };
  useEffect(() => {
    if (open) reset();
  }, [open]);

  const sellable = tiers.filter((t) => t.available > 0);
  const count = Object.values(qty).reduce((a, b) => a + b, 0);
  const estimate = tiers.reduce((sum, t) => sum + (qty[t.id] || 0) * t.price, 0);
  const valid = count > 0 && name.trim().length >= 2 && EMAIL.test(email.trim());

  const bump = (t: DoorTier, d: number) =>
    setQty((q) => {
      const next = Math.max(0, Math.min((q[t.id] || 0) + d, t.available, MAX_PER_SALE - (count - (q[t.id] || 0))));
      return { ...q, [t.id]: next };
    });

  const start = async () => {
    setBusy(true);
    setError(null);
    try {
      const items = Object.entries(qty)
        .filter(([, n]) => n > 0)
        .map(([ticketTierId, quantity]) => ({ ticketTierId, quantity }));
      const sale = await startDoorSale(eventId, { items, buyer: { fullName: name.trim(), email: email.trim().toLowerCase() } });
      if (sale.status === "PAID" || !sale.requiresPayment) setStage({ kind: "paid", sale, buyer: name.trim() });
      else setStage({ kind: "pay", sale });
      queryClient.invalidateQueries({ queryKey: ["door-sales", eventId] });
    } catch (err) {
      setError((err as Error)?.message || "We couldn't start this sale. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  // While the buyer pays, check every 4 seconds (Stripe confirms in a few seconds).
  const payingId = stage.kind === "pay" ? stage.sale.orderId : null;
  useEffect(() => {
    if (!payingId) return;
    let stop = false;
    const tick = async () => {
      try {
        const s = await getDoorSale(payingId);
        if (stop) return;
        if (s.status === "PAID") {
          setStage({ kind: "paid", sale: s, buyer: s.buyer?.fullName || name.trim() });
          queryClient.invalidateQueries({ queryKey: ["door-sales", eventId] });
          return;
        }
        if (s.status === "CANCELLED" || s.status === "EXPIRED") {
          setStage({ kind: "failed", why: s.status === "EXPIRED" ? "The payment page timed out before the buyer paid." : "This sale was cancelled." });
          queryClient.invalidateQueries({ queryKey: ["door-sales", eventId] });
          return;
        }
      } catch {
        /* a dropped request just waits for the next check */
      }
      if (!stop) polling.current = window.setTimeout(tick, 4000);
    };
    polling.current = window.setTimeout(tick, 3000);
    return () => {
      stop = true;
      if (polling.current) window.clearTimeout(polling.current);
    };
  }, [payingId, eventId, name, queryClient]);

  const cancel = async () => {
    if (stage.kind !== "pay") return;
    setBusy(true);
    try {
      await cancelDoorSale(stage.sale.orderId);
      setStage({ kind: "failed", why: "Sale cancelled. The tickets went back on sale." });
      queryClient.invalidateQueries({ queryKey: ["door-sales", eventId] });
    } catch (err) {
      setError((err as Error)?.message || "We couldn't cancel this sale.");
    } finally {
      setBusy(false);
    }
  };

  const closeSafely = () => {
    if (stage.kind === "pay" && !window.confirm("The buyer hasn't paid yet. Close anyway? You can still see this sale in the door sales list.")) return;
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={closeSafely}
      busy={busy}
      title={stage.kind === "pay" ? "Scan to pay" : stage.kind === "paid" ? "Paid" : stage.kind === "failed" ? "Not paid" : "Sell at the door"}
      subtitle={
        stage.kind === "pick"
          ? "Pick the tickets, add the buyer's details, then show them the QR code to pay on their phone."
          : stage.kind === "pay"
            ? "Ask the buyer to point their phone camera at this code and pay. This screen updates by itself."
            : undefined
      }
    >
      {stage.kind === "pick" && (
        <div className="mt-6">
          {sellable.length === 0 ? (
            <p className="border border-dashed border-white/10 p-6 text-center text-[13px] text-neutral-500">Every ticket type is sold out.</p>
          ) : (
            <ul className="divide-y divide-white/10 border border-white/10">
              {sellable.map((t) => (
                <li key={t.id} className="flex items-center gap-4 p-4">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-semibold text-white">{t.title}</p>
                    <p className="text-[12px] text-neutral-500">
                      {t.price > 0 ? money(t.price) : "Free"} · {t.available.toLocaleString()} left
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label={`One fewer ${t.title}`}
                      disabled={!qty[t.id]}
                      onClick={() => bump(t, -1)}
                      className="flex h-9 w-9 cursor-pointer items-center justify-center border border-white/15 text-white disabled:cursor-not-allowed disabled:opacity-30"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="w-8 text-center text-[15px] font-bold tabular-nums text-white" aria-live="polite">
                      {qty[t.id] || 0}
                    </span>
                    <button
                      type="button"
                      aria-label={`One more ${t.title}`}
                      disabled={(qty[t.id] || 0) >= t.available || count >= MAX_PER_SALE}
                      onClick={() => bump(t, 1)}
                      className="flex h-9 w-9 cursor-pointer items-center justify-center border border-white/15 text-white disabled:cursor-not-allowed disabled:opacity-30"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className={fieldLabel}>Buyer's name</span>
              <input value={name} maxLength={100} onChange={(e) => setName(e.target.value)} autoComplete="off" className={`${fieldInput} mt-2`} />
            </label>
            <label className="block">
              <span className={fieldLabel}>Buyer's email</span>
              <input
                type="email"
                inputMode="email"
                autoComplete="off"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Where the tickets go"
                className={`${fieldInput} mt-2`}
              />
            </label>
          </div>
          <div className="mt-4 flex items-baseline justify-between text-[13px]">
            <span className="text-neutral-400">
              {count} {count === 1 ? "ticket" : "tickets"}
              {estimate > 0 ? " · plus the service fee" : ""}
            </span>
            <span className="font-serif text-2xl text-white">{count ? (estimate > 0 ? money(estimate) : "Free") : "—"}</span>
          </div>
          <FormError text={error} />
          <button type="button" disabled={!valid || busy} onClick={start} className={`${primaryButton} mt-6 w-full`}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {estimate > 0 ? "Show payment code" : "Issue tickets"}
          </button>
        </div>
      )}

      {stage.kind === "pay" && stage.sale.checkoutUrl && (
        <div className="mt-6 text-center">
          <div className="mx-auto w-fit bg-white p-4">
            <QRCodeCanvas value={stage.sale.checkoutUrl} size={232} level="M" marginSize={0} />
          </div>
          <p className="mt-5 font-serif text-4xl text-white">{money(stage.sale.totalAmount, stage.sale.currency)}</p>
          <p className="mt-1 text-[12px] text-neutral-500">
            Tickets {money(stage.sale.ticketSubtotal, stage.sale.currency)} + service fee {money(stage.sale.platformFee, stage.sale.currency)}
          </p>
          <p className="mt-5 inline-flex items-center gap-2 text-[13px] text-neutral-300">
            <Loader2 className="h-4 w-4 animate-spin text-[#E8202A]" /> Waiting for payment…
          </p>
          <p className="mt-2 flex items-center justify-center gap-1.5 text-[12px] text-neutral-500">
            <Smartphone className="h-3.5 w-3.5" /> Their phone can pay with Apple Pay, Google Pay or a card.
          </p>
          <FormError text={error} />
          <div className="mt-6 grid grid-cols-2 gap-3">
            <button type="button" disabled={busy} onClick={cancel} className={ghostButton}>
              Cancel sale
            </button>
            <a href={stage.sale.checkoutUrl} target="_blank" rel="noopener noreferrer" className={ghostButton}>
              Pay on this device
            </a>
          </div>
        </div>
      )}

      {stage.kind === "paid" && (
        <div className="mt-6 text-center">
          <CheckCircle2 className="mx-auto h-16 w-16 text-emerald-400" strokeWidth={1.5} />
          <p className="mt-4 font-serif text-3xl text-white">{stage.buyer} is in</p>
          <p className="mt-2 text-[14px] text-neutral-400">
            Their tickets are checked in and on the way to their email. No need to scan them.
          </p>
          <div className="mt-6 grid grid-cols-2 gap-3">
            <button type="button" onClick={onClose} className={ghostButton}>
              Done
            </button>
            <button type="button" onClick={reset} className={primaryButton}>
              Next sale
            </button>
          </div>
        </div>
      )}

      {stage.kind === "failed" && (
        <div className="mt-6 text-center">
          <XCircle className="mx-auto h-14 w-14 text-neutral-500" strokeWidth={1.5} />
          <p className="mt-4 text-[14px] text-neutral-300">{stage.why}</p>
          <div className="mt-6 grid grid-cols-2 gap-3">
            <button type="button" onClick={onClose} className={ghostButton}>
              Close
            </button>
            <button type="button" onClick={reset} className={primaryButton}>
              Start again
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
};

const STATUS: Record<string, { label: string; cls: string; icon: React.ReactNode }> = {
  PAID: { label: "Paid", cls: "text-emerald-400", icon: <CheckCircle2 className="h-3.5 w-3.5" /> },
  PENDING: { label: "Waiting", cls: "text-amber-300", icon: <Clock className="h-3.5 w-3.5" /> },
  CANCELLED: { label: "Cancelled", cls: "text-neutral-500", icon: <XCircle className="h-3.5 w-3.5" /> },
  EXPIRED: { label: "Timed out", cls: "text-neutral-500", icon: <XCircle className="h-3.5 w-3.5" /> },
};

/** The event page's door sales block: the Sell button, tonight's totals and the latest sales. */
export const DoorSalesSection: React.FC<{ eventId: string; tiers: DoorTier[]; canSell: boolean; onSold?: () => void }> = ({ eventId, tiers, canSell, onSold }) => {
  const [open, setOpen] = useState(false);
  const { data, isLoading } = useQuery({ queryKey: ["door-sales", eventId], queryFn: () => listDoorSales(eventId), staleTime: 15_000 });
  const sales = data?.sales || [];
  const totals = data?.totals;
  const paidBefore = useRef<number | null>(null);
  useEffect(() => {
    if (totals == null) return;
    if (paidBefore.current !== null && totals.paidSales > paidBefore.current) onSold?.();
    paidBefore.current = totals.paidSales;
  }, [totals, onSold]);
  const currency = useMemo(() => sales[0]?.currency || "USD", [sales]);

  return (
    <section>
      <div className="mb-4 flex items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500">At the door</p>
          <h2 className="mt-1 font-serif text-3xl leading-none text-white">Door sales</h2>
        </div>
        {canSell && (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex items-center gap-2 bg-white px-4 py-2.5 text-[13px] font-bold text-black transition-colors hover:bg-[#E8202A] hover:text-white"
          >
            <Store className="h-4 w-4" />
            Sell a ticket
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="h-24 animate-pulse border border-white/10 bg-white/[0.02]" />
      ) : sales.length === 0 ? (
        <div className="flex flex-col items-start gap-2 border border-dashed border-white/10 px-5 py-6 text-[13px] text-neutral-400 sm:flex-row sm:items-center sm:gap-4">
          <ScanLine className="h-5 w-5 shrink-0 text-neutral-600" />
          <p>
            {canSell
              ? "Sell tickets to walk-ins: they scan a code on your screen and pay on their own phone. Their ticket is checked in straight away."
              : "Door sales open while the event is live."}
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-px border border-white/10 bg-white/10">
            {[
              { k: "Paid sales", v: totals?.paidSales.toLocaleString() ?? "0" },
              { k: "Tickets", v: totals?.tickets.toLocaleString() ?? "0" },
              { k: "Your share", v: money(totals?.ticketRevenue ?? 0, currency) },
            ].map((s) => (
              <div key={s.k} className="bg-[#0b0b0c] p-4">
                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500">{s.k}</p>
                <p className="mt-2 font-serif text-2xl tabular-nums text-white">{s.v}</p>
              </div>
            ))}
          </div>
          <ul className="mt-3 divide-y divide-white/[0.06] border border-white/10">
            {sales.slice(0, 8).map((s) => {
              const st = STATUS[s.status] || STATUS.PENDING;
              return (
                <li key={s.orderId} className="flex items-center gap-4 px-4 py-3 text-[13px]">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-white">{s.buyer?.fullName || "Buyer"}</p>
                    <p className="truncate text-[12px] text-neutral-500">
                      {s.items.map((i) => `${i.quantity} × ${i.tier}`).join(", ")}
                      {s.soldBy ? ` · sold by ${s.soldBy}` : ""}
                    </p>
                  </div>
                  <span className={`inline-flex shrink-0 items-center gap-1 text-[12px] font-semibold ${st.cls}`}>
                    {st.icon}
                    {st.label}
                  </span>
                  <span className="w-20 shrink-0 text-right tabular-nums text-neutral-300">
                    {s.totalAmount > 0 ? money(s.totalAmount, s.currency) : "Free"}
                  </span>
                </li>
              );
            })}
          </ul>
        </>
      )}
      <DoorSaleModal open={open} onClose={() => setOpen(false)} eventId={eventId} tiers={tiers} />
    </section>
  );
};

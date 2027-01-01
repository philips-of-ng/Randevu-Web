import React, { useEffect, useState } from "react";
import { ArrowDown, CalendarClock, Loader2, Plus, Ticket, Trash2 } from "lucide-react";
import { Modal, FormError, fieldInput, fieldLabel, primaryButton, ghostButton } from "@/components/ui/Modal";
import { setPricePhases, type PricePhaseInput } from "./api";

export type TierPhase = { id?: string; label: string; price: number; endsAt: string | null; endsAfterSold: number | null; ended?: boolean };

type Row = { key: string; label: string; price: string; endKind: "date" | "sold"; endsAt: string; endsAfterSold: string; ended?: boolean };

const SUGGESTED = ["Early bird", "Second release", "Third release", "Late", "Last call"];

const toLocalInput = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

const money = (n: number) => `$${n.toLocaleString(undefined, { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
let seq = 0;
const newKey = () => `p${++seq}`;

/**
 * Early bird and timed prices for one ticket type. Each price runs until a date or until a
 * number of tickets (counted across the whole ticket type) have sold; then the next one starts,
 * and the regular price applies after the last.
 */
export const PricePhasesModal: React.FC<{
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  eventId: string;
  tier: { id: string; title: string; regularPrice: number; quantity: number; sold: number; salesStart?: string; salesEnd?: string; phases: TierPhase[] };
}> = ({ open, onClose, onSaved, eventId, tier }) => {
  const [rows, setRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setRows(
      tier.phases.map((p) => ({
        key: newKey(),
        label: p.label,
        price: String(p.price),
        endKind: p.endsAfterSold ? "sold" : "date",
        endsAt: toLocalInput(p.endsAt),
        endsAfterSold: p.endsAfterSold ? String(p.endsAfterSold) : "",
        ended: p.ended,
      })),
    );
    // Only when it opens, or for another ticket type: a parent re-render must not wipe edits.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, tier.id]);

  const update = (key: string, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const add = () =>
    setRows((rs) => {
      const lastCap = [...rs].reverse().find((r) => r.endKind === "sold" && r.endsAfterSold)?.endsAfterSold;
      const next = lastCap ? Math.min(tier.quantity - 1, Number(lastCap) + Math.max(1, Math.round(tier.quantity / 5))) : Math.max(1, Math.round(tier.quantity / 5));
      return [
        ...rs,
        {
          key: newKey(),
          label: SUGGESTED[rs.length] || `Price ${rs.length + 1}`,
          price: "",
          endKind: "sold",
          endsAt: "",
          endsAfterSold: String(next),
        },
      ];
    });

  const validate = (): PricePhaseInput[] | string => {
    const out: PricePhaseInput[] = [];
    let lastCap = 0;
    let lastDate = 0;
    const start = tier.salesStart ? new Date(tier.salesStart).getTime() : -Infinity;
    const end = tier.salesEnd ? new Date(tier.salesEnd).getTime() : Infinity;
    for (const r of rows) {
      const name = r.label.trim() || "This price";
      if (!r.label.trim()) return "Give each price a name, like Early bird.";
      const price = Number(r.price);
      if (r.price.trim() === "" || !Number.isFinite(price) || price < 0) return `Enter a price for "${name}".`;
      if (Math.round(price * 100) !== price * 100 && Math.abs(Math.round(price * 100) - price * 100) > 1e-6) return `"${name}" can have at most 2 decimal places.`;
      if (r.endKind === "date") {
        const t = new Date(r.endsAt).getTime();
        if (!r.endsAt || Number.isNaN(t)) return `Pick when "${name}" ends.`;
        if (t <= start || t > end) return `"${name}" must end while this ticket is on sale.`;
        if (t <= lastDate) return "Prices that end on a date must end in order, earliest first.";
        lastDate = t;
        out.push({ label: r.label.trim(), price, endsAt: new Date(t).toISOString(), endsAfterSold: null });
      } else {
        const cap = Number(r.endsAfterSold);
        if (!Number.isInteger(cap) || cap < 1) return `Enter how many tickets "${name}" covers.`;
        if (cap >= tier.quantity) return `"${name}" must cover fewer than all ${tier.quantity} tickets.`;
        if (cap <= lastCap) return "Ticket counts must go up from one price to the next.";
        lastCap = cap;
        out.push({ label: r.label.trim(), price, endsAt: null, endsAfterSold: cap });
      }
    }
    return out;
  };

  const save = async () => {
    const result = validate();
    if (typeof result === "string") return setError(result);
    setBusy(true);
    setError(null);
    try {
      await setPricePhases(eventId, tier.id, result);
      onSaved();
      onClose();
    } catch (err) {
      setError((err as Error)?.message || "We couldn't save these prices. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const free = tier.regularPrice <= 0;

  return (
    <Modal
      open={open}
      onClose={onClose}
      busy={busy}
      wide
      title="Early bird prices"
      subtitle={
        <>
          Prices for <span className="text-white">{tier.title}</span> that change on a date or after a number of tickets sell. After the
          last one ends, buyers pay the regular {money(tier.regularPrice)}.
        </>
      }
    >
      {free ? (
        <p className="mt-6 border border-white/10 p-4 text-[14px] text-neutral-300">This ticket is free, so it can't have early bird prices.</p>
      ) : (
        <>
          <ol className="mt-6 space-y-3">
            {rows.map((r, idx) => (
              <li key={r.key} className={`border p-4 ${r.ended ? "border-white/5 bg-white/[0.01] opacity-70" : "border-white/10 bg-white/[0.02]"}`}>
                <div className="flex items-center justify-between gap-3">
                  <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-amber-300">
                    {idx + 1}. {r.ended ? "Ended" : idx === rows.findIndex((x) => !x.ended) ? "Selling now" : "Up next"}
                  </p>
                  <button
                    type="button"
                    onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}
                    aria-label={`Remove ${r.label || "this price"}`}
                    className="cursor-pointer p-1 text-neutral-500 transition hover:text-[#ff4d55]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_130px]">
                  <label className="block">
                    <span className={fieldLabel}>Name</span>
                    <input value={r.label} maxLength={40} onChange={(e) => update(r.key, { label: e.target.value })} className={`${fieldInput} mt-2`} />
                  </label>
                  <label className="block">
                    <span className={fieldLabel}>Price ($)</span>
                    <input
                      value={r.price}
                      inputMode="decimal"
                      onChange={(e) => update(r.key, { price: e.target.value.replace(/[^\d.]/g, "") })}
                      placeholder={String(Math.max(0, Math.round(tier.regularPrice * 0.8)))}
                      className={`${fieldInput} mt-2 tabular-nums`}
                    />
                  </label>
                </div>
                <div className="mt-3">
                  <div role="radiogroup" aria-label="When this price ends" className="flex gap-1 text-[12px] font-semibold">
                    {(["sold", "date"] as const).map((k) => (
                      <button
                        key={k}
                        type="button"
                        role="radio"
                        aria-checked={r.endKind === k}
                        onClick={() => update(r.key, { endKind: k })}
                        className={`inline-flex cursor-pointer items-center gap-1.5 border px-3 py-2 transition ${
                          r.endKind === k ? "border-white bg-white text-black" : "border-white/10 text-neutral-400 hover:border-white/30"
                        }`}
                      >
                        {k === "sold" ? <Ticket className="h-3.5 w-3.5" /> : <CalendarClock className="h-3.5 w-3.5" />}
                        {k === "sold" ? "After tickets sell" : "On a date"}
                      </button>
                    ))}
                  </div>
                  {r.endKind === "sold" ? (
                    <label className="mt-3 flex flex-wrap items-center gap-2 text-[13px] text-neutral-400">
                      Ends when
                      <input
                        value={r.endsAfterSold}
                        inputMode="numeric"
                        onChange={(e) => update(r.key, { endsAfterSold: e.target.value.replace(/\D/g, "") })}
                        className={`${fieldInput} w-24 py-2 text-center tabular-nums`}
                        aria-label="Tickets sold"
                      />
                      of {tier.quantity.toLocaleString()} tickets have sold in total
                      <span className="text-neutral-600">({tier.sold.toLocaleString()} sold so far)</span>
                    </label>
                  ) : (
                    <label className="mt-3 block">
                      <span className="sr-only">Ends at</span>
                      <input
                        type="datetime-local"
                        value={r.endsAt}
                        onChange={(e) => update(r.key, { endsAt: e.target.value })}
                        className={`${fieldInput} [color-scheme:dark] sm:w-72`}
                      />
                    </label>
                  )}
                </div>
                {idx < rows.length - 1 && <ArrowDown className="mx-auto mt-3 h-4 w-4 text-neutral-700" aria-hidden="true" />}
              </li>
            ))}
          </ol>

          {rows.length === 0 && (
            <p className="mt-6 border border-dashed border-white/10 px-5 py-8 text-center text-[13px] text-neutral-500">
              No early bird prices. Everyone pays {money(tier.regularPrice)}.
            </p>
          )}

          <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/10 pt-4 text-[13px]">
            <span className="text-neutral-400">
              Then: <span className="font-semibold text-white">Regular · {money(tier.regularPrice)}</span>
            </span>
            {rows.length < 5 && (
              <button type="button" onClick={add} className="inline-flex cursor-pointer items-center gap-1.5 font-semibold text-white hover:text-[#E8202A]">
                <Plus className="h-4 w-4" /> Add a price
              </button>
            )}
          </div>

          <p className="mt-4 text-[12px] leading-relaxed text-neutral-500">
            People who already hold a ticket keep what they paid, and anyone checking out when a price ends keeps the price they were
            shown.
          </p>
        </>
      )}

      <FormError text={error} />
      <div className="mt-6 grid grid-cols-2 gap-3">
        <button type="button" disabled={busy} onClick={onClose} className={ghostButton}>
          Cancel
        </button>
        <button type="button" disabled={busy || free} onClick={save} className={primaryButton}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
          Save prices
        </button>
      </div>
    </Modal>
  );
};

export default PricePhasesModal;

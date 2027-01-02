import React, { useEffect, useState } from "react";
import { CheckCircle2, Loader2, RotateCcw } from "lucide-react";
import { Modal, FormError, primaryButton, ghostButton } from "@/components/ui/Modal";
import { refundTicket, refundTicketWithLink } from "./api";

const money = (n: number) => `$${n.toFixed(2)}`;
const when = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/**
 * Refunds one refundable ticket. The buyer gets back the ticket price and its service fee; the
 * refundable ticket charge isn't refunded. Shows a confirm step first, because it can't be undone.
 */
export const RefundTicketModal: React.FC<{
  open: boolean;
  onClose: () => void;
  onDone: () => void;
  ticket: { id: string; tierName: string; ticketCode?: string; refundAmount?: number; refundableUntil?: string | null };
  eventTitle: string;
  /** Guests refund from their order's private link. */
  accessToken?: string;
  useLink?: boolean;
}> = ({ open, onClose, onDone, ticket, eventTitle, accessToken, useLink }) => {
  const [step, setStep] = useState<"confirm" | "done">("confirm");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [amount, setAmount] = useState<number | undefined>(ticket.refundAmount);

  useEffect(() => {
    if (open) {
      setStep("confirm");
      setError(null);
      setAmount(ticket.refundAmount);
    }
  }, [open, ticket.id, ticket.refundAmount]);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = useLink && accessToken ? await refundTicketWithLink(accessToken, ticket.id) : await refundTicket(ticket.id);
      if (typeof result?.refundAmount === "number") setAmount(result.refundAmount);
      setStep("done");
      onDone();
    } catch (err) {
      setError((err as Error)?.message || "We couldn't refund this ticket. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      busy={busy}
      title={step === "done" ? "Ticket refunded" : "Refund this ticket?"}
      subtitle={
        step === "done" ? undefined : (
          <>
            {ticket.tierName} for <span className="text-white">{eventTitle}</span>. The ticket stops working straight away.
          </>
        )
      }
    >
      {step === "done" ? (
        <div className="mt-6">
          <div className="flex items-start gap-3 border border-emerald-400/25 bg-emerald-400/[0.06] p-4">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
            <p className="text-[14px] leading-relaxed text-neutral-200">
              {amount !== undefined ? <span className="font-semibold text-white">{money(amount)}</span> : "Your money"} is on its way back to the
              card you paid with. Banks usually take 5 to 10 business days to show it. We've emailed you a receipt.
            </p>
          </div>
          <button type="button" onClick={onClose} className={`${primaryButton} mt-6 w-full`}>
            Done
          </button>
        </div>
      ) : (
        <div className="mt-6">
          <dl className="divide-y divide-white/10 border border-white/10 text-[14px]">
            <div className="flex justify-between gap-4 p-4">
              <dt className="text-neutral-500">You get back</dt>
              <dd className="text-right font-serif text-2xl leading-none text-white">{amount !== undefined ? money(amount) : "Ticket price"}</dd>
            </div>
            <div className="flex justify-between gap-4 p-4">
              <dt className="text-neutral-500">Ticket</dt>
              <dd className="text-right text-white">
                {ticket.tierName}
                {ticket.ticketCode ? <span className="ml-2 font-mono text-[12px] text-neutral-500">{ticket.ticketCode}</span> : null}
              </dd>
            </div>
            {ticket.refundableUntil && (
              <div className="flex justify-between gap-4 p-4">
                <dt className="text-neutral-500">Refunds close</dt>
                <dd className="text-right text-white">{when(ticket.refundableUntil)}</dd>
              </div>
            )}
          </dl>
          <p className="mt-4 text-[13px] leading-relaxed text-neutral-400">
            That's the ticket price and its service fee. The refundable ticket charge isn't refunded. You can't undo a refund.
          </p>
          <FormError text={error} />
          <div className="mt-6 grid grid-cols-2 gap-3">
            <button type="button" disabled={busy} onClick={onClose} className={ghostButton}>
              Keep ticket
            </button>
            <button type="button" disabled={busy} onClick={submit} className={primaryButton}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
              Refund {amount !== undefined ? money(amount) : ""}
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
};

export default RefundTicketModal;

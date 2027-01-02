import React, { useEffect, useState } from "react";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import { Modal, FormError, fieldInput, fieldLabel, primaryButton, ghostButton } from "@/components/ui/Modal";
import { transferTicket, transferTicketWithLink } from "./api";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Sends one ticket to someone else. The new holder gets their own ticket link by email,
 * and the QR code on this device stops working the moment it goes through.
 */
export const TransferTicketModal: React.FC<{
  open: boolean;
  onClose: () => void;
  onDone: (to: string) => void;
  ticket: { id: string; tierName: string; ticketCode?: string; canRefund?: boolean };
  eventTitle: string;
  /** Guests without an account send from their private link. */
  accessToken?: string;
  useLink?: boolean;
}> = ({ open, onClose, onDone, ticket, eventTitle, accessToken, useLink }) => {
  const [step, setStep] = useState<"form" | "confirm" | "sent">("form");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setStep("form");
      setEmail("");
      setName("");
      setMessage("");
      setError(null);
    }
  }, [open, ticket.id]);

  const cleanEmail = email.trim().toLowerCase();
  const emailOk = EMAIL.test(cleanEmail);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const body = { email: cleanEmail, fullName: name.trim().length >= 2 ? name.trim() : undefined, message: message.trim() || undefined };
      if (useLink && accessToken) await transferTicketWithLink(accessToken, ticket.id, body);
      else await transferTicket(ticket.id, body);
      setStep("sent");
      onDone(cleanEmail);
    } catch (err) {
      setError((err as Error)?.message || "We couldn't send this ticket. Please try again.");
      setStep("form");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      busy={busy}
      title={step === "sent" ? "Ticket sent" : "Send to a friend"}
      subtitle={
        step === "sent" ? undefined : (
          <>
            {ticket.tierName} for <span className="text-white">{eventTitle}</span>. They'll get their own ticket by email, and this one
            stops working once it's sent.
          </>
        )
      }
    >
      {step === "sent" ? (
        <div className="mt-6">
          <div className="flex items-start gap-3 border border-emerald-400/25 bg-emerald-400/[0.06] p-4">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
            <p className="text-[14px] leading-relaxed text-neutral-200">
              We emailed the ticket to <span className="font-semibold text-white">{cleanEmail}</span>. It has a new QR code that only they
              can use.
            </p>
          </div>
          <button type="button" onClick={onClose} className={`${primaryButton} mt-6 w-full`}>
            Done
          </button>
        </div>
      ) : step === "confirm" ? (
        <div className="mt-6">
          <dl className="divide-y divide-white/10 border border-white/10 text-[14px]">
            <div className="flex justify-between gap-4 p-4">
              <dt className="text-neutral-500">To</dt>
              <dd className="truncate text-right font-semibold text-white">{name.trim() ? `${name.trim()} · ${cleanEmail}` : cleanEmail}</dd>
            </div>
            <div className="flex justify-between gap-4 p-4">
              <dt className="text-neutral-500">Ticket</dt>
              <dd className="text-right text-white">
                {ticket.tierName}
                {ticket.ticketCode ? <span className="ml-2 font-mono text-[12px] text-neutral-500">{ticket.ticketCode}</span> : null}
              </dd>
            </div>
          </dl>
          <p className="mt-4 text-[13px] leading-relaxed text-neutral-400">
            You can't take a ticket back after it's sent. Check the email address is right.
            {ticket.canRefund && " This ticket is refundable now; once it's sent it can't be refunded."}
          </p>
          <FormError text={error} />
          <div className="mt-6 grid grid-cols-2 gap-3">
            <button type="button" disabled={busy} onClick={() => setStep("form")} className={ghostButton}>
              Back
            </button>
            <button type="button" disabled={busy} onClick={submit} className={primaryButton}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Send ticket
            </button>
          </div>
        </div>
      ) : (
        <form
          className="mt-6 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (emailOk) setStep("confirm");
          }}
        >
          <label className="block">
            <span className={fieldLabel}>Their email</span>
            <input
              type="email"
              inputMode="email"
              autoComplete="off"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="friend@example.com"
              className={`${fieldInput} mt-2`}
            />
          </label>
          <label className="block">
            <span className={fieldLabel}>Their name (optional)</span>
            <input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="Ada Lovelace" className={`${fieldInput} mt-2`} />
          </label>
          <label className="block">
            <span className={fieldLabel}>A note (optional)</span>
            <textarea
              value={message}
              maxLength={300}
              rows={3}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="See you there!"
              className={`${fieldInput} mt-2 resize-none`}
            />
            <span className="mt-1 block text-right text-[11px] text-neutral-600">{message.length}/300</span>
          </label>
          <FormError text={error} />
          <button type="submit" disabled={!emailOk} className={`${primaryButton} w-full`}>
            Continue
          </button>
        </form>
      )}
    </Modal>
  );
};

export default TransferTicketModal;

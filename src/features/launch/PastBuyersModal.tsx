import React, { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Loader2, Mail } from "lucide-react";
import { Modal, FormError, primaryButton, ghostButton } from "@/components/ui/Modal";
import { getPastBuyers, sendToPastBuyers } from "./api";

/**
 * "Send this party to people who bought your tickets before": one email per past buyer who
 * ticked "get updates from this host" at checkout, once per event. Hosts only see the count.
 */
export const PastBuyersModal: React.FC<{
  open: boolean;
  onClose: () => void;
  onSent: () => void;
  eventId: string;
  eventTitle?: string;
}> = ({ open, onClose, onSent, eventId, eventTitle }) => {
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<number | null>(null);
  const { data, isLoading } = useQuery({ queryKey: ["past-buyers"], queryFn: getPastBuyers, enabled: open, staleTime: 30_000, retry: false });

  useEffect(() => {
    if (open) {
      setError(null);
      setSentTo(null);
    }
  }, [open, eventId]);

  const count = data?.subscribers ?? 0;

  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await sendToPastBuyers(eventId);
      setSentTo(result.recipients);
      onSent();
      queryClient.invalidateQueries({ queryKey: ["past-buyers"] });
    } catch (err) {
      setError((err as Error)?.message || "We couldn't send this. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      busy={busy}
      title={sentTo !== null ? "On its way" : "Send to past buyers"}
      subtitle={
        sentTo !== null ? undefined : (
          <>
            Email <span className="text-white">{eventTitle || "this party"}</span> to people who bought your tickets before and asked for your
            updates.
          </>
        )
      }
    >
      {sentTo !== null ? (
        <div className="mt-6">
          <div className="flex items-start gap-3 border border-emerald-400/25 bg-emerald-400/[0.06] p-4">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
            <p className="text-[14px] leading-relaxed text-neutral-200">
              We're emailing {sentTo.toLocaleString()} past buyer{sentTo === 1 ? "" : "s"} now. People who already have a ticket to this party
              are skipped.
            </p>
          </div>
          <button type="button" onClick={onClose} className={`${primaryButton} mt-6 w-full`}>
            Done
          </button>
        </div>
      ) : (
        <div className="mt-6">
          <div className="flex items-center justify-between gap-4 border border-white/10 p-4">
            <span className="flex items-center gap-2 text-[14px] text-neutral-400">
              <Mail className="h-4 w-4" /> Past buyers on your list
            </span>
            <span className="font-serif text-3xl leading-none text-white tabular-nums">
              {isLoading ? <Loader2 className="h-5 w-5 animate-spin text-neutral-500" /> : count.toLocaleString()}
            </span>
          </div>
          <p className="mt-4 text-[13px] leading-relaxed text-neutral-400">
            {count === 0 && !isLoading
              ? "Nobody has asked for your updates yet. Buyers can tick a box at checkout to hear about your next party."
              : "Each person gets one email about this party, with a link to stop your updates. You can send each party once."}
          </p>
          {data && !data.emailAvailable && (
            <p className="mt-2 text-[12px] text-amber-300">Email isn't set up on Randevu yet, so only the in-app notice will go out.</p>
          )}
          <FormError text={error} />
          <div className="mt-6 grid grid-cols-2 gap-3">
            <button type="button" disabled={busy} onClick={onClose} className={ghostButton}>
              Cancel
            </button>
            <button type="button" disabled={busy || isLoading || count === 0} onClick={send} className={primaryButton}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
              Send to {count.toLocaleString()}
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
};

export default PastBuyersModal;

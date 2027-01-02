import React, { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { BellOff, Check, Loader2 } from "lucide-react";
import { confirmUnsubscribe, readUnsubscribe } from "@/features/launch/api";

/**
 * The link at the bottom of a host's "new party" email. It asks first, so an email scanner
 * opening the link can't unsubscribe anyone by itself.
 */
export const UnsubscribePage: React.FC = () => {
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [error, setError] = useState<string | null>(null);
  const { data, isLoading, isError } = useQuery({
    queryKey: ["unsubscribe", token],
    queryFn: () => readUnsubscribe(token),
    enabled: Boolean(token),
    retry: false,
  });
  const host = data?.hostName || "this host";
  const alreadyOff = data?.unsubscribed === true;

  const submit = async () => {
    setState("busy");
    setError(null);
    try {
      await confirmUnsubscribe(token);
      setState("done");
    } catch (err) {
      setState("idle");
      setError((err as Error)?.message || "That didn't go through. Try again in a moment.");
    }
  };

  return (
    <div className="mx-auto max-w-xl px-4 pb-20 pt-12 sm:px-6">
      <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#ff4d55]">Email updates</p>
      {!token || isError ? (
        <>
          <h1 className="mt-3 font-serif text-5xl leading-[0.95] text-white">This link doesn't work</h1>
          <p className="mt-4 text-[14px] leading-relaxed text-neutral-400">
            Open the link from the latest email again. If it still doesn't work, contact us and we'll take you off the list.
          </p>
          <Link to="/help/contact" className="mt-6 inline-block text-[13px] font-semibold text-white underline underline-offset-4">
            Contact support
          </Link>
        </>
      ) : isLoading ? (
        <div className="mt-10 flex items-center gap-2 text-[14px] text-neutral-400">
          <Loader2 className="h-4 w-4 animate-spin" /> Checking your link…
        </div>
      ) : state === "done" || alreadyOff ? (
        <>
          <h1 className="mt-3 font-serif text-5xl leading-[0.95] text-white">You're unsubscribed</h1>
          <div role="status" className="mt-8 flex items-start gap-3 border border-emerald-500/30 bg-emerald-950/30 p-5 text-[14px] text-emerald-100">
            <Check className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
            <p>
              You won't get emails about new parties from <strong>{host}</strong> any more. Your tickets aren't affected. You can sign up again
              by ticking the box at your next checkout.
            </p>
          </div>
          <Link to="/" className="mt-6 inline-block text-[13px] font-semibold text-white underline underline-offset-4">
            Back to Randevu
          </Link>
        </>
      ) : (
        <>
          <h1 className="mt-3 font-serif text-5xl leading-[0.95] text-white">Stop updates from {host}?</h1>
          <p className="mt-4 text-[14px] leading-relaxed text-neutral-400">
            You asked for emails about {host}'s future parties when you bought a ticket. Unsubscribing stops those emails. Your tickets aren't
            affected.
          </p>
          {error && <p className="mt-4 text-[13px] text-[#ff4d55]">{error}</p>}
          <button
            type="button"
            disabled={state === "busy"}
            onClick={submit}
            className="mt-8 inline-flex cursor-pointer items-center gap-2 bg-[#E8202A] px-6 py-3.5 text-[14px] font-bold text-white transition hover:bg-[#ff2f39] disabled:opacity-60"
          >
            {state === "busy" ? <Loader2 className="h-4 w-4 animate-spin" /> : <BellOff className="h-4 w-4" />}
            Unsubscribe
          </button>
        </>
      )}
    </div>
  );
};

export default UnsubscribePage;

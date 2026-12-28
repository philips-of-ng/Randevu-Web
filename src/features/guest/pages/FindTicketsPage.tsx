import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Check, Mail, Ticket } from "lucide-react";
import { ApiError } from "@/lib/api-client";
import { findOrdersByEmail, recentGuestOrders } from "../api";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** For people who bought without an account: get the ticket links emailed again. */
export const FindTicketsPage: React.FC = () => {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);
  const recent = recentGuestOrders();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = email.trim();
    if (!EMAIL_RE.test(value)) {
      setError("Enter the email address you used at checkout.");
      return;
    }
    try {
      setState("busy");
      setError(null);
      await findOrdersByEmail(value);
      setState("sent");
    } catch (err) {
      setState("idle");
      setError(
        err instanceof ApiError && err.status === 429
          ? "We've sent a few emails already. Check your inbox and spam folder, or try again in a few minutes."
          : "That didn't go through. Try again in a moment.",
      );
    }
  };

  return (
    <div className="mx-auto max-w-xl px-4 pb-20 pt-12 sm:px-6">
      <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#ff4d55]">No account needed</p>
      <h1 className="mt-3 font-serif text-5xl leading-[0.95] text-white sm:text-6xl">Find your tickets</h1>
      <p className="mt-4 text-[14px] leading-relaxed text-neutral-400">
        Every order comes with a private link to its tickets. Enter the email you used at checkout and we'll send those links again.
      </p>

      {state === "sent" ? (
        <div role="status" className="mt-8 flex items-start gap-3 border border-emerald-500/30 bg-emerald-950/30 p-5 text-[14px] text-emerald-100">
          <Check className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
          <p>
            If <strong>{email.trim()}</strong> has tickets with us, an email with your ticket links is on its way. It can take a minute; check spam too.
          </p>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="mt-8 space-y-3">
          <label className="block">
            <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500">Email address</span>
            <div className="mt-1.5 flex gap-2">
              <input
                type="email"
                autoComplete="email"
                inputMode="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError(null);
                }}
                placeholder="you@example.com"
                className="min-w-0 flex-1 border border-white/15 bg-white/[0.04] px-4 py-3 text-[15px] text-white outline-none placeholder:text-neutral-600 focus:border-white"
              />
              <button
                type="submit"
                disabled={state === "busy"}
                className="inline-flex shrink-0 cursor-pointer items-center gap-2 bg-[#E8202A] px-5 text-[13px] font-bold text-white transition hover:bg-[#ff2f39] disabled:opacity-60"
              >
                <Mail className="h-4 w-4" /> {state === "busy" ? "Sending…" : "Send"}
              </button>
            </div>
          </label>
          {error && (
            <p role="alert" className="text-[13px] text-[#ff4d55]">
              {error}
            </p>
          )}
        </form>
      )}

      {recent.length > 0 && (
        <section className="mt-12">
          <h2 className="text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500">Opened on this device</h2>
          <ul className="mt-3 border-b border-white/[0.07]">
            {recent.map((r) => (
              <li key={r.token} className="border-t border-white/[0.07]">
                <Link to={`/t/${encodeURIComponent(r.token)}`} className="flex items-center gap-3 py-4 text-white transition hover:text-[#ff4d55]">
                  <Ticket className="h-4 w-4 shrink-0 text-neutral-500" />
                  <span className="min-w-0 flex-1 truncate font-semibold">{r.eventTitle}</span>
                  {r.startDate && (
                    <span className="shrink-0 text-[12px] text-neutral-500">
                      {new Date(r.startDate).toLocaleDateString(undefined, { day: "numeric", month: "short" })}
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="mt-12 text-[13px] text-neutral-500">
        Have an account?{" "}
        <Link to="/login" className="font-semibold text-white underline underline-offset-4">
          Sign in
        </Link>{" "}
        to see all your tickets. Still stuck?{" "}
        <Link to="/help/contact" state={{ category: "MISSING_TICKET" }} className="font-semibold text-white underline underline-offset-4">
          Contact support
        </Link>
        .
      </p>
    </div>
  );
};

export default FindTicketsPage;

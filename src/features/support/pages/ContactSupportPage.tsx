import React, { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, Check } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api-client";
import { usePublicConfig } from "@/lib/publicConfig";
import { SUPPORT_CATEGORIES, createSupportRequest, type SupportCategory } from "../api";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MESSAGE_MAX = 5000;

const HINTS: Record<SupportCategory, string> = {
  PAYMENT: "Tell us the event, the amount, and roughly when you paid. Never send your full card number.",
  MISSING_TICKET: "Tell us the email you used at checkout and the event. You can also get your links emailed instantly from Find my tickets.",
  REFUND: "Tell us the event and why you're asking. Refunds for events that are still going ahead are up to the host.",
  ACCOUNT: "Tell us your username or the email on the account, and what isn't working.",
  EVENT: "Tell us the event or host and what happened.",
  OTHER: "Tell us what's going on.",
};

const field = (bad?: boolean) =>
  `w-full border bg-white/[0.04] px-3.5 py-3 text-[15px] text-white outline-none placeholder:text-neutral-600 focus:border-white ${bad ? "border-[#E8202A]" : "border-white/15"}`;

/** Support request form. Works signed out (we reply by email) and signed in. */
export const ContactSupportPage: React.FC = () => {
  const { user } = useAuth();
  const { supportEmail } = usePublicConfig();
  const nav = (useLocation().state as { category?: SupportCategory; orderId?: string; eventId?: string } | null) || {};

  const [category, setCategory] = useState<SupportCategory>(nav.category && SUPPORT_CATEGORIES.some((c) => c.id === nav.category) ? nav.category : "MISSING_TICKET");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [name, setName] = useState(user?.fullName || "");
  const [email, setEmail] = useState(user?.email || "");
  const [orderId, setOrderId] = useState(nav.orderId || "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [done, setDone] = useState<{ reference: string } | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (subject.trim().length < 3) next.subject = "Add a short subject.";
    if (message.trim().length < 10) next.message = "Tell us a little more so we can help.";
    if (!user && !EMAIL_RE.test(email.trim())) next.email = "Enter the email we should reply to.";
    setErrors(next);
    if (Object.keys(next).length) return;
    try {
      setBusy(true);
      setFormError(null);
      // The API links full order IDs; a short reference from a receipt goes in the message instead.
      const ref = orderId.trim();
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(ref);
      const res = await createSupportRequest({
        category,
        subject: subject.trim(),
        message: ref && !isUuid ? `${message.trim()}\n\nOrder reference: ${ref}` : message.trim(),
        ...(user ? {} : { email: email.trim(), name: name.trim() || undefined }),
        ...(isUuid ? { orderId: ref } : {}),
        ...(nav.eventId ? { eventId: nav.eventId } : {}),
      });
      setDone({ reference: res.reference });
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setFormError(
          supportEmail
            ? `Our support form isn't available right now. Email us at ${supportEmail} instead.`
            : "Our support form isn't available right now. Please try again later.",
        );
      } else {
        setFormError(err instanceof Error ? err.message : "Your message didn't send. Try again.");
      }
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-4 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#E8202A]">
          <Check className="h-7 w-7 text-white" strokeWidth={2.5} />
        </span>
        <h1 className="mt-6 font-serif text-5xl text-white">Message sent</h1>
        <p className="mt-3 text-[14px] leading-relaxed text-neutral-400">
          Your reference is <strong className="font-mono text-white">{done.reference}</strong>. We've emailed you a copy, and we'll reply to {user?.email || email.trim()}.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          {user && (
            <Link to="/help/requests" className="bg-white px-5 py-3 text-[13px] font-bold text-black transition hover:bg-[#E8202A] hover:text-white">
              See my requests
            </Link>
          )}
          <Link to="/help" className="border border-white/15 px-5 py-3 text-[13px] font-semibold text-white transition hover:border-white">
            Back to Help Center
          </Link>
        </div>
      </motion.div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 pb-20 pt-8 sm:px-6">
      <Link to="/help" className="inline-flex items-center gap-2 text-[13px] font-semibold text-neutral-300 hover:text-white">
        <ArrowLeft className="h-4 w-4" /> Help Center
      </Link>
      <h1 className="mt-6 font-serif text-5xl leading-[0.95] text-white sm:text-6xl">Contact support</h1>
      <p className="mt-3 text-[14px] text-neutral-400">A person on our team reads every message and replies by email.</p>

      <form onSubmit={submit} noValidate className="mt-10 space-y-6">
        <fieldset>
          <legend className="text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500">What's it about?</legend>
          <div className="mt-3 flex flex-wrap gap-2">
            {SUPPORT_CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-pressed={category === c.id}
                onClick={() => setCategory(c.id)}
                className={`cursor-pointer border px-3.5 py-2 text-[13px] font-semibold transition ${
                  category === c.id ? "border-white bg-white text-black" : "border-white/15 text-neutral-300 hover:border-white/40 hover:text-white"
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
          <p className="mt-3 text-[13px] text-neutral-400">
            {HINTS[category]}
            {category === "MISSING_TICKET" && (
              <>
                {" "}
                <Link to="/tickets/find" className="font-semibold text-white underline underline-offset-4">
                  Find my tickets
                </Link>
              </>
            )}
          </p>
        </fieldset>

        {!user && (
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500">Your name</span>
              <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={100} className={`mt-1.5 ${field()}`} />
            </label>
            <label className="block">
              <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500">Email for our reply</span>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" maxLength={200} className={`mt-1.5 ${field(Boolean(errors.email))}`} />
              {errors.email && <span className="mt-1 block text-[12px] text-[#ff4d55]">{errors.email}</span>}
            </label>
          </div>
        )}

        <label className="block">
          <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500">Subject</span>
          <input value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={150} className={`mt-1.5 ${field(Boolean(errors.subject))}`} />
          {errors.subject && <span className="mt-1 block text-[12px] text-[#ff4d55]">{errors.subject}</span>}
        </label>

        <label className="block">
          <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500">Message</span>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value.slice(0, MESSAGE_MAX))}
            rows={7}
            className={`mt-1.5 resize-y ${field(Boolean(errors.message))}`}
          />
          <span className="mt-1 flex justify-between text-[12px]">
            <span className="text-[#ff4d55]">{errors.message}</span>
            <span className="tabular-nums text-neutral-600">
              {message.length}/{MESSAGE_MAX}
            </span>
          </span>
        </label>

        {(category === "PAYMENT" || category === "MISSING_TICKET" || category === "REFUND") && (
          <label className="block">
            <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500">Order number (optional)</span>
            <input value={orderId} onChange={(e) => setOrderId(e.target.value)} maxLength={64} placeholder="From your receipt" className={`mt-1.5 font-mono ${field()}`} />
          </label>
        )}

        {formError && (
          <p role="alert" className="border border-[#E8202A]/40 bg-[#1a0b0c] px-4 py-3 text-[13px] text-neutral-100">
            {formError}
          </p>
        )}

        <button type="submit" disabled={busy} className="w-full cursor-pointer bg-[#E8202A] py-4 text-[14px] font-bold text-white transition hover:bg-[#ff2f39] disabled:opacity-60 sm:w-auto sm:px-10">
          {busy ? "Sending…" : "Send message"}
        </button>
        {supportEmail && (
          <p className="text-[12px] text-neutral-500">
            Prefer email? Write to{" "}
            <a href={`mailto:${supportEmail}`} className="font-semibold text-neutral-300 underline decoration-white/30 underline-offset-4 hover:text-white">
              {supportEmail}
            </a>
            .
          </p>
        )}
      </form>
    </div>
  );
};

export default ContactSupportPage;

import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, ChevronDown, LifeBuoy, MessageSquare, Search, Ticket } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { FAQ } from "../faq";

const Item: React.FC<{ q: string; a: string; link?: { label: string; to: string; state?: Record<string, unknown> }; defaultOpen?: boolean }> = ({
  q,
  a,
  link,
  defaultOpen,
}) => {
  const [open, setOpen] = useState(Boolean(defaultOpen));
  return (
    <li className="border-t border-white/[0.07]">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full cursor-pointer items-center justify-between gap-4 py-5 text-left text-[16px] font-semibold text-white transition hover:text-[#ff4d55]"
      >
        {q}
        <ChevronDown className={`h-4 w-4 shrink-0 text-neutral-500 transition-transform duration-300 ${open ? "rotate-180" : ""}`} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="space-y-3 pb-6 pr-8 text-[14px] leading-relaxed text-neutral-300">
              {a.split("\n\n").map((p) => (
                <p key={p}>{p}</p>
              ))}
              {link && (
                <Link to={link.to} state={link.state} className="inline-flex items-center gap-1.5 font-semibold text-white underline decoration-white/30 underline-offset-4 hover:decoration-[#E8202A]">
                  {link.label} <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
};

/** FAQs and the ways to reach us. Open to everyone. */
export const HelpCenterPage: React.FC = () => {
  const { user } = useAuth();
  const [q, setQ] = useState("");

  const sections = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return FAQ;
    return FAQ.map((s) => ({
      ...s,
      items: s.items.filter((it) => {
        const hay = `${it.q} ${it.a}`.toLowerCase();
        return words.every((w) => hay.includes(w));
      }),
    })).filter((s) => s.items.length);
  }, [q]);

  const searching = Boolean(q.trim());

  return (
    <div className="pb-20">
      <section className="border-b border-white/[0.06] bg-[radial-gradient(circle_at_top_left,rgba(232,32,42,0.14),transparent_45%)]">
        <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 sm:py-20">
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#ff4d55]">Help Center</p>
          <h1 className="mt-3 font-serif text-5xl leading-[0.95] text-white sm:text-7xl">How can we help?</h1>
          <label className="relative mt-8 block">
            <span className="sr-only">Search help</span>
            <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-neutral-500" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search: refund, missing ticket, Apple Wallet…"
              className="w-full border border-white/15 bg-white/[0.04] py-4 pl-12 pr-4 text-[16px] text-white outline-none placeholder:text-neutral-500 focus:border-white"
            />
          </label>

          <div className="mt-8 grid gap-px border border-white/10 bg-white/10 sm:grid-cols-3">
            {[
              { icon: Ticket, title: "Find my tickets", body: "Get your ticket links emailed again.", to: "/tickets/find" },
              { icon: MessageSquare, title: "Contact support", body: "Payments, refunds, account problems.", to: "/help/contact" },
              user
                ? { icon: LifeBuoy, title: "My requests", body: "Follow up on something you sent us.", to: "/help/requests" }
                : { icon: LifeBuoy, title: "Sign in", body: "See your tickets and requests in one place.", to: "/login" },
            ].map(({ icon: Icon, title, body, to }) => (
              <Link key={title} to={to} className="group bg-[#0f0f10] p-5 transition hover:bg-[#151517]">
                <Icon className="h-5 w-5 text-[#ff4d55]" />
                <p className="mt-3 flex items-center gap-1.5 text-[15px] font-semibold text-white">
                  {title} <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
                </p>
                <p className="mt-1 text-[13px] text-neutral-400">{body}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-4xl px-4 pt-12 sm:px-6">
        {sections.length === 0 ? (
          <div className="border border-dashed border-white/10 px-6 py-14 text-center">
            <p className="font-serif text-2xl text-white">No answers match that.</p>
            <p className="mt-2 text-sm text-neutral-400">Tell us what's going on and a person will get back to you.</p>
            <Link to="/help/contact" className="mt-6 inline-block bg-white px-5 py-3 text-[13px] font-bold text-black transition hover:bg-[#E8202A] hover:text-white">
              Contact support
            </Link>
          </div>
        ) : (
          sections.map((s) => (
            <section key={s.id} aria-labelledby={`faq-${s.id}`} className="mb-12">
              <h2 id={`faq-${s.id}`} className="mb-1 font-serif text-3xl text-white">
                {s.title}
              </h2>
              <ul className="border-b border-white/[0.07]">
                {s.items.map((it) => (
                  <Item key={it.q} {...it} defaultOpen={searching} />
                ))}
              </ul>
            </section>
          ))
        )}

        <div className="mt-6 flex flex-col items-start gap-4 border border-white/10 bg-white/[0.03] p-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-serif text-2xl text-white">Still need help?</p>
            <p className="mt-1 text-[13px] text-neutral-400">Send us a message and a person on our team will reply by email.</p>
          </div>
          <Link to="/help/contact" className="shrink-0 bg-[#E8202A] px-5 py-3 text-[13px] font-bold text-white transition hover:bg-[#ff2f39]">
            Contact support
          </Link>
        </div>
      </div>
    </div>
  );
};

export default HelpCenterPage;

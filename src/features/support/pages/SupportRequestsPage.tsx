import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, Plus, Send } from "lucide-react";
import { ApiError } from "@/lib/api-client";
import { STATUS_LABEL, categoryLabel, mySupportRequests, replyToMyRequest, type SupportRequest } from "../api";

const statusTone: Record<string, string> = {
  OPEN: "border-amber-400/40 text-amber-200",
  IN_PROGRESS: "border-sky-400/40 text-sky-200",
  RESOLVED: "border-emerald-400/40 text-emerald-200",
  CLOSED: "border-white/15 text-neutral-400",
};

const RequestRow: React.FC<{ r: SupportRequest }> = ({ r }) => {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reply.trim()) return;
    try {
      setBusy(true);
      setError(null);
      await replyToMyRequest(r.id, reply.trim());
      setReply("");
      queryClient.invalidateQueries({ queryKey: ["support-requests"] });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Your reply didn't send.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="border-t border-white/[0.07]">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex w-full cursor-pointer items-center gap-4 py-5 text-left">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold text-white">{r.subject}</p>
          <p className="mt-0.5 text-[12px] text-neutral-500">
            <span className="font-mono">{r.reference}</span> · {categoryLabel(r.category)} ·{" "}
            {new Date(r.updatedAt).toLocaleDateString(undefined, { day: "numeric", month: "short" })}
            {r.replies.length > 0 && ` · ${r.replies.length} ${r.replies.length === 1 ? "reply" : "replies"}`}
          </p>
        </div>
        <span className={`shrink-0 border px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] ${statusTone[r.status] || statusTone.OPEN}`}>
          {STATUS_LABEL[r.status] || r.status}
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-neutral-500 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <ol className="space-y-3 pb-4">
              <li className="bg-white/[0.04] p-4 text-[14px] leading-relaxed text-neutral-200">
                <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.16em] text-neutral-500">You</p>
                <p className="whitespace-pre-wrap break-words">{r.message}</p>
              </li>
              {r.replies.map((rep) => (
                <li key={rep.id} className={`p-4 text-[14px] leading-relaxed ${rep.fromStaff ? "border-l-2 border-[#E8202A] bg-[#1a0b0c] text-neutral-100" : "bg-white/[0.04] text-neutral-200"}`}>
                  <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.16em] text-neutral-500">
                    {rep.fromStaff ? "Randévu support" : "You"} · {new Date(rep.createdAt).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
                  </p>
                  <p className="whitespace-pre-wrap break-words">{rep.body}</p>
                </li>
              ))}
            </ol>
            {r.status !== "CLOSED" && (
              <form onSubmit={send} className="flex items-end gap-2 pb-6">
                <textarea
                  value={reply}
                  onChange={(e) => setReply(e.target.value.slice(0, 4000))}
                  rows={2}
                  placeholder="Add a reply…"
                  aria-label="Reply"
                  className="min-w-0 flex-1 resize-none border border-white/15 bg-white/[0.04] px-3 py-2.5 text-[14px] text-white outline-none placeholder:text-neutral-600 focus:border-white"
                />
                <button type="submit" disabled={busy || !reply.trim()} aria-label="Send reply" className="flex h-11 w-11 cursor-pointer items-center justify-center bg-white text-black transition hover:bg-[#E8202A] hover:text-white disabled:opacity-40">
                  <Send className="h-4 w-4" />
                </button>
              </form>
            )}
            {error && <p className="pb-4 text-[13px] text-[#ff4d55]">{error}</p>}
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
};

/** Support requests the signed-in person has sent, with our replies. */
export const SupportRequestsPage: React.FC = () => {
  const { data = [], isLoading, error } = useQuery({ queryKey: ["support-requests"], queryFn: mySupportRequests, retry: false });

  return (
    <div className="mx-auto max-w-3xl px-4 pb-20 pt-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link to="/help" className="text-[12px] font-semibold text-neutral-400 hover:text-white">
            Help Center
          </Link>
          <h1 className="mt-2 font-serif text-5xl text-white">My requests</h1>
        </div>
        <Link to="/help/contact" className="inline-flex items-center gap-2 bg-white px-4 py-2.5 text-[13px] font-bold text-black transition hover:bg-[#E8202A] hover:text-white">
          <Plus className="h-4 w-4" /> New request
        </Link>
      </div>
      <div className="mt-8">
        {isLoading ? (
          <div className="h-24 animate-pulse bg-white/[0.04]" />
        ) : error ? (
          <p className="border-t border-white/[0.07] py-6 text-[14px] text-neutral-400">
            {error instanceof ApiError && error.status === 404 ? "Request history isn't available yet. Replies come to your email." : "Your requests didn't load. Try again."}
          </p>
        ) : data.length === 0 ? (
          <p className="border-t border-white/[0.07] py-6 text-[14px] text-neutral-400">You haven't contacted support. If something's wrong, we're here.</p>
        ) : (
          <ul className="border-b border-white/[0.07]">
            {data.map((r) => (
              <RequestRow key={r.id} r={r} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

export default SupportRequestsPage;

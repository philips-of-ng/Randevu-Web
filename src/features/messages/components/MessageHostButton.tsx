import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { MessageCircle, Send, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { normalizeRole } from "@/lib/auth-routing";
import { isNotAvailable, startConversation } from "../api";

const MAX = 2000;

/**
 * "Message host". Signed-out visitors are sent to sign in first (and come back here).
 * The host's own account and other organizers don't see it.
 */
export const MessageHostButton: React.FC<{
  hostId: string;
  hostName: string;
  eventId?: string;
  eventTitle?: string;
  className?: string;
  look?: "outline" | "solid";
}> = ({ hostId, hostName, eventId, eventTitle, className = "", look = "outline" }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  if (!hostId) return null;
  if (user && (String(user.id) === hostId || normalizeRole(user.role) !== "ATTENDEE")) return null;

  const onClick = () => {
    if (!user) {
      navigate("/login", { state: { from: location, reason: "message" } });
      return;
    }
    setError(null);
    setOpen(true);
  };

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = body.trim();
    if (!text) return;
    try {
      setBusy(true);
      setError(null);
      const { conversationId } = await startConversation({
        hostId,
        eventId,
        body: text,
      });
      setOpen(false);
      setBody("");
      navigate(`/messages/${encodeURIComponent(conversationId)}`);
    } catch (err) {
      setError(
        isNotAvailable(err)
          ? "Messaging isn't switched on yet. Try again soon, or contact support."
          : err instanceof Error
            ? err.message
            : "Your message didn't send. Try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  const btn = look === "solid" ? "bg-white text-black hover:bg-[#E8202A] hover:text-white" : "border border-white/15 text-white hover:border-white";

  return (
    <>
      <button
        type="button"
        onClick={onClick}
        className={`inline-flex cursor-pointer items-center gap-2 px-4 py-2.5 text-[12px] font-semibold transition ${btn} ${className}`}
      >
        <MessageCircle className="h-3.5 w-3.5" /> Message host
      </button>

      {createPortal(
        <AnimatePresence>
          {open && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpen(false)}
              className="fixed inset-0 z-[70] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-6"
            >
              <motion.form
                role="dialog"
                aria-modal="true"
                aria-label={`Message ${hostName}`}
                onSubmit={send}
                onClick={(e) => e.stopPropagation()}
                initial={{ y: 30, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 30, opacity: 0 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="w-full max-w-lg border border-white/10 bg-[#111113] p-6"
                style={{
                  paddingBottom: "max(1.5rem, env(safe-area-inset-bottom))",
                }}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500">Message</p>
                    <h2 className="mt-1 truncate font-serif text-2xl text-white">{hostName}</h2>
                    {eventTitle && <p className="mt-0.5 truncate text-[12px] text-neutral-400">About {eventTitle}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Close"
                    className="cursor-pointer p-1 text-neutral-400 hover:text-white"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <textarea
                  autoFocus
                  value={body}
                  onChange={(e) => setBody(e.target.value.slice(0, MAX))}
                  rows={5}
                  placeholder="Ask about tickets, the venue, dress code, accessibility…"
                  className="mt-5 w-full resize-none border border-white/15 bg-white/[0.04] p-3.5 text-[15px] text-white outline-none placeholder:text-neutral-600 focus:border-white"
                />
                <div className="mt-1 flex justify-between text-[11px] text-neutral-500">
                  <span>The host gets an email and replies in your Randévu inbox.</span>
                  <span className="tabular-nums">
                    {body.length}/{MAX}
                  </span>
                </div>
                {error && (
                  <p role="alert" className="mt-3 text-[13px] text-[#ff4d55]">
                    {error}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={busy || !body.trim()}
                  className="mt-5 inline-flex w-full cursor-pointer items-center justify-center gap-2 bg-[#E8202A] py-3.5 text-[14px] font-bold text-white transition hover:bg-[#ff2f39] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Send className="h-4 w-4" /> {busy ? "Sending…" : "Send message"}
                </button>
              </motion.form>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  );
};

export default MessageHostButton;

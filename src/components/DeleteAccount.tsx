import React, { useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, Trash2, X } from "lucide-react";
import { apiClient, ApiError } from "@/lib/api-client";
import { useAuth } from "@/context/AuthContext";

const CONFIRM_WORD = "DELETE";

/**
 * Permanently delete the account. Asks for the password and a typed confirmation.
 * Orders and receipts are kept by the API for accounting, without personal details.
 */
export const DeleteAccount: React.FC<{ role?: "attendee" | "organizer" }> = ({ role = "attendee" }) => {
  const { logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    if (busy) return;
    setOpen(false);
    setPassword("");
    setTyped("");
    setError(null);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (typed.trim().toUpperCase() !== CONFIRM_WORD) {
      setError(`Type ${CONFIRM_WORD} to confirm.`);
      return;
    }
    if (!password) {
      setError("Enter your password.");
      return;
    }
    try {
      setBusy(true);
      setError(null);
      await apiClient.delete("/auth/me", { data: { password } });
      // logout() clears everything stored on this device and returns to the home page.
      logout();
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setError("Account deletion isn't switched on yet. Contact support and we'll delete it for you.");
      } else {
        // 400 wrong password, 409 open events or balance: the API explains.
        setError(err instanceof Error ? err.message : "Your account wasn't deleted. Try again.");
      }
      setBusy(false);
    }
  };

  const consequences =
    role === "organizer"
      ? [
          "Your host profile is removed, and upcoming events with no tickets sold are cancelled.",
          "You can't delete while you have upcoming events with tickets sold, or money waiting to be paid out. Cancel or finish those first.",
          "Sales records are kept, without your personal details, because we must keep them for tax and accounting.",
        ]
      : [
          "Your name, photo, contact details, bio and social links are removed, and you're signed out everywhere.",
          "Receipts for past orders are kept without your name or contact details, because we must keep them for accounting.",
          "Tickets you already have for upcoming events stay valid. Keep their confirmation emails: you won't be able to sign in to see them.",
        ];

  return (
    <section className="mt-14 border border-[#E8202A]/30 p-6">
      <h2 className="font-serif text-2xl text-white">Delete account</h2>
      <p className="mt-1 text-[13px] leading-relaxed text-neutral-400">Permanently delete your Randévu account. This can't be undone.</p>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-4 inline-flex cursor-pointer items-center gap-2 border border-[#E8202A]/60 px-4 py-2.5 text-[13px] font-bold text-[#ff4d55] transition hover:bg-[#E8202A] hover:text-white"
      >
        <Trash2 className="h-4 w-4" /> Delete my account
      </button>

      {createPortal(
        <AnimatePresence>
          {open && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={close}
              className="fixed inset-0 z-[80] flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-6"
            >
              <motion.form
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="delete-title"
                onSubmit={submit}
                onClick={(e) => e.stopPropagation()}
                initial={{ y: 30, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 30, opacity: 0 }}
                className="w-full max-w-md border border-[#E8202A]/40 bg-[#111113] p-6"
                style={{
                  paddingBottom: "max(1.5rem, env(safe-area-inset-bottom))",
                }}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#E8202A]/15">
                      <AlertTriangle className="h-5 w-5 text-[#ff4d55]" />
                    </span>
                    <h2 id="delete-title" className="font-serif text-2xl text-white">
                      Delete your account?
                    </h2>
                  </div>
                  <button type="button" onClick={close} aria-label="Close" className="cursor-pointer p-1 text-neutral-400 hover:text-white">
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <ul className="mt-5 space-y-2 text-[13px] leading-relaxed text-neutral-300">
                  {consequences.map((c) => (
                    <li key={c} className="flex gap-2">
                      <span aria-hidden="true" className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[#E8202A]" />
                      {c}
                    </li>
                  ))}
                </ul>
                <label className="mt-6 block">
                  <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500">Password</span>
                  <input
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="mt-1.5 w-full border border-white/15 bg-white/[0.04] px-3 py-2.5 text-[15px] text-white outline-none focus:border-white"
                  />
                </label>
                <label className="mt-4 block">
                  <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500">Type {CONFIRM_WORD} to confirm</span>
                  <input
                    value={typed}
                    onChange={(e) => setTyped(e.target.value)}
                    autoCapitalize="characters"
                    autoCorrect="off"
                    spellCheck={false}
                    className="mt-1.5 w-full border border-white/15 bg-white/[0.04] px-3 py-2.5 font-mono text-[15px] tracking-widest text-white outline-none focus:border-white"
                  />
                </label>
                {error && (
                  <p role="alert" className="mt-4 text-[13px] text-[#ff4d55]">
                    {error}
                  </p>
                )}
                <div className="mt-6 flex gap-3">
                  <button
                    type="button"
                    onClick={close}
                    className="flex-1 cursor-pointer border border-white/15 py-3 text-[13px] font-semibold text-white hover:border-white"
                  >
                    Keep my account
                  </button>
                  <button
                    type="submit"
                    disabled={busy || typed.trim().toUpperCase() !== CONFIRM_WORD || !password}
                    className="flex-1 cursor-pointer bg-[#E8202A] py-3 text-[13px] font-bold text-white transition hover:bg-[#ff2f39] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {busy ? "Deleting…" : "Delete forever"}
                  </button>
                </div>
              </motion.form>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </section>
  );
};

export default DeleteAccount;

import React from "react";

export function StatusPill({ value }: { value?: string | null }) {
  const v = String(value || "unknown").toUpperCase();
  const tone =
    v === "PUBLISHED" || v === "LIVE" || v === "PAID" || v === "VALID" || v === "VERIFIED" || v === "ACTIVE"
      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
      : v === "PENDING" || v === "DRAFT" || v === "PROCESSING"
      ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
      : v === "CANCELLED" || v === "FAILED" || v === "EXPIRED" || v === "REJECTED" || v === "TAKEN_DOWN" || v === "SUSPENDED"
      ? "border-rose-500/30 bg-rose-500/10 text-rose-300"
      : "border-neutral-700 bg-neutral-900 text-neutral-300";
  return <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-semibold tracking-wide ${tone}`}>{v.replace(/_/g, " ")}</span>;
}

export function KpiCard({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <div className="rounded-2xl border border-neutral-800/90 bg-neutral-950/80 p-4">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">{label}</p>
      <p className="mt-2 font-sans text-2xl font-semibold tabular-nums text-white">{value}</p>
      {hint ? <p className="mt-1 text-[11px] text-neutral-400">{hint}</p> : null}
    </div>
  );
}

export function Panel({ title, action, children, className = "" }: { title: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-3xl border border-neutral-800/90 bg-neutral-950/80 p-5 sm:p-6 ${className}`}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="font-serif text-lg font-normal tracking-tight text-white">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function EmptyState({ message }: { message: string }) {
  return <div className="rounded-2xl border border-dashed border-neutral-800 bg-neutral-900/30 px-4 py-8 text-center text-xs text-neutral-500">{message}</div>;
}

export function ErrorBanner({ message }: { message: string | null }) {
  if (!message) return null;
  return <div className="rounded-2xl border border-rose-500/30 bg-rose-950/40 px-4 py-3 text-xs text-rose-300">{message}</div>;
}

export function ConfirmModal({ open, title, body, confirmLabel = "Confirm", danger, busy, onConfirm, onClose }: {
  open: boolean; title: string; body: React.ReactNode; confirmLabel?: string; danger?: boolean; busy?: boolean;
  onConfirm: () => void; onClose: () => void;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-3xl border border-neutral-800 bg-neutral-950 p-6 shadow-2xl">
        <h3 className="font-serif text-lg text-white">{title}</h3>
        <div className="mt-3 text-xs leading-relaxed text-neutral-400">{body}</div>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-full px-4 py-2 text-xs font-semibold text-neutral-400 hover:text-white cursor-pointer">Cancel</button>
          <button type="button" disabled={busy} onClick={onConfirm} className={`rounded-full px-4 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-50 ${danger ? "bg-rose-600 hover:bg-rose-500" : "bg-white !text-black hover:bg-neutral-200"}`}>
            {busy ? "Working..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

/** A confirm step that needs a written reason (kept in the moderation log and, where noted, sent to the host). */
export function ReasonModal({ open, title, body, confirmLabel = "Confirm", danger, busy, optional, error, onConfirm, onClose }: {
  open: boolean; title: string; body: React.ReactNode; confirmLabel?: string; danger?: boolean; busy?: boolean; optional?: boolean;
  error?: string | null; onConfirm: (reason: string) => void; onClose: () => void;
}) {
  const [reason, setReason] = React.useState("");
  React.useEffect(() => { if (open) setReason(""); }, [open]);
  if (!open) return null;
  const ok = optional ? true : reason.trim().length >= 5;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={title}>
      <div className="w-full max-w-md rounded-3xl border border-neutral-800 bg-neutral-950 p-6 shadow-2xl">
        <h3 className="font-serif text-lg text-white">{title}</h3>
        <div className="mt-3 text-xs leading-relaxed text-neutral-400">{body}</div>
        <label className="mt-4 block">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">{optional ? "Note (optional)" : "Reason"}</span>
          <textarea
            autoFocus
            rows={3}
            maxLength={1000}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={optional ? "Anything to record" : "At least 5 characters"}
            className="mt-2 w-full resize-none rounded-xl border border-neutral-800 bg-neutral-900 px-3 py-2 text-xs text-white outline-none focus:border-neutral-600"
          />
        </label>
        {error ? <p className="mt-2 text-xs text-rose-300">{error}</p> : null}
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-full px-4 py-2 text-xs font-semibold text-neutral-400 hover:text-white cursor-pointer">Cancel</button>
          <button type="button" disabled={busy || !ok} onClick={() => onConfirm(reason.trim())} className={`rounded-full px-4 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-50 ${danger ? "bg-rose-600 hover:bg-rose-500" : "bg-white !text-black hover:bg-neutral-200"}`}>
            {busy ? "Working..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

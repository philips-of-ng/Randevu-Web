import React, { useCallback, useEffect, useState } from "react";
import { Check, ChevronLeft, ChevronRight, ExternalLink, Eye, EyeOff, FileText, RefreshCw, X } from "lucide-react";
import { adminListKyc, getErrorMessage, getKycDocUrl, reviewKyc } from "../api/adminApi";
import type { KycDocument, KycDocumentUrl, KycStatus } from "../types";
import { ConfirmModal, EmptyState, ErrorBanner, Panel, StatusPill } from "../components/AdminUi";

const PAGE_SIZE = 20;
const FILTERS: { value: KycStatus; label: string }[] = [
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];

type Decision = "approved" | "rejected";

function formatDate(v?: string) {
  if (!v) return "-";
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? v : d.toLocaleString();
}
function formatBytes(n?: number) {
  if (!n || n <= 0) return "";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}
function maskId(v?: string) {
  if (!v) return "-";
  return v.length <= 4 ? "••••" : `${"•".repeat(Math.min(v.length - 4, 8))}${v.slice(-4)}`;
}
function organizerLabel(d: KycDocument) {
  const o = d.organizer;
  return o?.fullName || o?.username || o?.email || d.organizerId;
}

interface ViewerState {
  doc: KycDocument;
  link: KycDocumentUrl | null;
  expiresAt: number;
  loading: boolean;
  error: string | null;
}

export const OrganizersKycPage: React.FC = () => {
  const [status, setStatus] = useState<KycStatus>("pending");
  const [page, setPage] = useState(1);
  const [docs, setDocs] = useState<KycDocument[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [actingId, setActingId] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<KycDocument | null>(null);
  const [revealed, setRevealed] = useState<Set<string>>(new Set());
  const [viewer, setViewer] = useState<ViewerState | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async (s: KycStatus, p: number) => {
    setLoading(true); setError(null);
    try {
      const res = await adminListKyc({ status: s, page: p, limit: PAGE_SIZE });
      setDocs(res.items); setTotal(res.total); setTotalPages(Math.max(1, res.totalPages));
    } catch (e) {
      setDocs([]); setTotal(0); setTotalPages(1);
      setError(getErrorMessage(e, "Could not load KYC submissions."));
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(status, page); }, [load, status, page]);

  // Tick only while a signed link is open, for the expiry countdown.
  useEffect(() => {
    if (!viewer?.link) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [viewer?.link]);

  const fetchLink = useCallback(async (doc: KycDocument) => {
    setViewer((v) => ({ doc, link: v?.doc.id === doc.id ? v.link : null, expiresAt: v?.doc.id === doc.id ? v.expiresAt : 0, loading: true, error: null }));
    try {
      const link = await getKycDocUrl(doc.id);
      if (!link?.url) throw new Error("The server did not return a document link.");
      const ttl = (typeof link.expiresInSeconds === "number" ? link.expiresInSeconds : 120) * 1000;
      // Treat the link as expired a few seconds early to avoid opening a dead URL.
      setViewer({ doc, link, expiresAt: Date.now() + ttl - 5000, loading: false, error: null });
      setNow(Date.now());
      return link;
    } catch (e) {
      setViewer({ doc, link: null, expiresAt: 0, loading: false, error: getErrorMessage(e, "Could not get the document link.") });
      return null;
    }
  }, []);

  const openInNewTab = async () => {
    if (!viewer) return;
    // Open the window synchronously so popup blockers allow it, then point it at a fresh link if needed.
    const win = window.open("", "_blank");
    if (win) win.opener = null;
    const link = viewer.link && Date.now() < viewer.expiresAt ? viewer.link : await fetchLink(viewer.doc);
    if (link?.url && win) win.location.href = link.url;
    else win?.close();
  };

  const applyDecision = async (doc: KycDocument, decision: Decision) => {
    setActingId(doc.id); setError(null); setMsg(null);
    try {
      const res = await reviewKyc(doc.id, decision);
      const newStatus = String(res.kyc?.status || decision);
      const patch = (d: KycDocument): KycDocument => ({
        ...d,
        status: newStatus,
        updatedAt: res.kyc?.updatedAt ?? d.updatedAt,
        organizer: d.organizer ? { ...d.organizer, isVerified: res.isVerified ?? d.organizer.isVerified } : d.organizer,
      });
      // Other submissions by the same organizer share the organizer's verification state.
      const syncOrganizer = (d: KycDocument): KycDocument =>
        d.organizerId === doc.organizerId && d.organizer && res.isVerified
          ? { ...d, organizer: { ...d.organizer, isVerified: res.isVerified } }
          : d;

      if (newStatus !== status) {
        setDocs((list) => list.filter((d) => d.id !== doc.id).map(syncOrganizer));
        setTotal((t) => Math.max(0, t - 1));
      } else {
        setDocs((list) => list.map((d) => (d.id === doc.id ? patch(d) : syncOrganizer(d))));
      }
      setViewer((v) => (v && v.doc.id === doc.id ? { ...v, doc: patch(v.doc) } : v));
      setMsg(`${res.message || `KYC submission ${decision}`} · ${organizerLabel(doc)} is now ${res.isVerified ?? "updated"}.`);
    } catch (e) {
      setError(getErrorMessage(e, `Could not mark the submission as ${decision}.`));
    } finally {
      setActingId(null);
    }
  };

  // If reviews empty the current page but more submissions remain, fetch the next batch
  // (or step back a page) so the admin isn't left looking at a blank list.
  useEffect(() => {
    if (loading || docs.length > 0 || total === 0) return;
    if (page > 1) setPage((p) => p - 1);
    else void load(status, 1);
  }, [docs.length, loading, page, total, status, load]);

  const toggleReveal = (id: string) =>
    setRevealed((prev) => { const next = new Set(prev); if (next.has(id)) next.delete(id); else next.add(id); return next; });

  const decisionButtons = (doc: KycDocument, size: "sm" | "md" = "sm") => {
    const busy = actingId === doc.id;
    const pad = size === "md" ? "px-4 py-2" : "px-3 py-1.5";
    const s = String(doc.status).toLowerCase();
    return (
      <div className="flex items-center gap-2">
        <button type="button" disabled={busy || s === "approved"} onClick={() => void applyDecision(doc, "approved")}
          className={`inline-flex items-center gap-1.5 rounded-full bg-emerald-500/90 ${pad} text-[11px] font-semibold text-black hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer`}>
          <Check className="h-3.5 w-3.5" />{busy ? "Saving..." : "Approve"}
        </button>
        <button type="button" disabled={busy || s === "rejected"} onClick={() => setRejectTarget(doc)}
          className={`inline-flex items-center gap-1.5 rounded-full border border-rose-500/40 ${pad} text-[11px] font-semibold text-rose-300 hover:bg-rose-500/10 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer`}>
          <X className="h-3.5 w-3.5" />Reject
        </button>
      </div>
    );
  };

  const secondsLeft = viewer?.link ? Math.max(0, Math.ceil((viewer.expiresAt - now) / 1000)) : 0;
  const linkExpired = !!viewer?.link && secondsLeft === 0;
  const viewerMime = viewer?.link?.mimeType || viewer?.doc.mimeType || "";
  const isImage = viewerMime.startsWith("image/");
  const isPdf = viewerMime === "application/pdf" || /\.pdf$/i.test(viewer?.doc.fileName || "");

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-neutral-500">Admin / Organizers</p>
        <h1 className="mt-1 font-serif text-2xl font-normal tracking-tight text-white">Organizers & KYC</h1>
        <p className="mt-1 text-xs text-neutral-400">
          Review identity documents and approve or reject them. Approving verifies the organizer so they can publish events.
          Document links are signed, expire after about 2 minutes and are never stored.
        </p>
      </div>
      <ErrorBanner message={error} />
      {msg && <div className="rounded-2xl border border-emerald-500/30 bg-emerald-950/40 px-4 py-3 text-xs text-emerald-300">{msg}</div>}

      <Panel
        title="KYC Submissions"
        action={
          <div className="flex items-center gap-2">
            <div className="flex rounded-full border border-neutral-800 p-0.5">
              {FILTERS.map((f) => (
                <button key={f.value} type="button" onClick={() => { setStatus(f.value); setPage(1); setMsg(null); }}
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold cursor-pointer ${status === f.value ? "bg-white text-black" : "text-neutral-400 hover:text-white"}`}>
                  {f.label}
                </button>
              ))}
            </div>
            <button type="button" aria-label="Refresh" disabled={loading} onClick={() => void load(status, page)}
              className="rounded-full border border-neutral-800 p-1.5 text-neutral-300 hover:text-white disabled:opacity-50 cursor-pointer">
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        }
      >
        {loading && docs.length === 0 ? (
          <EmptyState message="Loading submissions..." />
        ) : docs.length === 0 ? (
          <EmptyState message={status === "pending" ? "No submissions waiting for review." : `No ${status} submissions.`} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-xs">
              <thead className="text-[10px] uppercase tracking-wider text-neutral-500">
                <tr className="border-b border-neutral-900">
                  <th className="py-2 pr-3 font-semibold">Organizer</th>
                  <th className="py-2 pr-3 font-semibold">ID</th>
                  <th className="py-2 pr-3 font-semibold">Document</th>
                  <th className="py-2 pr-3 font-semibold">Submitted</th>
                  <th className="py-2 pr-3 font-semibold">Status</th>
                  <th className="py-2 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {docs.map((d) => (
                  <tr key={d.id} className="border-b border-neutral-900 align-top last:border-b-0">
                    <td className="py-3 pr-3">
                      <p className="text-white">{organizerLabel(d)}</p>
                      <p className="text-[10px] text-neutral-500">{d.organizer?.email || d.organizerId}</p>
                      <div className="mt-1 flex items-center gap-1 text-[10px] text-neutral-500">Organizer: <StatusPill value={d.organizer?.isVerified} /></div>
                    </td>
                    <td className="py-3 pr-3">
                      <p className="text-neutral-300">{d.idType || "-"}</p>
                      <button type="button" onClick={() => toggleReveal(d.id)} className="mt-0.5 inline-flex items-center gap-1 font-mono text-[11px] text-neutral-400 hover:text-white cursor-pointer">
                        {revealed.has(d.id) ? d.idNumber || "-" : maskId(d.idNumber)}
                        {d.idNumber && (revealed.has(d.id) ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />)}
                      </button>
                    </td>
                    <td className="py-3 pr-3">
                      <button type="button" onClick={() => void fetchLink(d)} className="inline-flex items-center gap-1.5 text-neutral-200 hover:text-white cursor-pointer">
                        <FileText className="h-3.5 w-3.5" /><span className="max-w-[180px] truncate underline-offset-2 hover:underline">{d.fileName || "View document"}</span>
                      </button>
                      <p className="text-[10px] text-neutral-500">{[d.mimeType, formatBytes(d.bytes)].filter(Boolean).join(" · ")}</p>
                    </td>
                    <td className="py-3 pr-3 text-neutral-400">{formatDate(d.uploadedAt || d.createdAt)}</td>
                    <td className="py-3 pr-3"><StatusPill value={d.status} /></td>
                    <td className="py-3">
                      <div className="flex justify-end gap-2">
                        <button type="button" onClick={() => void fetchLink(d)} className="inline-flex items-center gap-1.5 rounded-full border border-neutral-800 px-3 py-1.5 text-[11px] font-semibold text-neutral-200 hover:border-neutral-600 cursor-pointer">
                          <Eye className="h-3.5 w-3.5" />View
                        </button>
                        {decisionButtons(d)}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="mt-4 flex items-center justify-between text-[11px] text-neutral-500">
          <span>{total} {status} submission{total === 1 ? "" : "s"}</span>
          <div className="flex items-center gap-2">
            <button type="button" aria-label="Previous page" disabled={page <= 1 || loading} onClick={() => setPage((p) => p - 1)} className="rounded-full border border-neutral-800 p-1.5 disabled:opacity-40 cursor-pointer"><ChevronLeft className="h-3.5 w-3.5" /></button>
            <span>Page {page} of {totalPages}</span>
            <button type="button" aria-label="Next page" disabled={page >= totalPages || loading} onClick={() => setPage((p) => p + 1)} className="rounded-full border border-neutral-800 p-1.5 disabled:opacity-40 cursor-pointer"><ChevronRight className="h-3.5 w-3.5" /></button>
          </div>
        </div>
      </Panel>

      {viewer && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm" onClick={() => setViewer(null)}>
          <div className="flex max-h-[92vh] w-full max-w-4xl flex-col rounded-3xl border border-neutral-800 bg-neutral-950 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-neutral-900 p-5">
              <div className="min-w-0">
                <h3 className="truncate font-serif text-lg text-white">{organizerLabel(viewer.doc)}</h3>
                <p className="mt-0.5 text-[11px] text-neutral-400">
                  {viewer.doc.idType || "ID"} · <span className="font-mono">{viewer.doc.idNumber || "-"}</span> · {viewer.doc.fileName || "document"}
                </p>
                <div className="mt-1.5 flex items-center gap-2 text-[10px] text-neutral-500">
                  Submission <StatusPill value={viewer.doc.status} /> Organizer <StatusPill value={viewer.doc.organizer?.isVerified} />
                </div>
              </div>
              <div className="flex items-center gap-2">
                {decisionButtons(viewer.doc, "md")}
                <button type="button" aria-label="Close" onClick={() => setViewer(null)} className="rounded-full p-2 text-neutral-400 hover:text-white cursor-pointer"><X className="h-4 w-4" /></button>
              </div>
            </div>

            <div className="min-h-[300px] flex-1 overflow-auto bg-neutral-900/40 p-4">
              {viewer.loading && !viewer.link ? (
                <EmptyState message="Getting a secure link..." />
              ) : viewer.error ? (
                <div className="space-y-3">
                  <ErrorBanner message={viewer.error} />
                  <button type="button" onClick={() => void fetchLink(viewer.doc)} className="rounded-full border border-neutral-800 px-3 py-1.5 text-[11px] font-semibold text-neutral-200 cursor-pointer">Try again</button>
                </div>
              ) : linkExpired ? (
                <div className="flex flex-col items-center gap-3 py-16 text-center text-xs text-neutral-400">
                  <p>The secure link expired. Get a new one to keep viewing.</p>
                  <button type="button" onClick={() => void fetchLink(viewer.doc)} className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-[11px] font-semibold text-black cursor-pointer"><RefreshCw className="h-3.5 w-3.5" />Reload document</button>
                </div>
              ) : viewer.link && isImage ? (
                <img src={viewer.link.url} alt={viewer.doc.fileName || "KYC document"} referrerPolicy="no-referrer" className="mx-auto max-h-[70vh] rounded-xl object-contain" />
              ) : viewer.link && isPdf ? (
                <iframe title="KYC document" src={viewer.link.url} referrerPolicy="no-referrer" className="h-[70vh] w-full rounded-xl bg-white" />
              ) : viewer.link ? (
                <EmptyState message="This file type can't be previewed here. Open it in a new tab." />
              ) : null}
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-neutral-900 px-5 py-3 text-[11px] text-neutral-500">
              <span>{viewer.link && !linkExpired ? `Link expires in ${secondsLeft}s` : viewer.loading ? "Refreshing link..." : ""}</span>
              <button type="button" disabled={viewer.loading} onClick={() => void openInNewTab()} className="inline-flex items-center gap-1.5 rounded-full border border-neutral-800 px-3 py-1.5 font-semibold text-neutral-200 hover:border-neutral-600 disabled:opacity-50 cursor-pointer">
                <ExternalLink className="h-3.5 w-3.5" />Open in new tab
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={!!rejectTarget}
        danger
        title="Reject this submission?"
        confirmLabel="Reject"
        busy={!!rejectTarget && actingId === rejectTarget.id}
        body={
          <>
            <p>{rejectTarget ? organizerLabel(rejectTarget) : ""}'s {rejectTarget?.idType || "ID"} will be marked as rejected.</p>
            <p className="mt-2">If they have no other pending or approved submission, they go back to unverified and can't publish events until they submit again. You can approve it later if this was a mistake.</p>
          </>
        }
        onClose={() => setRejectTarget(null)}
        onConfirm={() => {
          const target = rejectTarget;
          if (!target) return;
          void applyDecision(target, "rejected").finally(() => setRejectTarget(null));
        }}
      />
    </div>
  );
};
export default OrganizersKycPage;

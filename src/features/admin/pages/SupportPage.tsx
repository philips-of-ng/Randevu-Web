import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { RefreshCw, Search, Send } from "lucide-react";
import { ApiError } from "@/lib/api-client";
import {
  STATUS_LABEL,
  SUPPORT_CATEGORIES,
  adminGetSupport,
  adminListSupport,
  adminReplySupport,
  adminSetSupportStatus,
  categoryLabel,
  type SupportRequest,
  type SupportStatus,
} from "@/features/support/api";
import { EmptyState, ErrorBanner, Panel, StatusPill } from "../components/AdminUi";

const STATUSES: SupportStatus[] = ["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"];
const message = (e: unknown, fallback: string) =>
  e instanceof ApiError && e.status === 404 ? "The support inbox isn't available on the API yet." : e instanceof Error ? e.message : fallback;

/** Support inbox: requests from customers and hosts, with replies emailed to them. */
export const SupportPage: React.FC = () => {
  const [sp, setSp] = useSearchParams();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("OPEN");
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(1);
  const [list, setList] = useState<SupportRequest[]>([]);
  const [pages, setPages] = useState({ total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [current, setCurrent] = useState<SupportRequest | null>(null);
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await adminListSupport({ q: q.trim() || undefined, status: status || undefined, category: category || undefined, page, limit: 25 });
      setList(r.data);
      setPages({ total: r.pagination.total, totalPages: r.pagination.totalPages });
    } catch (e) {
      setError(message(e, "Support requests didn't load."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(() => void load(), 300);
    return () => clearTimeout(t);
  }, [q, status, category, page]); // eslint-disable-line

  const open = async (id: string) => {
    try {
      setError(null);
      setCurrent(await adminGetSupport(id));
      setSp({ id }, { replace: true });
    } catch (e) {
      setError(message(e, "That request didn't open."));
    }
  };

  useEffect(() => {
    const id = sp.get("id");
    if (id) void open(id);
  }, []); // eslint-disable-line

  const sendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!current || !reply.trim()) return;
    try {
      setBusy(true);
      await adminReplySupport(current.id, reply.trim());
      setReply("");
      await open(current.id);
      void load();
    } catch (err) {
      setError(message(err, "The reply didn't send."));
    } finally {
      setBusy(false);
    }
  };

  const changeStatus = async (next: SupportStatus) => {
    if (!current) return;
    try {
      setBusy(true);
      await adminSetSupportStatus(current.id, next);
      setCurrent({ ...current, status: next });
      void load();
    } catch (err) {
      setError(message(err, "The status didn't change."));
    } finally {
      setBusy(false);
    }
  };

  const select = "rounded-full border border-neutral-800 bg-neutral-950 px-3 py-2 text-xs text-white outline-none";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl text-white">Support</h1>
          <p className="mt-1 text-xs text-neutral-500">Replies are emailed to the customer and shown in their Help Center history.</p>
        </div>
        <button type="button" onClick={() => void load()} className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-neutral-800 px-3 py-2 text-xs text-neutral-300 hover:text-white">
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
        </button>
      </div>

      <ErrorBanner message={error} />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <Panel
          title={`Requests${pages.total ? ` (${pages.total})` : ""}`}
          action={
            <div className="flex flex-wrap gap-2">
              <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className={select} aria-label="Status">
                <option value="">All statuses</option>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>{STATUS_LABEL[s]}</option>
                ))}
              </select>
              <select value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }} className={select} aria-label="Category">
                <option value="">All topics</option>
                {SUPPORT_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </select>
            </div>
          }
        >
          <label className="relative mb-3 block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-500" />
            <input
              value={q}
              onChange={(e) => { setQ(e.target.value); setPage(1); }}
              placeholder="Reference, email, subject…"
              className="w-full rounded-full border border-neutral-800 bg-neutral-950 py-2 pl-9 pr-3 text-xs text-white outline-none placeholder:text-neutral-600 focus:border-neutral-600"
            />
          </label>
          {loading && !list.length ? (
            <div className="h-24 animate-pulse rounded-2xl bg-neutral-900" />
          ) : list.length === 0 ? (
            <EmptyState message="No requests match." />
          ) : (
            <ul className="divide-y divide-neutral-900">
              {list.map((r) => (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={() => void open(r.id)}
                    className={`flex w-full cursor-pointer items-start justify-between gap-3 px-2 py-3 text-left transition hover:bg-neutral-900/60 ${current?.id === r.id ? "bg-neutral-900" : ""}`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-white">{r.subject}</p>
                      <p className="mt-0.5 truncate text-[11px] text-neutral-500">
                        <span className="font-mono">{r.reference}</span> · {categoryLabel(r.category)} · {r.email}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <StatusPill value={r.status} />
                      <p className="mt-1 text-[10px] text-neutral-600">{new Date(r.updatedAt).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {pages.totalPages > 1 && (
            <div className="mt-3 flex items-center justify-between text-xs text-neutral-400">
              <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="cursor-pointer disabled:opacity-40">Previous</button>
              <span>Page {page} of {pages.totalPages}</span>
              <button type="button" disabled={page >= pages.totalPages} onClick={() => setPage((p) => p + 1)} className="cursor-pointer disabled:opacity-40">Next</button>
            </div>
          )}
        </Panel>

        <Panel title={current ? current.subject : "Request"}>
          {!current ? (
            <EmptyState message="Choose a request to read and reply." />
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-neutral-400">
                <span className="font-mono text-white">{current.reference}</span>
                <span>· {categoryLabel(current.category)}</span>
                <span>· {current.name ? `${current.name} ` : ""}&lt;{current.email}&gt;</span>
                {current.orderId && <span>· Order <span className="font-mono">{current.orderId}</span></span>}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {STATUSES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    disabled={busy || current.status === s}
                    onClick={() => void changeStatus(s)}
                    className={`cursor-pointer rounded-full border px-3 py-1 text-[11px] font-semibold transition disabled:cursor-default ${
                      current.status === s ? "border-white bg-white text-black" : "border-neutral-800 text-neutral-400 hover:text-white"
                    }`}
                  >
                    {STATUS_LABEL[s]}
                  </button>
                ))}
              </div>
              <ol className="max-h-[50vh] space-y-3 overflow-y-auto pr-1">
                <li className="rounded-2xl bg-neutral-900/70 p-4 text-sm leading-relaxed text-neutral-200">
                  <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-500">
                    Customer · {new Date(current.createdAt).toLocaleString()}
                  </p>
                  <p className="whitespace-pre-wrap break-words">{current.message}</p>
                </li>
                {current.replies.map((r) => (
                  <li key={r.id} className={`rounded-2xl p-4 text-sm leading-relaxed ${r.fromStaff ? "border border-[#E8202A]/30 bg-[#1a0b0c] text-neutral-100" : "bg-neutral-900/70 text-neutral-200"}`}>
                    <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-500">
                      {r.fromStaff ? r.authorName || "Support" : "Customer"} · {new Date(r.createdAt).toLocaleString()}
                    </p>
                    <p className="whitespace-pre-wrap break-words">{r.body}</p>
                  </li>
                ))}
              </ol>
              {current.status !== "CLOSED" && (
                <form onSubmit={sendReply} className="space-y-2">
                  <textarea
                    value={reply}
                    onChange={(e) => setReply(e.target.value.slice(0, 4000))}
                    rows={4}
                    placeholder="Write a reply. It's emailed to the customer."
                    className="w-full resize-y rounded-2xl border border-neutral-800 bg-neutral-950 p-3 text-sm text-white outline-none placeholder:text-neutral-600 focus:border-neutral-600"
                  />
                  <button type="submit" disabled={busy || !reply.trim()} className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-semibold text-black hover:bg-neutral-200 disabled:opacity-40">
                    <Send className="h-3.5 w-3.5" /> {busy ? "Sending…" : "Send reply"}
                  </button>
                </form>
              )}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
};

export default SupportPage;

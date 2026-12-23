import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Search, Copy, RefreshCw } from "lucide-react";
import { adminListOrders, getErrorMessage, getOrderById } from "../api/adminApi";
import type { AdminOrder } from "../types";
import { ErrorBanner, Panel, StatusPill, EmptyState } from "../components/AdminUi";

const money = (n: unknown, currency = "USD") => {
  const v = typeof n === "number" ? n : parseFloat(String(n ?? ""));
  return Number.isFinite(v) ? `$${v.toFixed(2)} ${currency.toUpperCase()}` : "—";
};

export const OrdersPage: React.FC = () => {
  const [sp, setSp] = useSearchParams();
  const [q, setQ] = useState(sp.get("q") || "");
  const [status, setStatus] = useState(sp.get("status") || "");
  const [page, setPage] = useState(1);
  const [list, setList] = useState<AdminOrder[]>([]);
  const [pages, setPages] = useState({ total: 0, totalPages: 1 });
  const [listLoading, setListLoading] = useState(true);
  const [order, setOrder] = useState<AdminOrder | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadList = async () => {
    setListLoading(true);
    setError(null);
    try {
      const r = await adminListOrders({ q: q.trim() || undefined, status, page, limit: 25 });
      setList(r.items);
      setPages({ total: r.total, totalPages: r.totalPages });
    } catch (e) {
      setError(getErrorMessage(e, "Failed to load orders."));
    } finally {
      setListLoading(false);
    }
  };

  // Search runs on the server; wait for typing to pause.
  useEffect(() => {
    const t = setTimeout(() => void loadList(), 300);
    return () => clearTimeout(t);
  }, [q, status, page]); // eslint-disable-line

  const open = async (id: string) => {
    setLoading(true);
    setError(null);
    try {
      setOrder(await getOrderById(id));
      setSp({ orderId: id }, { replace: true });
    } catch (e) {
      setError(getErrorMessage(e, "Order not found or access denied."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const id = sp.get("orderId");
    if (id) void open(id);
  }, []); // eslint-disable-line

  const copy = async (v?: string) => {
    if (v) await navigator.clipboard.writeText(v);
  };

  const row = list.find((o) => o.id === order?.id);
  const buyer = order?.user || order?.buyer || row?.user;
  const buyerName = (buyer as { fullName?: string; name?: string } | undefined)?.fullName || (buyer as { name?: string } | undefined)?.name;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-neutral-500">Admin / Orders</p>
          <h1 className="mt-1 font-serif text-2xl font-normal tracking-tight text-white">Orders</h1>
          <p className="mt-1 text-xs text-neutral-400">Every order on the platform. Search by buyer, event, order ID or Stripe ID (pi_… / cs_…).</p>
        </div>
        <button type="button" onClick={() => void loadList()} className="inline-flex items-center gap-2 rounded-full border border-neutral-800 px-4 py-2 text-xs font-semibold text-neutral-300 hover:text-white cursor-pointer">
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>
      <ErrorBanner message={error} />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <Panel title="Orders" className="xl:col-span-7" action={<span className="text-[10px] text-neutral-500">{pages.total.toLocaleString()} total</span>}>
          <div className="mb-3 flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-500" />
              <input
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
                placeholder="Buyer, event, order ID, pi_… or cs_…"
                className="w-full rounded-xl border border-neutral-800 bg-neutral-900 py-2 pl-9 pr-3 text-xs text-white outline-none focus:border-neutral-600"
              />
            </div>
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              aria-label="Status"
              className="rounded-xl border border-neutral-800 bg-neutral-900 px-3 py-2 text-xs text-white outline-none [color-scheme:dark]"
            >
              <option value="">All statuses</option>
              {["PAID", "PENDING", "CANCELLED", "EXPIRED"].map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          {listLoading ? (
            <div className="text-xs text-neutral-500">Loading orders...</div>
          ) : list.length === 0 ? (
            <EmptyState message="No orders match." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-neutral-800 text-neutral-400">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Buyer</th>
                    <th className="py-2 pr-3 font-medium">Event</th>
                    <th className="py-2 pr-3 font-medium">Status</th>
                    <th className="py-2 pr-3 font-medium text-right">Total</th>
                    <th className="py-2 font-medium">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-900">
                  {list.map((o) => (
                    <tr key={o.id} onClick={() => void open(o.id)} className={`cursor-pointer hover:bg-neutral-900/50 ${order?.id === o.id ? "bg-neutral-900/60" : ""}`}>
                      <td className="py-3 pr-3">
                        <p className="font-medium text-white">{o.user?.fullName || "—"}</p>
                        <p className="text-[10px] text-neutral-500">{o.user?.email}</p>
                      </td>
                      <td className="py-3 pr-3 text-neutral-300">
                        <p className="max-w-[200px] truncate">{o.event?.title || "—"}</p>
                        <p className="text-[10px] text-neutral-500">{o.quantity ? `${o.quantity} ticket${o.quantity === 1 ? "" : "s"}` : ""}</p>
                      </td>
                      <td className="py-3 pr-3">
                        <StatusPill value={o.status} />
                      </td>
                      <td className="py-3 pr-3 text-right tabular-nums text-neutral-300">{money(o.totalAmount, o.currency)}</td>
                      <td className="py-3 text-neutral-400">{o.createdAt ? new Date(o.createdAt).toLocaleDateString() : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {pages.totalPages > 1 && (
                <div className="mt-3 flex items-center justify-between text-[11px] text-neutral-400">
                  <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-full border border-neutral-800 px-3 py-1.5 disabled:opacity-40 cursor-pointer">
                    Previous
                  </button>
                  <span>
                    Page {page} of {pages.totalPages}
                  </span>
                  <button type="button" disabled={page >= pages.totalPages} onClick={() => setPage((p) => p + 1)} className="rounded-full border border-neutral-800 px-3 py-1.5 disabled:opacity-40 cursor-pointer">
                    Next
                  </button>
                </div>
              )}
            </div>
          )}
        </Panel>

        <Panel title="Order detail" className="xl:col-span-5" action={order ? <StatusPill value={order.status} /> : undefined}>
          {loading ? (
            <div className="text-xs text-neutral-500">Loading order...</div>
          ) : !order ? (
            <EmptyState message="Select an order to see its details." />
          ) : (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {[
                  ["Order ID", order.id],
                  ["Total", money(order.totalAmount ?? row?.totalAmount, order.currency || row?.currency)],
                  ["Platform fee", money(order.platformFee ?? row?.platformFee)],
                  ["Organizer share", money(order.organizerShare ?? row?.organizerShare)],
                  ["Created", order.createdAt ? new Date(order.createdAt).toLocaleString() : "—"],
                  ["Buyer", String(buyerName || buyer?.email || "—")],
                  ["Buyer email", String(buyer?.email || "—")],
                  ["Event", String(order.event?.title || order.event?.id || "—")],
                  ["Payment intent ID", String(order.paymentIntentId || row?.paymentIntentId || "—")],
                ].map(([k, v]) => (
                  <div key={String(k)} className="rounded-xl border border-neutral-800 bg-neutral-900/40 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] text-neutral-500">{k}</p>
                      {String(k).includes("ID") && v !== "—" && (
                        <button type="button" aria-label={`Copy ${k}`} onClick={() => void copy(String(v))} className="text-neutral-500 hover:text-white cursor-pointer">
                          <Copy className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                    <p className="mt-1 break-all font-mono text-[11px] text-neutral-200">{String(v)}</p>
                  </div>
                ))}
              </div>
              {row?.items && row.items.length > 0 && (
                <div>
                  <p className="mb-2 text-[11px] font-semibold text-neutral-400">Items</p>
                  {row.items.map((it, i) => (
                    <div key={i} className="flex justify-between border-b border-neutral-900 py-2 text-neutral-200 last:border-b-0">
                      <span>{it.tier || "Ticket"}</span>
                      <span className="tabular-nums text-neutral-400">× {it.quantity ?? 0}</span>
                    </div>
                  ))}
                </div>
              )}
              <details>
                <summary className="cursor-pointer text-[11px] font-semibold text-neutral-400">Raw payload</summary>
                <pre className="mt-2 max-h-72 overflow-auto rounded-2xl border border-neutral-800 bg-black/60 p-4 text-[10px] leading-relaxed text-neutral-300">
                  {JSON.stringify(order, null, 2)}
                </pre>
              </details>
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
};
export default OrdersPage;

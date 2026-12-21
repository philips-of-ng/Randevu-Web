import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Search, Copy } from "lucide-react";
import { getErrorMessage, getOrderById } from "../api/adminApi";
import type { AdminOrder } from "../types";
import { ErrorBanner, Panel, StatusPill, EmptyState } from "../components/AdminUi";

export const OrdersPage: React.FC = () => {
  const [sp, setSp] = useSearchParams();
  const [orderId, setOrderId] = useState(sp.get("orderId") || "");
  const [order, setOrder] = useState<AdminOrder | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lookup = async (id: string) => {
    if (!id.trim()) return;
    setLoading(true); setError(null); setOrder(null);
    try {
      const o = await getOrderById(id.trim());
      setOrder(o);
      setSp({ orderId: id.trim() }, { replace: true });
    } catch (e) { setError(getErrorMessage(e, "Order not found or access denied.")); }
    finally { setLoading(false); }
  };

  useEffect(() => { const id = sp.get("orderId"); if (id) void lookup(id); }, []); // eslint-disable-line

  const copy = async (v?: string) => { if (v) await navigator.clipboard.writeText(v); };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-neutral-500">Admin / Orders</p>
        <h1 className="mt-1 font-serif text-2xl font-normal tracking-tight text-white">Orders Inspector</h1>
        <p className="mt-1 text-xs text-neutral-400">Lookup any order by ID (ADMIN-privileged). Shows status, buyer, line items, and raw IDs.</p>
      </div>
      <ErrorBanner message={error} />

      <Panel title="Lookup Order">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-500" />
            <input value={orderId} onChange={(e) => setOrderId(e.target.value)} placeholder="Order ID..." className="w-full rounded-xl border border-neutral-800 bg-neutral-900 py-2.5 pl-9 pr-3 text-xs text-white outline-none focus:border-neutral-600" />
          </div>
          <button type="button" disabled={loading} onClick={() => void lookup(orderId)} className="rounded-xl bg-white px-4 py-2.5 text-xs font-semibold text-black disabled:opacity-50 cursor-pointer">{loading ? "Loading..." : "Inspect"}</button>
        </div>
      </Panel>

      {!order ? <EmptyState message="Enter an order ID to inspect." /> : (
        <Panel title="Order Detail" action={<StatusPill value={order.status} />}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
            {[
              ["Order ID", order.id],
              ["Status", String(order.status || "—")],
              ["Total", typeof order.totalAmount === "number" ? `$${order.totalAmount.toFixed(2)} ${(order.currency || "USD").toUpperCase()}` : "—"],
              ["Created", order.createdAt ? new Date(order.createdAt).toLocaleString() : "—"],
              ["Buyer", String(order.buyer?.name || order.buyer?.email || "—")],
              ["Buyer Email", String(order.buyer?.email || "—")],
              ["Buyer ID", String(order.buyer?.id || "—")],
              ["Event", String(order.event?.title || order.event?.id || "—")],
            ].map(([k, v]) => (
              <div key={String(k)} className="rounded-xl border border-neutral-800 bg-neutral-900/40 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] text-neutral-500">{k}</p>
                  {String(k).includes("ID") && <button type="button" onClick={() => void copy(String(v))} className="text-neutral-500 hover:text-white cursor-pointer"><Copy className="h-3 w-3" /></button>}
                </div>
                <p className="mt-1 break-all font-mono text-[11px] text-neutral-200">{String(v)}</p>
              </div>
            ))}
          </div>
          <div className="mt-4">
            <p className="mb-2 text-[11px] font-semibold text-neutral-400">Line Items / Raw Payload</p>
            <pre className="max-h-72 overflow-auto rounded-2xl border border-neutral-800 bg-black/60 p-4 text-[10px] leading-relaxed text-neutral-300">{JSON.stringify(order, null, 2)}</pre>
          </div>
        </Panel>
      )}
    </div>
  );
};
export default OrdersPage;

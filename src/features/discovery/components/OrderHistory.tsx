import React from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Receipt } from "lucide-react";
import { apiClient } from "@/lib/api-client";
import { useAuth } from "@/context/AuthContext";

interface OrderLine {
  name: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

interface PastOrder {
  id: string;
  createdAt: string;
  total: number;
  currency: string;
  refunded: boolean;
  lines: OrderLine[];
  event: { id: string; title: string; venue?: string; city?: string; startDate?: string };
}

const num = (v: unknown) => parseFloat(String(v ?? 0)) || 0;

function toOrder(raw: any): PastOrder {
  const tickets: any[] = Array.isArray(raw?.tickets) ? raw.tickets : [];
  return {
    id: String(raw?.id),
    createdAt: raw?.createdAt,
    total: num(raw?.totalAmount ?? raw?.grossAmount),
    currency: String(raw?.currency || "USD").toUpperCase(),
    refunded: tickets.length > 0 && tickets.every((t) => String(t?.status).toUpperCase() === "REFUNDED"),
    lines: (Array.isArray(raw?.orderItems) ? raw.orderItems : []).map((it: any) => ({
      name: it?.ticketTier?.name || "Ticket",
      quantity: Number(it?.quantity) || 0,
      unitPrice: num(it?.unitPrice),
      subtotal: num(it?.subtotal),
    })),
    event: {
      id: raw?.event?.id || raw?.eventId || "",
      title: raw?.event?.title || "Event",
      venue: raw?.event?.venue,
      city: raw?.event?.city,
      startDate: raw?.event?.startDate,
    },
  };
}

const money = (n: number, currency: string) =>
  new Intl.NumberFormat(undefined, { style: "currency", currency }).format(n);

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Opens a printable receipt; the browser's print dialog can also save it as PDF. */
function printReceipt(o: PastOrder, buyer: { name: string; email: string }) {
  const w = window.open("", "_blank", "width=720,height=900");
  if (!w) return;
  const when = o.event.startDate
    ? new Date(o.event.startDate).toLocaleString(undefined, { dateStyle: "full", timeStyle: "short" })
    : "";
  const rows = o.lines
    .map(
      (l) =>
        `<tr><td>${l.quantity} × ${esc(l.name)}</td><td class="r">${money(l.unitPrice, o.currency)}</td><td class="r">${money(l.subtotal, o.currency)}</td></tr>`,
    )
    .join("");
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Receipt ${esc(o.id.slice(0, 8))}</title>
<style>
body{font-family:Manrope,Arial,sans-serif;color:#111;max-width:620px;margin:40px auto;padding:0 24px}
.brand{font:700 22px Georgia,serif;letter-spacing:.02em}.brand span{color:#E8202A}
h1{font:400 34px Georgia,serif;margin:28px 0 4px}.muted{color:#666;font-size:13px}
table{width:100%;border-collapse:collapse;margin-top:24px;font-size:14px}
th{text-align:left;font-size:11px;letter-spacing:.15em;text-transform:uppercase;color:#777;border-bottom:1px solid #ddd;padding:8px 0}
td{padding:10px 0;border-bottom:1px solid #eee}.r{text-align:right}
.total td{font-weight:700;font-size:16px;border-bottom:0;padding-top:16px}
.box{margin-top:24px;padding:16px;background:#f4efe6;font-size:14px;line-height:1.6}
.stamp{display:inline-block;margin-top:12px;border:2px solid #E8202A;color:#E8202A;padding:2px 10px;font-weight:700;letter-spacing:.1em}
@media print{button{display:none}}
</style></head><body>
<div class="brand">Randévu<span>.</span></div>
<h1>Receipt</h1>
<div class="muted">Order ${esc(o.id)}<br>Paid ${new Date(o.createdAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</div>
${o.refunded ? '<div class="stamp">REFUNDED</div>' : ""}
<div class="box"><strong>${esc(o.event.title)}</strong><br>${esc(when)}<br>${esc([o.event.venue, o.event.city].filter(Boolean).join(", "))}</div>
<table><thead><tr><th>Item</th><th class="r">Price</th><th class="r">Amount</th></tr></thead>
<tbody>${rows}<tr class="total"><td>Total</td><td></td><td class="r">${money(o.total, o.currency)}</td></tr></tbody></table>
<p class="muted" style="margin-top:28px">Billed to ${esc(buyer.name)} (${esc(buyer.email)}). Card payments are processed by Stripe.</p>
<button onclick="window.print()" style="margin-top:20px;padding:12px 20px;background:#E8202A;color:#fff;border:0;font-weight:700;cursor:pointer">Print or save as PDF</button>
</body></html>`);
  w.document.close();
}

/** GET /orders/my-orders: paid orders with a printable receipt each. */
export const OrderHistory: React.FC = () => {
  const { user } = useAuth();
  const { data: orders = [], isLoading, isError } = useQuery({
    queryKey: ["my-orders", user?.id],
    enabled: Boolean(user),
    queryFn: async () => {
      const res = await apiClient.get("/orders/my-orders");
      const list = res.data?.data || res.data || [];
      return (Array.isArray(list) ? list : [])
        .filter((o: any) => String(o?.status).toUpperCase() === "PAID")
        .map(toOrder);
    },
    staleTime: 60_000,
  });

  const buyer = { name: user?.fullName || user?.username || "", email: user?.email || "" };

  return (
    <section className="mt-14">
      <h2 className="mb-2 font-serif text-3xl text-white">Orders & receipts</h2>
      {isLoading ? (
        <div className="h-20 animate-pulse bg-white/[0.04]" />
      ) : isError ? (
        <p className="border-t border-white/[0.07] py-5 text-[14px] text-neutral-500">Your orders couldn't load right now.</p>
      ) : orders.length === 0 ? (
        <p className="border-t border-white/[0.07] py-5 text-[14px] text-neutral-500">Orders you pay for show up here, with a receipt for each.</p>
      ) : (
        <ul className="border-b border-white/[0.07]">
          {orders.map((o) => {
            const count = o.lines.reduce((n, l) => n + l.quantity, 0);
            return (
              <li key={o.id} className="grid grid-cols-[1fr_auto] items-center gap-4 border-t border-white/[0.07] py-4">
                <div className="min-w-0">
                  {o.event.id ? (
                    <Link to={`/events/${encodeURIComponent(o.event.id)}`} className="block truncate text-[15px] font-semibold text-white hover:underline">
                      {o.event.title}
                    </Link>
                  ) : (
                    <p className="truncate text-[15px] font-semibold text-white">{o.event.title}</p>
                  )}
                  <p className="mt-0.5 text-[12px] text-neutral-500">
                    {new Date(o.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })} · {count}{" "}
                    {count === 1 ? "ticket" : "tickets"} · {o.total > 0 ? money(o.total, o.currency) : "Free"}
                    {o.refunded && <span className="ml-2 font-bold uppercase tracking-[0.12em] text-[#ff4d55]">Refunded</span>}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => printReceipt(o, buyer)}
                  className="inline-flex cursor-pointer items-center gap-1.5 text-[12px] font-semibold text-neutral-300 transition hover:text-white"
                >
                  <Receipt className="h-3.5 w-3.5" /> Receipt
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};

export default OrderHistory;

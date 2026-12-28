import React from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Receipt, Ticket } from "lucide-react";
import { apiClient } from "@/lib/api-client";
import { useAuth } from "@/context/AuthContext";
import { money, printReceipt, type ReceiptOrder } from "@/lib/receipt";

interface OrderLine {
  name: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

interface PastOrder extends ReceiptOrder {
  id: string;
  createdAt: string;
  total: number;
  currency: string;
  refunded: boolean;
  /** Private link to this order's tickets (/t/<token>); works signed out too. */
  accessToken?: string;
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
    accessToken: typeof raw?.accessToken === "string" && raw.accessToken ? raw.accessToken : undefined,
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
                <div className="flex shrink-0 items-center gap-4">
                  {o.accessToken && !o.refunded && (
                    <Link
                      to={`/t/${encodeURIComponent(o.accessToken)}`}
                      className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-neutral-300 transition hover:text-white"
                    >
                      <Ticket className="h-3.5 w-3.5" /> Tickets
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => printReceipt(o, buyer)}
                    className="inline-flex cursor-pointer items-center gap-1.5 text-[12px] font-semibold text-neutral-300 transition hover:text-white"
                  >
                    <Receipt className="h-3.5 w-3.5" /> Receipt
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};

export default OrderHistory;

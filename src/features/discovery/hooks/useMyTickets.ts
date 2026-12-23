import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";

export type TicketState = "ready" | "checked-in" | "refunded";

export interface WalletTicket {
  id: string;
  ticketCode: string;
  qrPayload: string;
  tierName: string;
  state: TicketState;
  checkedInAt: string | null;
  eventId: string;
  eventTitle: string;
  flyerUrl?: string;
  startDate?: string;
  city?: string;
  address?: string;
  isVirtual: boolean;
}

function toWalletTicket(raw: any): WalletTicket {
  const evt = raw?.event || {};
  const status = String(raw?.status || "VALID").toUpperCase();
  return {
    id: String(raw?.id),
    ticketCode: raw?.ticketCode || "",
    qrPayload: raw?.qrPayload || raw?.ticketCode || "",
    tierName: raw?.tierName || "General admission",
    state: status === "USED" || status === "CHECKED_IN" ? "checked-in" : status === "REFUNDED" ? "refunded" : "ready",
    checkedInAt: raw?.checkedInAt || null,
    eventId: evt?.id || raw?.eventId || "",
    eventTitle: evt?.title || "Event",
    flyerUrl: evt?.flyerUrl || evt?.bannerUrl || undefined,
    startDate: evt?.startDate || undefined,
    city: evt?.location?.city || evt?.city || undefined,
    address: evt?.location?.streetAddress || evt?.address || undefined,
    isVirtual: Boolean(evt?.location?.isVirtual ?? evt?.isVirtual),
  };
}

/** GET /tickets/me: the signed-in attendee's tickets, newest first. */
export function useMyTickets() {
  return useQuery({
    queryKey: ["my-tickets"],
    queryFn: async () => {
      const res = await apiClient.get("/tickets/me");
      const body = res.data;
      const list = body?.data?.tickets || body?.data || body?.tickets || body || [];
      return Array.isArray(list) ? list.map(toWalletTicket) : [];
    },
    staleTime: 30_000,
  });
}

/** Past = checked in, refunded, or the event started more than 12 hours ago. */
export function isTicketPast(t: WalletTicket, now = Date.now()) {
  if (t.state !== "ready") return true;
  const start = t.startDate ? new Date(t.startDate).getTime() : NaN;
  return Number.isFinite(start) && start < now - 12 * 60 * 60 * 1000;
}

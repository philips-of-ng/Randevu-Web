import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import { useAuth } from "@/context/AuthContext";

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
  latitude?: number | null;
  longitude?: number | null;
  /** The order's private link token; lets the ticket be added to Apple Wallet. */
  accessToken?: string;
  /** Someone else bought this ticket and passed it to this user. */
  received?: boolean;
  /** The holder can send this ticket to someone else. */
  canTransfer?: boolean;
  /** Bought with the refundable option (stays true once refunded). */
  refundable?: boolean;
  /** The holder can refund it now (their own, unused, more than 24 hours before the event). */
  canRefund?: boolean;
  refundableUntil?: string | null;
  refundAmount?: number;
  refundedAt?: string | null;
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
    latitude: typeof evt?.latitude === "number" ? evt.latitude : null,
    longitude: typeof evt?.longitude === "number" ? evt.longitude : null,
    accessToken: raw?.accessToken || raw?.order?.accessToken || undefined,
    received: Boolean(raw?.received),
    canTransfer: Boolean(raw?.canTransfer),
    refundable: Boolean(raw?.refundable),
    canRefund: Boolean(raw?.canRefund),
    refundableUntil: typeof raw?.refundableUntil === "string" ? raw.refundableUntil : null,
    refundAmount: typeof raw?.refundAmount === "number" ? raw.refundAmount : undefined,
    refundedAt: typeof raw?.refundedAt === "string" ? raw.refundedAt : null,
  };
}

/**
 * The last good copy of the wallet is kept on this device so passes still open
 * with no signal at the door. It's removed on sign-out (see AuthContext).
 */
const WALLET_PREFIX = "randevu_wallet_v1";
interface StoredWallet {
  savedAt: number;
  tickets: WalletTicket[];
}
const walletKey = (userId: string) => `${WALLET_PREFIX}:${userId}`;

function readWallet(userId?: string): StoredWallet | null {
  if (!userId) return null;
  try {
    const parsed = JSON.parse(localStorage.getItem(walletKey(userId)) || "null");
    return parsed && Array.isArray(parsed.tickets) && typeof parsed.savedAt === "number" ? parsed : null;
  } catch {
    return null;
  }
}

function writeWallet(userId: string | undefined, tickets: WalletTicket[]) {
  if (!userId) return;
  try {
    localStorage.setItem(walletKey(userId), JSON.stringify({ savedAt: Date.now(), tickets }));
  } catch {
    /* storage full: the online wallet still works */
  }
}

export type WalletResult = { tickets: WalletTicket[]; offlineSince: number | null };

/** GET /tickets/me: the signed-in attendee's tickets, newest first. Falls back to the saved copy offline. */
export function useMyTickets() {
  const { user } = useAuth();
  const userId = user?.id ? String(user.id) : undefined;
  const query = useQuery<WalletResult>({
    queryKey: ["my-tickets", userId],
    queryFn: async () => {
      try {
        const res = await apiClient.get("/tickets/me");
        const body = res.data;
        const list = body?.data?.tickets || body?.data || body?.tickets || body || [];
        const tickets = Array.isArray(list) ? list.map(toWalletTicket) : [];
        writeWallet(userId, tickets);
        return { tickets, offlineSince: null };
      } catch (err) {
        const stored = readWallet(userId);
        // Only fall back when we couldn't reach the server, not on auth errors.
        const status = (err as { status?: number })?.status;
        if (stored && (!status || status >= 500)) return { tickets: stored.tickets, offlineSince: stored.savedAt };
        throw err;
      }
    },
    staleTime: 30_000,
    retry: 1,
  });
  return { ...query, data: query.data?.tickets, offlineSince: query.data?.offlineSince ?? null };
}

/** Past = checked in, refunded, or the event started more than 12 hours ago. */
export function isTicketPast(t: WalletTicket, now = Date.now()) {
  if (t.state !== "ready") return true;
  const start = t.startDate ? new Date(t.startDate).getTime() : NaN;
  return Number.isFinite(start) && start < now - 12 * 60 * 60 * 1000;
}

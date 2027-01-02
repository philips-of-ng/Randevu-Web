import { apiClient } from "@/lib/api-client";

/** An order opened from the private link in the confirmation email or text. */
export interface AccessOrder {
  order: {
    id: string;
    status: string;
    totalAmount: number;
    currency: string;
    createdAt?: string;
    buyer: { fullName: string; email: string };
    items: Array<{ tier: string; quantity: number; unitPrice: number; subtotal: number }>;
    platformFee?: number;
    /** The refundable ticket option, included in totalAmount (0 without it). */
    protectionFee: number;
    /** True when this page is a single ticket someone passed on. */
    received?: boolean;
  };
  event: {
    id: string;
    title: string;
    venue?: string;
    address?: string;
    city?: string;
    stateCountry?: string;
    isVirtual?: boolean;
    startDate?: string;
    endDate?: string;
    bannerUrl?: string;
    latitude?: number | null;
    longitude?: number | null;
  };
  tickets: Array<{
    id: string;
    ticketCode: string;
    qrPayload: string;
    status: "VALID" | "USED" | "REFUNDED" | "CANCELLED" | string;
    tierName: string;
    checkedInAt?: string | null;
    /** Refundable ticket option: whether it can be refunded now, until when, and for how much. */
    canRefund?: boolean;
    refundableUntil?: string | null;
    refundAmount?: number;
    refundedAt?: string | null;
  }>;
  /** Tickets from this order that the buyer sent to other people. */
  transferred: Array<{ id: string; tierName: string; to: string }>;
  canTransfer: boolean;
  hasAccount: boolean;
}

const num = (v: unknown) => {
  const n = typeof v === "number" ? v : parseFloat(String(v ?? ""));
  return Number.isFinite(n) ? n : 0;
};

export function normalizeAccessOrder(raw: any): AccessOrder {
  const body = raw?.data ?? raw ?? {};
  const o = body.order || {};
  const e = body.event || o.event || {};
  const ticketsRaw: any[] = Array.isArray(body.tickets) ? body.tickets : Array.isArray(o.tickets) ? o.tickets : [];
  const itemsRaw: any[] = Array.isArray(o.items) ? o.items : Array.isArray(o.orderItems) ? o.orderItems : [];
  return {
    order: {
      id: String(o.id || ""),
      status: String(o.status || "PAID"),
      totalAmount: num(o.totalAmount),
      currency: o.currency || "USD",
      createdAt: o.createdAt,
      buyer: { fullName: o.buyer?.fullName || o.user?.fullName || "", email: o.buyer?.email || o.user?.email || "" },
      items: itemsRaw.map((it) => ({
        tier: it.tier || it.ticketTier?.name || it.name || "Ticket",
        quantity: num(it.quantity) || 1,
        unitPrice: num(it.unitPrice),
        subtotal: num(it.subtotal) || num(it.unitPrice) * (num(it.quantity) || 1),
      })),
      platformFee: o.platformFee !== undefined ? num(o.platformFee) : undefined,
      protectionFee: num(o.protectionFee),
      received: Boolean(o.received),
    },
    event: {
      id: String(e.id || ""),
      title: e.title || "Your event",
      venue: e.venue,
      address: e.address,
      city: e.city,
      stateCountry: e.stateCountry,
      isVirtual: Boolean(e.isVirtual),
      startDate: e.startDate,
      endDate: e.endDate,
      bannerUrl: e.bannerUrl || e.flyerUrl,
      latitude: typeof e.latitude === "number" ? e.latitude : null,
      longitude: typeof e.longitude === "number" ? e.longitude : null,
    },
    tickets: ticketsRaw.map((t) => ({
      id: String(t.id),
      ticketCode: t.ticketCode || "",
      // The door scanner reads the signed payload; the short code is the typed fallback.
      qrPayload: t.qrPayload || t.qrSignature || t.ticketCode || "",
      status: String(t.status || "VALID").toUpperCase(),
      tierName: t.tierName || t.ticketTier?.name || "Ticket",
      checkedInAt: t.checkedInAt || null,
      canRefund: Boolean(t.canRefund),
      refundableUntil: typeof t.refundableUntil === "string" ? t.refundableUntil : null,
      refundAmount: typeof t.refundAmount === "number" ? t.refundAmount : undefined,
      refundedAt: typeof t.refundedAt === "string" ? t.refundedAt : null,
    })),
    transferred: Array.isArray(body.transferred)
      ? body.transferred.map((t: any) => ({ id: String(t.id), tierName: t.tierName || "Ticket", to: String(t.to || "") }))
      : [],
    canTransfer: Boolean(body.canTransfer),
    hasAccount: Boolean(body.hasAccount),
  };
}

export async function getAccessOrder(token: string): Promise<AccessOrder> {
  const res = await apiClient.get(`/orders/access/${encodeURIComponent(token)}`);
  return normalizeAccessOrder(res.data);
}

export async function resendConfirmation(token: string): Promise<void> {
  await apiClient.post(`/orders/access/${encodeURIComponent(token)}/resend`);
}

/** Emails the private ticket links for every order on this address. Always answers the same way. */
export async function findOrdersByEmail(email: string): Promise<void> {
  await apiClient.post("/orders/find", { email });
}

/** Emails a 6-digit code to the buyer; claiming the account needs it. */
export async function sendClaimCode(email: string): Promise<void> {
  await apiClient.post("/auth/send-otp", { email, channel: "email" });
}

/** Turns a guest purchase into an account: the emailed code proves the email, then a password. */
export async function claimAccount(input: { token: string; otp: string; password: string; username?: string }) {
  const res = await apiClient.post("/auth/claim", input);
  const raw = res.data;
  return { token: raw?.token || raw?.data?.token, user: raw?.user || raw?.data?.user };
}

export function appleWalletUrl(opts: { accessToken?: string; ticketId: string }): string {
  const base = String(apiClient.defaults.baseURL || "").replace(/\/+$/, "");
  return opts.accessToken
    ? `${base}/orders/access/${encodeURIComponent(opts.accessToken)}/tickets/${encodeURIComponent(opts.ticketId)}/wallet/apple`
    : `${base}/tickets/${encodeURIComponent(opts.ticketId)}/wallet/apple`;
}

/** The order-access token from an accessUrl like https://site/t/<token>, or a bare token. */
export function accessTokenFrom(value?: string | null): string | null {
  if (!value) return null;
  const m = /\/t\/([^/?#]+)/.exec(value);
  if (m) return decodeURIComponent(m[1]);
  return /^[A-Za-z0-9._~-]{16,}$/.test(value) ? value : null;
}

/* ---------- This device remembers guest orders so the buyer can get back to them. ---------- */

const RECENT_KEY = "randevu_guest_orders_v1";

export interface RecentGuestOrder {
  token: string;
  eventTitle: string;
  startDate?: string;
  savedAt: number;
}

export function rememberGuestOrder(entry: Omit<RecentGuestOrder, "savedAt">) {
  try {
    const list: RecentGuestOrder[] = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
    const next = [{ ...entry, savedAt: Date.now() }, ...list.filter((x) => x.token !== entry.token)].slice(0, 20);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
}

export function recentGuestOrders(): RecentGuestOrder[] {
  try {
    const list = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
    return Array.isArray(list) ? list.filter((x) => x && typeof x.token === "string") : [];
  } catch {
    return [];
  }
}

export function forgetGuestOrder(token: string) {
  try {
    const list = recentGuestOrders().filter((x) => x.token !== token);
    localStorage.setItem(RECENT_KEY, JSON.stringify(list));
  } catch {
    /* ignore */
  }
}

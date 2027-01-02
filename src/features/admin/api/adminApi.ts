import { apiClient } from "@/lib/api-client";
import type {
  AdminEvent,
  AdminGuest,
  AdminOrder,
  AnalyticsOverview,
  EventAnalytics,
  KycDocument,
  KycDocumentUrl,
  KycListResult,
  KycReviewResult,
  KycStatus,
  TicketInspectResult,
  TicketStats,
  TicketVerifyResult,
} from "../types";

type Raw = Record<string, unknown>;
const asObj = (v: unknown): Raw => (v && typeof v === "object" ? (v as Raw) : {});
function pickData<T>(res: { data: unknown }): T {
  const raw = asObj(res.data);
  return (raw.data ?? raw.event ?? raw.order ?? raw.ticket ?? raw.user ?? raw) as T;
}
function pickList<T>(res: { data: unknown }, keys: string[] = []): T[] {
  const raw = asObj(res.data);
  for (const k of keys) { const v = raw[k]; if (Array.isArray(v)) return v as T[]; }
  if (Array.isArray(raw.data)) return raw.data as T[];
  if (Array.isArray(res.data)) return (res.data as unknown[]) as T[];
  return [];
}
export function getErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  const raw = asObj(err);
  const resp = asObj(raw.response);
  const data = asObj(resp.data);
  return (typeof data.message === "string" && data.message) || (typeof raw.message === "string" && raw.message) || fallback;
}

// Events (ADMIN-privileged per event.routes.ts)
export async function getEventById(id: string): Promise<AdminEvent> {
  return pickData<AdminEvent>(await apiClient.get(`/events/${encodeURIComponent(id)}`));
}
export async function getEventGuests(id: string): Promise<AdminGuest[]> {
  const res = await apiClient.get(`/events/${encodeURIComponent(id)}/guests`);
  return pickList<AdminGuest>(res, ["guests"]);
}
export async function createEvent(payload: Record<string, unknown>): Promise<AdminEvent> {
  return pickData<AdminEvent>(await apiClient.post("/events", payload));
}
export async function updateEvent(id: string, payload: Record<string, unknown>): Promise<AdminEvent> {
  return pickData<AdminEvent>(await apiClient.patch(`/events/${encodeURIComponent(id)}`, payload));
}
export async function deleteEvent(id: string): Promise<void> {
  await apiClient.delete(`/events/${encodeURIComponent(id)}`);
}
export async function createEventTier(eventId: string, payload: Record<string, unknown>): Promise<Record<string, unknown>> {
  return pickData<Record<string, unknown>>(await apiClient.post(`/events/${encodeURIComponent(eventId)}/tiers`, payload));
}

// Orders
export async function getOrderById(id: string): Promise<AdminOrder> {
  return pickData<AdminOrder>(await apiClient.get(`/orders/${encodeURIComponent(id)}`));
}

// Tickets & Check-in
export async function verifyTicket(payload: { qrSignature?: string; ticketCode?: string; eventId?: string }): Promise<TicketVerifyResult> {
  return pickData<TicketVerifyResult>(await apiClient.post("/tickets/verify", payload));
}
export async function inspectTicket(qrSignature: string): Promise<TicketInspectResult> {
  return pickData<TicketInspectResult>(await apiClient.get(`/tickets/inspect/${encodeURIComponent(qrSignature)}`));
}
export async function getTicketStats(eventId: string): Promise<TicketStats> {
  return pickData<TicketStats>(await apiClient.get(`/tickets/stats/${encodeURIComponent(eventId)}`));
}

// Analytics
export async function getAnalyticsOverview(): Promise<AnalyticsOverview> {
  return pickData<AnalyticsOverview>(await apiClient.get("/analytics/overview"));
}
export async function getEventAnalytics(eventId: string): Promise<EventAnalytics> {
  return pickData<EventAnalytics>(await apiClient.get(`/analytics/event/${encodeURIComponent(eventId)}`));
}

// KYC review (ADMIN only). Door staff are managed by each event's organizer, not here.
export async function adminListKyc(params: { status?: KycStatus; page?: number; limit?: number }): Promise<KycListResult> {
  const res = await apiClient.get("/admin/kyc", { params });
  const raw = asObj(res.data);
  const items = pickList<KycDocument>(res, ["documents", "kyc"]);
  const p = asObj(raw.pagination);
  const num = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
  const limit = num(p.limit, params.limit ?? 20);
  const total = num(p.total, items.length);
  return { items, page: num(p.page, params.page ?? 1), limit, total, totalPages: num(p.totalPages, Math.max(1, Math.ceil(total / limit))) };
}
/** Signed link valid ~2 minutes. Fetch on demand; never cache. */
export async function getKycDocUrl(docId: string): Promise<KycDocumentUrl> {
  return pickData<KycDocumentUrl>(await apiClient.get(`/admin/kyc/${encodeURIComponent(docId)}/url`));
}
export async function reviewKyc(submissionId: string, status: "approved" | "rejected"): Promise<KycReviewResult & { message?: string }> {
  const res = await apiClient.patch(`/admin/kyc/${encodeURIComponent(submissionId)}/review`, { status });
  const raw = asObj(res.data);
  const data = pickData<KycReviewResult>(res);
  return { ...data, message: typeof raw.message === "string" ? raw.message : undefined };
}

// Scoped to acting admin's organizer context (req.user.userId)
export async function getMyOrganizerEvents(): Promise<AdminEvent[]> {
  const res = await apiClient.get("/organizer/events");
  return pickList<AdminEvent>(res, ["events"]);
}
export async function exportMyOrganizerAnalytics(): Promise<Blob> {
  const res = await apiClient.get("/organizer/analytics/export", { responseType: "blob" });
  return res.data as Blob;
}
export async function getMyOrganizerActivities(): Promise<Array<Record<string, unknown>>> {
  const res = await apiClient.get("/organizer/activities");
  return pickList<Record<string, unknown>>(res, ["activities"]);
}

export interface PageResult<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
type ListParams = Record<string, string | number | undefined>;

/** Reads { data: [...], pagination } (same shape as GET /admin/kyc). */
async function adminPage<T>(path: string, params: ListParams): Promise<PageResult<T>> {
  const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== ""));
  const res = await apiClient.get(path, { params: clean });
  const raw = asObj(res.data);
  const items = pickList<T>(res);
  const p = asObj(raw.pagination);
  const num = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
  const limit = num(p.limit, Number(params.limit) || 20);
  const total = num(p.total, items.length);
  return { items, page: num(p.page, Number(params.page) || 1), limit, total, totalPages: num(p.totalPages, Math.max(1, Math.ceil(total / limit))) };
}

/** GET /admin/events: every organizer's events. q matches title, venue, city, organizer, or an exact id. */
export const adminListEvents = (params: { q?: string; status?: string; organizerId?: string; page?: number; limit?: number }) =>
  adminPage<AdminEvent>("/admin/events", params);

/** GET /admin/orders. q matches buyer, event title, or an exact order / pi_ / cs_ id. */
export const adminListOrders = (params: { q?: string; status?: string; eventId?: string; page?: number; limit?: number }) =>
  adminPage<AdminOrder>("/admin/orders", params);

/* ---------- Hosts: badges and moderation ---------- */

export type BadgeLevel = "NONE" | "VERIFIED" | "TRUSTED" | "TOP";
export interface HostStats {
  pastEvents: number;
  upcomingEvents: number;
  cancelledEvents: number;
  ticketsSold: number;
  checkedIn: number;
  refundedTickets: number;
  reviewCount: number;
  averageRating: number | null;
  followers: number;
}
export interface ModerationEntry {
  id: string;
  action: string;
  reason: string | null;
  createdAt: string;
  admin: { id: string; name: string; email: string } | null;
}
export interface AdminHost {
  id: string;
  fullName: string;
  businessName: string | null;
  username: string | null;
  email: string;
  avatarUrl: string | null;
  phoneNumber?: string | null;
  isVerified: string;
  badgeLevel: BadgeLevel;
  badgeUpdatedAt: string | null;
  suspendedAt: string | null;
  suspendedReason: string | null;
  createdAt: string;
  stripeAdded?: boolean;
  displayName: string;
  suggestedBadge: BadgeLevel;
  stats: HostStats;
  history?: ModerationEntry[];
  events?: Array<{ id: string; title: string; status: string; startDate: string; city: string | null; takedownReason: string | null }>;
}

/** GET /admin/hosts */
export const adminListHosts = (params: { q?: string; badge?: BadgeLevel; state?: "active" | "suspended" | "unverified"; page?: number; limit?: number }) =>
  adminPage<AdminHost>("/admin/hosts", params);
export async function adminGetHost(id: string): Promise<AdminHost> {
  return pickData<AdminHost>(await apiClient.get(`/admin/hosts/${encodeURIComponent(id)}`));
}
export async function adminSetBadge(hostId: string, level: BadgeLevel, reason?: string) {
  return pickData<Record<string, unknown>>(await apiClient.patch(`/admin/hosts/${encodeURIComponent(hostId)}/badge`, { level, ...(reason ? { reason } : {}) }));
}
export async function adminSuspendUser(userId: string, reason: string) {
  return pickData<Record<string, unknown>>(await apiClient.post(`/admin/users/${encodeURIComponent(userId)}/suspend`, { reason }));
}
export async function adminUnsuspendUser(userId: string, reason?: string) {
  return pickData<Record<string, unknown>>(await apiClient.post(`/admin/users/${encodeURIComponent(userId)}/unsuspend`, reason ? { reason } : {}));
}
export async function adminTakeDownEvent(eventId: string, reason: string) {
  return pickData<Record<string, unknown>>(await apiClient.post(`/admin/events/${encodeURIComponent(eventId)}/takedown`, { reason }));
}
export async function adminRestoreEvent(eventId: string, reason?: string) {
  return pickData<Record<string, unknown>>(await apiClient.post(`/admin/events/${encodeURIComponent(eventId)}/restore`, reason ? { reason } : {}));
}
export async function adminCancelEvent(eventId: string, reason: string) {
  return pickData<Record<string, unknown>>(await apiClient.post(`/admin/events/${encodeURIComponent(eventId)}/cancel`, { reason }));
}
export async function adminEventHistory(eventId: string): Promise<ModerationEntry[]> {
  return pickList<ModerationEntry>(await apiClient.get(`/admin/events/${encodeURIComponent(eventId)}/history`));
}

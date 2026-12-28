import { apiClient } from "@/lib/api-client";

export const SUPPORT_CATEGORIES = [
  { id: "PAYMENT", label: "Payment or charge" },
  { id: "MISSING_TICKET", label: "Missing ticket" },
  { id: "REFUND", label: "Refund" },
  { id: "ACCOUNT", label: "My account" },
  { id: "EVENT", label: "An event or host" },
  { id: "OTHER", label: "Something else" },
] as const;

export type SupportCategory = (typeof SUPPORT_CATEGORIES)[number]["id"];
export type SupportStatus = "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CLOSED";

export const STATUS_LABEL: Record<SupportStatus, string> = {
  OPEN: "Open",
  IN_PROGRESS: "In progress",
  RESOLVED: "Resolved",
  CLOSED: "Closed",
};

export const categoryLabel = (id?: string) => SUPPORT_CATEGORIES.find((c) => c.id === id)?.label || "Other";

export interface SupportReply {
  id: string;
  body: string;
  createdAt: string;
  fromStaff: boolean;
  authorName?: string;
}

export interface SupportRequest {
  id: string;
  reference: string;
  category: SupportCategory;
  subject: string;
  message: string;
  status: SupportStatus;
  email: string;
  name?: string;
  orderId?: string | null;
  eventId?: string | null;
  createdAt: string;
  updatedAt: string;
  replies: SupportReply[];
  user?: { id: string; fullName?: string; email?: string } | null;
}

const toReply = (r: any): SupportReply => ({
  id: String(r?.id),
  body: String(r?.body || ""),
  createdAt: r?.createdAt || new Date().toISOString(),
  fromStaff: Boolean(r?.fromStaff ?? r?.isStaff ?? r?.author?.role === "ADMIN"),
  authorName: r?.authorName || r?.author?.fullName,
});

export function toRequest(r: any): SupportRequest {
  return {
    id: String(r?.id),
    reference: String(r?.reference || String(r?.id || "").slice(0, 8).toUpperCase()),
    category: (r?.category || "OTHER") as SupportCategory,
    subject: String(r?.subject || ""),
    message: String(r?.message || ""),
    status: (String(r?.status || "OPEN").toUpperCase() as SupportStatus) || "OPEN",
    email: String(r?.email || r?.user?.email || ""),
    name: r?.name || r?.user?.fullName,
    orderId: r?.orderId || null,
    eventId: r?.eventId || null,
    createdAt: r?.createdAt || new Date().toISOString(),
    updatedAt: r?.updatedAt || r?.createdAt || new Date().toISOString(),
    replies: (Array.isArray(r?.replies) ? r.replies : []).map(toReply),
    user: r?.user ? { id: String(r.user.id), fullName: r.user.fullName, email: r.user.email } : null,
  };
}

export async function createSupportRequest(input: {
  category: SupportCategory;
  subject: string;
  message: string;
  email?: string;
  name?: string;
  orderId?: string;
  eventId?: string;
}): Promise<{ id: string; reference: string }> {
  const res = await apiClient.post("/support/requests", input);
  const d = res.data?.data ?? res.data ?? {};
  return { id: String(d.id || ""), reference: String(d.reference || String(d.id || "").slice(0, 8).toUpperCase()) };
}

export async function mySupportRequests(): Promise<SupportRequest[]> {
  const res = await apiClient.get("/support/requests");
  const rows = res.data?.data ?? res.data ?? [];
  return (Array.isArray(rows) ? rows : []).map(toRequest);
}

export async function replyToMyRequest(id: string, body: string): Promise<void> {
  await apiClient.post(`/support/requests/${encodeURIComponent(id)}/replies`, { body });
}

/* ---------- Admin ---------- */

export async function adminListSupport(params: { status?: string; category?: string; q?: string; page?: number; limit?: number }) {
  const res = await apiClient.get("/admin/support", { params });
  const rows = res.data?.data ?? [];
  const p = res.data?.pagination ?? {};
  return {
    data: (Array.isArray(rows) ? rows : []).map(toRequest),
    pagination: { page: Number(p.page) || 1, totalPages: Number(p.totalPages) || 1, total: Number(p.total) || 0 },
  };
}

export async function adminGetSupport(id: string): Promise<SupportRequest> {
  const res = await apiClient.get(`/admin/support/${encodeURIComponent(id)}`);
  return toRequest(res.data?.data ?? res.data);
}

export async function adminReplySupport(id: string, body: string): Promise<void> {
  await apiClient.post(`/admin/support/${encodeURIComponent(id)}/replies`, { body });
}

export async function adminSetSupportStatus(id: string, status: SupportStatus): Promise<void> {
  await apiClient.patch(`/admin/support/${encodeURIComponent(id)}`, { status });
}

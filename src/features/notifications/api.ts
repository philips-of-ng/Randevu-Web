import { useQuery } from "@tanstack/react-query";
import { apiClient, ApiError } from "@/lib/api-client";
import { useAuth } from "@/context/AuthContext";

export type NotificationType = "NEW_EVENT" | "EVENT_CANCELLED" | "EVENT_CHANGED" | "SUPPORT_REPLY" | (string & {});

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  /** A path in this app, e.g. /events/<id>. */
  link: string | null;
  imageUrl: string | null;
  read: boolean;
  createdAt: string;
}

export const UNREAD_KEY = "notifications-unread";
export const LIST_KEY = "notifications";

/** The API answers 404 or 501 while notifications aren't deployed. */
export const isNotAvailable = (err: unknown) => err instanceof ApiError && (err.status === 404 || err.status === 501);

const unwrap = (res: { data?: any }) => (res?.data && "data" in res.data ? res.data.data : res?.data);

/** Only same-site paths are followed, so a stored link can't send people off-site. */
const safeLink = (v: unknown): string | null => (typeof v === "string" && v.startsWith("/") && !v.startsWith("//") ? v : null);

export function toNotification(raw: any): AppNotification {
  return {
    id: String(raw?.id ?? ""),
    type: String(raw?.type || ""),
    title: String(raw?.title || ""),
    body: String(raw?.body || ""),
    link: safeLink(raw?.link),
    imageUrl: typeof raw?.imageUrl === "string" && raw.imageUrl ? raw.imageUrl : null,
    read: raw?.read === true || Boolean(raw?.readAt),
    createdAt: String(raw?.createdAt || ""),
  };
}

export async function listNotifications(before?: string): Promise<{ items: AppNotification[]; hasMore: boolean }> {
  const res = await apiClient.get("/notifications", { params: { limit: 20, ...(before ? { before } : {}) } });
  const rows = unwrap(res);
  return {
    items: (Array.isArray(rows) ? rows : []).map(toNotification).filter((n) => n.id),
    hasMore: res.data?.hasMore === true,
  };
}

export const markNotificationRead = (id: string) => apiClient.post(`/notifications/${encodeURIComponent(id)}/read`);
export const markAllNotificationsRead = () => apiClient.post("/notifications/read-all");

/** Unread notifications, polled while signed in. 0 when notifications aren't available. */
export function useUnreadNotifications(): number {
  const { user } = useAuth();
  const { data } = useQuery({
    queryKey: [UNREAD_KEY, user?.id],
    enabled: Boolean(user?.id),
    refetchInterval: (q) => (q.state.error ? false : 60_000),
    refetchOnWindowFocus: true,
    retry: false,
    queryFn: async () => {
      const body = unwrap(await apiClient.get("/notifications/unread-count"));
      return Number(body?.count ?? body) || 0;
    },
  });
  return data || 0;
}

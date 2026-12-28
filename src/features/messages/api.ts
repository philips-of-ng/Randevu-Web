import { useQuery } from "@tanstack/react-query";
import { apiClient, ApiError } from "@/lib/api-client";
import { useAuth } from "@/context/AuthContext";

export interface ConversationSummary {
  id: string;
  otherParty: { id: string; displayName: string; avatarUrl?: string | null; role?: string; username?: string | null };
  event?: { id: string; title: string } | null;
  lastMessage?: { body: string; createdAt: string; senderId: string } | null;
  unreadCount: number;
  updatedAt: string;
}

export interface Message {
  id: string;
  senderId: string;
  body: string;
  createdAt: string;
  /** Set on messages this device just sent and the API hasn't confirmed yet. */
  pending?: boolean;
  failed?: boolean;
}

const unwrap = (res: any) => res?.data?.data ?? res?.data;

function toSummary(raw: any): ConversationSummary {
  const other = raw?.otherParty || raw?.participant || {};
  return {
    id: String(raw?.id),
    otherParty: {
      id: String(other.id || ""),
      displayName: other.displayName || other.businessName || other.fullName || other.username || "Randévu member",
      avatarUrl: other.avatarUrl || null,
      role: other.role,
      username: other.username || null,
    },
    event: raw?.event?.id ? { id: String(raw.event.id), title: raw.event.title || "Event" } : null,
    lastMessage: raw?.lastMessage
      ? { body: String(raw.lastMessage.body || ""), createdAt: raw.lastMessage.createdAt, senderId: String(raw.lastMessage.senderId || "") }
      : null,
    unreadCount: Number(raw?.unreadCount) || 0,
    updatedAt: raw?.updatedAt || raw?.lastMessage?.createdAt || new Date().toISOString(),
  };
}

const toMessage = (raw: any): Message => ({
  id: String(raw?.id),
  senderId: String(raw?.senderId || ""),
  body: String(raw?.body || ""),
  createdAt: raw?.createdAt || new Date().toISOString(),
});

/** True when the API doesn't have messaging yet (route missing). */
export const isNotAvailable = (err: unknown) => err instanceof ApiError && (err.status === 404 || err.status === 501);

export async function listConversations(): Promise<ConversationSummary[]> {
  const res = await apiClient.get("/conversations");
  const body = unwrap(res);
  const rows = Array.isArray(body) ? body : Array.isArray(body?.data) ? body.data : [];
  return rows.map(toSummary).sort((a: ConversationSummary, b: ConversationSummary) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getMessages(conversationId: string, before?: string): Promise<{ data: Message[]; hasMore: boolean }> {
  const res = await apiClient.get(`/conversations/${encodeURIComponent(conversationId)}/messages`, {
    params: { limit: 50, ...(before ? { before } : {}) },
  });
  const body = res.data;
  const rows = Array.isArray(body?.data) ? body.data : Array.isArray(body) ? body : [];
  const data = rows.map(toMessage).sort((a: Message, b: Message) => a.createdAt.localeCompare(b.createdAt));
  return { data, hasMore: Boolean(body?.hasMore) };
}

export async function sendMessage(conversationId: string, body: string): Promise<Message> {
  const res = await apiClient.post(`/conversations/${encodeURIComponent(conversationId)}/messages`, { body });
  return toMessage(unwrap(res)?.message || unwrap(res));
}

/** Starts (or continues) the conversation with a host and sends the first message. */
export async function startConversation(input: { hostId: string; eventId?: string; body: string }): Promise<{ conversationId: string }> {
  const res = await apiClient.post("/conversations", input);
  const data = unwrap(res);
  const id = data?.conversation?.id || data?.conversationId || data?.id;
  if (!id) throw new Error("Your message was sent, but we couldn't open the conversation. Check your inbox.");
  return { conversationId: String(id) };
}

export async function getConversation(conversationId: string): Promise<ConversationSummary | null> {
  try {
    const all = await listConversations();
    return all.find((c) => c.id === conversationId) || null;
  } catch {
    return null;
  }
}

/** Unread messages across every conversation, polled while signed in. 0 when messaging isn't available. */
export function useUnreadMessages(): number {
  const { user } = useAuth();
  const { data } = useQuery({
    queryKey: ["messages-unread", user?.id],
    enabled: Boolean(user?.id),
    refetchInterval: (q) => (q.state.error ? false : 30_000),
    refetchOnWindowFocus: true,
    retry: false,
    queryFn: async () => {
      const res = await apiClient.get("/conversations/unread-count");
      const body = unwrap(res);
      return Number(body?.count ?? body) || 0;
    },
  });
  return data || 0;
}

/** "Just now", "5m", "3h", "Tue", "12 Mar". */
export function shortTime(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const diff = Date.now() - d.getTime();
  if (diff < 60_000) return "Just now";
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h`;
  if (diff < 6 * 86_400_000) return d.toLocaleDateString(undefined, { weekday: "short" });
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

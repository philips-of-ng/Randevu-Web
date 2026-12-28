import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, ArrowLeft, Inbox as InboxIcon, RefreshCw, Send } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import Avatar from "@/components/ui/Avatar";
import {
  getMessages,
  isNotAvailable,
  listConversations,
  sendMessage,
  shortTime,
  type ConversationSummary,
  type Message,
} from "../api";

const MAX = 2000;

const dayLabel = (iso: string) => {
  const d = new Date(iso);
  const today = new Date();
  const y = new Date();
  y.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === y.toDateString()) return "Yesterday";
  return d.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
};

/* ---------- Conversation list ---------- */

const ConversationList: React.FC<{
  items: ConversationSummary[];
  activeId?: string;
  basePath: string;
  myId: string;
}> = ({ items, activeId, basePath, myId }) => (
  <ul>
    {items.map((c) => {
      const active = c.id === activeId;
      const mine = c.lastMessage?.senderId === myId;
      return (
        <li key={c.id}>
          <Link
            to={`${basePath}/${encodeURIComponent(c.id)}`}
            aria-current={active ? "page" : undefined}
            className={`flex items-center gap-3 border-b border-white/[0.06] px-4 py-4 transition ${
              active ? "bg-white/[0.07]" : "hover:bg-white/[0.03]"
            }`}
          >
            <Avatar name={c.otherParty.displayName} src={c.otherParty.avatarUrl} size={44} />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <p className={`truncate text-[14px] ${c.unreadCount ? "font-bold text-white" : "font-semibold text-neutral-200"}`}>{c.otherParty.displayName}</p>
                <span className="shrink-0 text-[11px] text-neutral-500">{shortTime(c.lastMessage?.createdAt || c.updatedAt)}</span>
              </div>
              {c.event && <p className="truncate text-[11px] font-semibold uppercase tracking-[0.12em] text-[#ff4d55]">{c.event.title}</p>}
              <div className="flex items-center gap-2">
                <p className={`min-w-0 flex-1 truncate text-[13px] ${c.unreadCount ? "text-neutral-200" : "text-neutral-500"}`}>
                  {mine ? "You: " : ""}
                  {c.lastMessage?.body || "No messages yet"}
                </p>
                {c.unreadCount > 0 && (
                  <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#E8202A] px-1.5 text-[10px] font-bold text-white">
                    {c.unreadCount}
                  </span>
                )}
              </div>
            </div>
          </Link>
        </li>
      );
    })}
  </ul>
);

/* ---------- One conversation ---------- */

const Thread: React.FC<{ conversation?: ConversationSummary; conversationId: string; basePath: string; myId: string; otherPartyLink?: string }> = ({
  conversation,
  conversationId,
  basePath,
  myId,
  otherPartyLink,
}) => {
  const queryClient = useQueryClient();
  const scroller = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState("");
  const [local, setLocal] = useState<Message[]>([]);
  const [older, setOlder] = useState<Message[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const stickToBottom = useRef(true);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["messages", conversationId],
    queryFn: () => getMessages(conversationId),
    refetchInterval: 15_000,
    refetchOnWindowFocus: true,
  });

  // Reading a thread marks it read on the API; refresh the counts.
  useEffect(() => {
    if (!data) return;
    setHasMore((h) => h || data.hasMore);
    queryClient.invalidateQueries({ queryKey: ["messages-unread"] });
    queryClient.invalidateQueries({ queryKey: ["conversations"] });
  }, [data, queryClient]);

  useEffect(() => {
    setLocal([]);
    setOlder([]);
    setHasMore(false);
    stickToBottom.current = true;
  }, [conversationId]);

  const messages = useMemo(() => {
    const server = data?.data || [];
    const ids = new Set(server.map((m) => m.id));
    const all = [...older.filter((m) => !ids.has(m.id)), ...server, ...local.filter((m) => !ids.has(m.id))];
    return all.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }, [data, local, older]);

  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && stickToBottom.current) el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  const onScroll = () => {
    const el = scroller.current;
    if (el) stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  };

  const loadOlder = async () => {
    const first = messages[0];
    if (!first) return;
    try {
      setLoadingOlder(true);
      const el = scroller.current;
      const before = el?.scrollHeight || 0;
      const res = await getMessages(conversationId, first.createdAt);
      setOlder((o) => [...res.data, ...o]);
      setHasMore(res.hasMore);
      requestAnimationFrame(() => {
        if (el) el.scrollTop = el.scrollHeight - before;
      });
    } finally {
      setLoadingOlder(false);
    }
  };

  const send = async (body: string, retryId?: string) => {
    const tempId = retryId || `local-${Date.now()}`;
    const temp: Message = { id: tempId, senderId: myId, body, createdAt: new Date().toISOString(), pending: true };
    setLocal((l) => [...l.filter((m) => m.id !== tempId), temp]);
    stickToBottom.current = true;
    try {
      const saved = await sendMessage(conversationId, body);
      setLocal((l) => l.map((m) => (m.id === tempId ? { ...saved, pending: false } : m)));
      queryClient.invalidateQueries({ queryKey: ["messages", conversationId] });
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
    } catch {
      setLocal((l) => l.map((m) => (m.id === tempId ? { ...m, pending: false, failed: true } : m)));
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const body = draft.trim();
    if (!body) return;
    setDraft("");
    void send(body);
  };

  const name = conversation?.otherParty.displayName || "Conversation";

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex items-center gap-3 border-b border-white/[0.08] px-4 py-3">
        <Link to={basePath} className="-ml-1 p-1.5 text-neutral-400 hover:text-white md:hidden" aria-label="Back to all messages">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <Avatar name={name} src={conversation?.otherParty.avatarUrl} size={36} />
        <div className="min-w-0 flex-1">
          {otherPartyLink ? (
            <Link to={otherPartyLink} className="block truncate text-[15px] font-semibold text-white hover:underline">
              {name}
            </Link>
          ) : (
            <p className="truncate text-[15px] font-semibold text-white">{name}</p>
          )}
          {conversation?.event && (
            <Link to={`/events/${encodeURIComponent(conversation.event.id)}`} className="block truncate text-[12px] text-neutral-400 hover:text-white">
              {conversation.event.title}
            </Link>
          )}
        </div>
      </header>

      <div ref={scroller} onScroll={onScroll} className="min-h-0 flex-1 overflow-y-auto px-4 py-5" aria-live="polite">
        {isLoading ? (
          <div className="space-y-3">
            {[60, 40, 72].map((w, i) => (
              <div key={i} className={`h-10 animate-pulse bg-white/[0.05] ${i % 2 ? "ml-auto" : ""}`} style={{ width: `${w}%` }} />
            ))}
          </div>
        ) : error ? (
          <div className="flex flex-col items-center py-16 text-center">
            <AlertCircle className="h-6 w-6 text-[#ff4d55]" />
            <p className="mt-3 text-[14px] text-neutral-300">Messages didn't load.</p>
            <button type="button" onClick={() => refetch()} className="mt-3 inline-flex cursor-pointer items-center gap-2 text-[13px] font-semibold text-white underline underline-offset-4">
              <RefreshCw className="h-3.5 w-3.5" /> Try again
            </button>
          </div>
        ) : (
          <>
            {hasMore && (
              <div className="mb-4 text-center">
                <button type="button" onClick={loadOlder} disabled={loadingOlder} className="cursor-pointer text-[12px] font-semibold text-neutral-400 hover:text-white disabled:opacity-60">
                  {loadingOlder ? "Loading…" : "Load earlier messages"}
                </button>
              </div>
            )}
            {messages.length === 0 && <p className="py-16 text-center text-[13px] text-neutral-500">Say hello. Messages appear here.</p>}
            <ol className="space-y-1.5">
              {messages.map((m, i) => {
                const mine = m.senderId === myId;
                const prev = messages[i - 1];
                const newDay = !prev || new Date(prev.createdAt).toDateString() !== new Date(m.createdAt).toDateString();
                return (
                  <React.Fragment key={m.id}>
                    {newDay && (
                      <li className="py-3 text-center text-[11px] font-bold uppercase tracking-[0.16em] text-neutral-600">{dayLabel(m.createdAt)}</li>
                    )}
                    <motion.li
                      initial={m.pending ? { opacity: 0, y: 6 } : false}
                      animate={{ opacity: 1, y: 0 }}
                      className={`flex ${mine ? "justify-end" : "justify-start"}`}
                    >
                      <div className={`max-w-[80%] ${mine ? "items-end" : "items-start"} flex flex-col`}>
                        <p
                          className={`whitespace-pre-wrap break-words px-3.5 py-2.5 text-[14px] leading-relaxed ${
                            mine ? "bg-[#E8202A] text-white" : "bg-white/[0.08] text-neutral-100"
                          } ${m.pending ? "opacity-70" : ""} ${m.failed ? "ring-1 ring-[#ff4d55]" : ""}`}
                        >
                          {m.body}
                        </p>
                        <span className="mt-0.5 px-1 text-[10px] text-neutral-600">
                          {m.failed ? (
                            <button type="button" onClick={() => send(m.body, m.id)} className="cursor-pointer font-semibold text-[#ff4d55] hover:underline">
                              Not sent. Tap to retry
                            </button>
                          ) : m.pending ? (
                            "Sending…"
                          ) : (
                            new Date(m.createdAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })
                          )}
                        </span>
                      </div>
                    </motion.li>
                  </React.Fragment>
                );
              })}
            </ol>
          </>
        )}
      </div>

      <form
        onSubmit={submit}
        className="flex items-end gap-2 border-t border-white/[0.08] p-3"
        style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
      >
        <label className="min-w-0 flex-1">
          <span className="sr-only">Write a message</span>
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value.slice(0, MAX))}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                submit(e);
              }
            }}
            rows={1}
            placeholder="Write a message…"
            className="max-h-40 min-h-[44px] w-full resize-none border border-white/15 bg-white/[0.04] px-3.5 py-2.5 text-[15px] text-white outline-none placeholder:text-neutral-600 focus:border-white"
          />
        </label>
        <button
          type="submit"
          disabled={!draft.trim()}
          aria-label="Send"
          className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center bg-[#E8202A] text-white transition hover:bg-[#ff2f39] disabled:cursor-not-allowed disabled:bg-neutral-800 disabled:text-neutral-500"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
};

/* ---------- Page body ---------- */

/**
 * Inbox for attendees (/messages) and hosts (/organizer/messages). Two panes on desktop;
 * list or conversation on phones.
 */
export const Inbox: React.FC<{ basePath: string; emptyHint: React.ReactNode; tone?: "attendee" | "organizer" }> = ({ basePath, emptyHint, tone = "attendee" }) => {
  const { conversationId } = useParams<{ conversationId?: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const myId = String(user?.id || "");

  const { data: conversations = [], isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["conversations", myId],
    enabled: Boolean(myId),
    queryFn: listConversations,
    refetchInterval: (q) => (q.state.error ? false : 30_000),
    retry: (n, err) => !isNotAvailable(err) && n < 2,
  });

  const active = conversations.find((c) => c.id === conversationId);

  // On desktop, open the newest conversation by default.
  useEffect(() => {
    if (!conversationId && conversations.length && window.matchMedia("(min-width: 768px)").matches) {
      navigate(`${basePath}/${encodeURIComponent(conversations[0].id)}`, { replace: true });
    }
  }, [conversationId, conversations, basePath, navigate]);

  const otherLink =
    active && tone === "attendee" && active.otherParty.id
      ? `/hosts/${encodeURIComponent(active.otherParty.username || active.otherParty.id)}`
      : undefined;

  const height = tone === "attendee" ? "h-[calc(100dvh-4rem)] md:h-[calc(100dvh-4rem-4.5rem)]" : "h-[calc(100dvh-9rem)]";

  if (error && isNotAvailable(error)) {
    return (
      <div className="mx-auto flex min-h-[50vh] max-w-md flex-col items-center justify-center px-4 text-center">
        <InboxIcon className="h-8 w-8 text-neutral-600" />
        <p className="mt-4 font-serif text-3xl text-white">Messages are coming soon</p>
        <p className="mt-2 text-sm text-neutral-400">You'll be able to talk to hosts and guests right here.</p>
      </div>
    );
  }

  return (
    <div className={`mx-auto grid max-w-6xl ${height} min-h-[420px] grid-cols-1 border-white/[0.08] md:grid-cols-[320px_1fr] md:border-x`}>
      <aside className={`min-h-0 flex-col border-white/[0.08] md:flex md:border-r ${conversationId ? "hidden" : "flex"}`}>
        <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-4">
          <h1 className="font-serif text-3xl text-white">Messages</h1>
          <button type="button" onClick={() => refetch()} aria-label="Refresh" className="cursor-pointer p-1.5 text-neutral-500 hover:text-white">
            <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {isLoading ? (
            <div className="space-y-px">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-[76px] animate-pulse bg-white/[0.03]" />
              ))}
            </div>
          ) : error ? (
            <p className="p-6 text-[13px] text-neutral-400">Your messages didn't load. Try refreshing.</p>
          ) : conversations.length === 0 ? (
            <div className="p-6 text-[13px] leading-relaxed text-neutral-400">{emptyHint}</div>
          ) : (
            <ConversationList items={conversations} activeId={conversationId} basePath={basePath} myId={myId} />
          )}
        </div>
      </aside>

      <section className={`min-h-0 ${conversationId ? "block" : "hidden md:block"}`}>
        <AnimatePresence mode="wait">
          {conversationId ? (
            <motion.div key={conversationId} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} className="h-full">
              <Thread conversation={active} conversationId={conversationId} basePath={basePath} myId={myId} otherPartyLink={otherLink} />
            </motion.div>
          ) : (
            <div className="flex h-full items-center justify-center p-6 text-center text-[13px] text-neutral-500">
              {conversations.length ? "Choose a conversation." : null}
            </div>
          )}
        </AnimatePresence>
      </section>
    </div>
  );
};

export default Inbox;

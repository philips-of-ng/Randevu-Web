import React, { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useInfiniteQuery, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { motion, useReducedMotion } from "framer-motion";
import { AlarmClock, Bell, CalendarClock, CalendarPlus, CalendarX2, CheckCheck, Gift, LifeBuoy, Mail, Megaphone, MessageCircle, RefreshCw, ShieldAlert } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { apiClient } from "@/lib/api-client";
import { imageUrl } from "@/lib/images";
import { shortTime } from "@/features/messages/api";
import {
  LIST_KEY,
  UNREAD_KEY,
  isNotAvailable,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type AppNotification,
} from "../api";

type Page = { items: AppNotification[]; hasMore: boolean };

const TYPE_ICON: Record<string, typeof Bell> = {
  NEW_EVENT: CalendarPlus,
  EVENT_CHANGED: CalendarClock,
  EVENT_CANCELLED: CalendarX2,
  SUPPORT_REPLY: LifeBuoy,
  EVENT_REMINDER: AlarmClock,
  HOST_MESSAGE: Megaphone,
  TICKET_RECEIVED: Gift,
  NEW_MESSAGE: MessageCircle,
  ACCOUNT_NOTICE: ShieldAlert,
};

const label = "text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500";

function isToday(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
}

/** Everything that happened while you were away: new events from hosts you follow, changes to your events, support replies. */
const NotificationsPage: React.FC = () => {
  const { user, refetchUser } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const reduceMotion = useReducedMotion();
  const [markingAll, setMarkingAll] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const listKey = [LIST_KEY, user?.id];
  const query = useInfiniteQuery({
    queryKey: listKey,
    enabled: Boolean(user?.id),
    retry: false,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => listNotifications(pageParam),
    getNextPageParam: (last: Page) => (last.hasMore && last.items.length ? last.items[last.items.length - 1].id : undefined),
  });

  const items = useMemo(() => (query.data?.pages || []).flatMap((p) => p.items), [query.data]);
  const unread = items.filter((n) => !n.read).length;
  const today = items.filter((n) => isToday(n.createdAt));
  const earlier = items.filter((n) => !isToday(n.createdAt));

  /** Flip read flags in the cached pages so the list updates without a refetch. */
  const setRead = (match: (n: AppNotification) => boolean) =>
    queryClient.setQueryData<InfiniteData<Page>>(listKey, (data) =>
      data ? { ...data, pages: data.pages.map((p) => ({ ...p, items: p.items.map((n) => (match(n) ? { ...n, read: true } : n)) })) } : data,
    );

  const open = (n: AppNotification) => {
    if (!n.read) {
      setRead((x) => x.id === n.id);
      queryClient.setQueryData<number>([UNREAD_KEY, user?.id], (c) => Math.max(0, (c || 1) - 1));
      markNotificationRead(n.id).catch(() => queryClient.invalidateQueries({ queryKey: [UNREAD_KEY] }));
    }
    if (n.link) {
      // Message threads live under /messages (or the host's /organizer/messages) on the website.
      const m = /^\/conversations\/([^/?#]+)/.exec(n.link);
      navigate(m ? `${String(user?.role).toUpperCase() === "ORGANIZER" ? "/organizer/messages" : "/messages"}/${m[1]}` : n.link);
    }
  };

  const markAll = async () => {
    try {
      setMarkingAll(true);
      setActionError(null);
      await markAllNotificationsRead();
      setRead(() => true);
      queryClient.setQueryData<number>([UNREAD_KEY, user?.id], 0);
    } catch {
      setActionError("Couldn't mark everything as read. Try again.");
    } finally {
      setMarkingAll(false);
    }
  };

  // Email about new events from followed hosts: on unless the user turned it off.
  const emailOn = user?.emailNewEvents !== false;
  const [savingEmail, setSavingEmail] = useState(false);
  const toggleEmail = async () => {
    try {
      setSavingEmail(true);
      setActionError(null);
      await apiClient.patch("/auth/me", { emailNewEvents: !emailOn });
      await refetchUser();
    } catch {
      setActionError("Couldn't save your email setting. Try again.");
    } finally {
      setSavingEmail(false);
    }
  };

  const Row = (n: AppNotification, i: number) => {
    const Icon = TYPE_ICON[n.type] || Bell;
    const thumb = n.imageUrl ? imageUrl(n.imageUrl, 160, { crop: "fill", aspect: 1 }) : null;
    return (
      <motion.li
        key={n.id}
        initial={reduceMotion ? false : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, delay: Math.min(i, 8) * 0.03 }}
      >
        <button
          type="button"
          onClick={() => open(n)}
          className={`group flex w-full cursor-pointer items-start gap-4 border-b border-white/[0.06] px-4 py-4 text-left transition hover:bg-white/[0.04] sm:px-5 ${
            n.read ? "" : "bg-white/[0.025]"
          }`}
        >
          <span className="relative mt-0.5 shrink-0">
            {thumb ? (
              <img src={thumb} alt="" loading="lazy" decoding="async" className="h-12 w-12 object-cover ring-1 ring-white/10" />
            ) : (
              <span className="flex h-12 w-12 items-center justify-center bg-white/[0.06] text-neutral-300 ring-1 ring-white/10">
                <Icon className="h-5 w-5" />
              </span>
            )}
            {thumb && (
              <span className="absolute -bottom-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#0b0b0c] text-neutral-300 ring-1 ring-white/15">
                <Icon className="h-3 w-3" />
              </span>
            )}
          </span>
          <span className="min-w-0 flex-1">
            <span className={`block text-[14px] leading-snug ${n.read ? "text-neutral-300" : "font-semibold text-white"}`}>{n.title}</span>
            {n.body && <span className="mt-1 block text-[13px] leading-relaxed text-neutral-500">{n.body}</span>}
          </span>
          <span className="flex shrink-0 flex-col items-end gap-2 pt-0.5">
            <span className="text-[11px] tabular-nums text-neutral-500">{shortTime(n.createdAt)}</span>
            {!n.read && <span aria-label="Unread" className="h-2 w-2 rounded-full bg-[#E8202A]" />}
          </span>
        </button>
      </motion.li>
    );
  };

  const Section = (title: string, list: AppNotification[]) =>
    list.length ? (
      <section className="mt-8">
        <h2 className={`${label} mb-2 px-1`}>{title}</h2>
        <ul className="border-t border-white/[0.06]">{list.map(Row)}</ul>
      </section>
    ) : null;

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-24 pt-8 sm:px-6 md:pt-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className={label}>Activity</p>
          <h1 className="mt-2 font-serif text-4xl text-white md:text-5xl">Notifications</h1>
        </div>
        {unread > 0 && (
          <button
            type="button"
            onClick={markAll}
            disabled={markingAll}
            className="inline-flex cursor-pointer items-center gap-2 border border-white/15 px-4 py-2.5 text-[12px] font-semibold text-white transition hover:border-white disabled:opacity-50"
          >
            <CheckCheck className="h-3.5 w-3.5" /> {markingAll ? "Marking…" : "Mark all as read"}
          </button>
        )}
      </div>

      {actionError && (
        <p role="alert" className="mt-6 border border-[#E8202A]/40 bg-[#1a0b0c] px-4 py-3 text-[13px] text-neutral-100">
          {actionError}
        </p>
      )}

      {query.isLoading ? (
        <ul className="mt-10 space-y-px" aria-label="Loading notifications">
          {Array.from({ length: 5 }).map((_, i) => (
            <li key={i} className="flex animate-pulse items-start gap-4 px-4 py-4">
              <span className="h-12 w-12 bg-white/[0.06]" />
              <span className="flex-1 space-y-2 pt-1">
                <span className="block h-3 w-2/3 bg-white/[0.06]" />
                <span className="block h-3 w-1/2 bg-white/[0.04]" />
              </span>
            </li>
          ))}
        </ul>
      ) : query.isError ? (
        <div className="mt-10 border border-white/10 p-8 text-center">
          <p className="text-[15px] text-white">
            {isNotAvailable(query.error) ? "Notifications aren't switched on yet." : "We couldn't load your notifications."}
          </p>
          <p className="mt-1 text-[13px] text-neutral-500">
            {isNotAvailable(query.error) ? "Check back soon." : "Check your connection and try again."}
          </p>
          {!isNotAvailable(query.error) && (
            <button
              type="button"
              onClick={() => query.refetch()}
              className="mt-5 inline-flex cursor-pointer items-center gap-2 bg-white px-4 py-2.5 text-[12px] font-bold text-black transition hover:bg-[#E8202A] hover:text-white"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Try again
            </button>
          )}
        </div>
      ) : items.length === 0 ? (
        <div className="mt-10 flex flex-col items-center border border-dashed border-white/10 px-6 py-14 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white/[0.06]">
            <Bell className="h-6 w-6 text-neutral-300" />
          </span>
          <p className="mt-5 font-serif text-2xl text-white">Nothing yet</p>
          <p className="mt-2 max-w-sm text-[13px] leading-relaxed text-neutral-400">
            Follow hosts you like and you'll hear here the moment they post a new event. Changes to events you have tickets for show up here
            too.
          </p>
          <Link to="/events" className="mt-6 bg-white px-5 py-3 text-[13px] font-bold text-black transition hover:bg-[#E8202A] hover:text-white">
            Find hosts to follow
          </Link>
        </div>
      ) : (
        <>
          {Section("Today", today)}
          {Section("Earlier", earlier)}
          {query.hasNextPage && (
            <div className="mt-6 flex justify-center">
              <button
                type="button"
                onClick={() => query.fetchNextPage()}
                disabled={query.isFetchingNextPage}
                className="cursor-pointer border border-white/15 px-5 py-2.5 text-[12px] font-semibold text-white transition hover:border-white disabled:opacity-50"
              >
                {query.isFetchingNextPage ? "Loading…" : "Show older"}
              </button>
            </div>
          )}
        </>
      )}

      <section className="mt-12 flex items-start justify-between gap-6 border border-white/10 p-5">
        <div className="flex items-start gap-3">
          <Mail className="mt-0.5 h-4 w-4 shrink-0 text-neutral-400" />
          <div>
            <p className="text-[14px] font-semibold text-white">Email me about new events</p>
            <p className="mt-1 text-[12px] leading-relaxed text-neutral-500">
              When a host you follow posts an event, we'll also send it to {user?.email || "your email"}.
            </p>
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={emailOn}
          aria-label="Email me about new events from hosts I follow"
          onClick={toggleEmail}
          disabled={savingEmail}
          className={`relative mt-0.5 h-6 w-11 shrink-0 cursor-pointer rounded-full transition disabled:opacity-50 ${emailOn ? "bg-[#E8202A]" : "bg-white/15"}`}
        >
          <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${emailOn ? "left-[22px]" : "left-0.5"}`} />
        </button>
      </section>
    </div>
  );
};

export default NotificationsPage;

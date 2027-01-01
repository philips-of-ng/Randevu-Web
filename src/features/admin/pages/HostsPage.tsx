import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Ban, RefreshCw, RotateCcw, Search, Sparkles, Star } from "lucide-react";
import HostBadge from "@/components/ui/HostBadge";
import {
  adminGetHost,
  adminListHosts,
  adminSetBadge,
  adminSuspendUser,
  adminUnsuspendUser,
  getErrorMessage,
  type AdminHost,
  type BadgeLevel,
} from "../api/adminApi";
import { EmptyState, ErrorBanner, Panel, ReasonModal, StatusPill } from "../components/AdminUi";
import { adminPath } from "../routes/adminPaths";

const LEVELS: Array<{ value: BadgeLevel; label: string; hint: string }> = [
  { value: "NONE", label: "No badge", hint: "Shown without a badge" },
  { value: "VERIFIED", label: "Verified", hint: "ID check approved" },
  { value: "TRUSTED", label: "Trusted", hint: "A record of events that went ahead" },
  { value: "TOP", label: "Top host", hint: "Randevu's best hosts" },
];
const LEVEL_LABEL: Record<BadgeLevel, string> = { NONE: "None", VERIFIED: "Verified", TRUSTED: "Trusted", TOP: "Top host" };

const ACTION_LABEL = (a: string) =>
  a.startsWith("BADGE_") ? `Badge set to ${LEVEL_LABEL[a.slice(6) as BadgeLevel] || a.slice(6)}` : a.replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase());

const Stat: React.FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => (
  <div className="rounded-xl border border-neutral-800 bg-neutral-900/40 p-3">
    <p className="text-[10px] uppercase tracking-wider text-neutral-500">{label}</p>
    <p className="mt-1 text-sm font-semibold tabular-nums text-white">{value}</p>
  </div>
);

export const HostsPage: React.FC = () => {
  const [sp, setSp] = useSearchParams();
  const [hosts, setHosts] = useState<AdminHost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [badge, setBadge] = useState<BadgeLevel | "">("");
  const [state, setState] = useState<"" | "active" | "suspended" | "unverified">("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState({ total: 0, totalPages: 1 });
  const [selected, setSelected] = useState<AdminHost | null>(null);
  const [busy, setBusy] = useState(false);
  const [modal, setModal] = useState<null | { kind: "badge"; level: BadgeLevel } | { kind: "suspend" } | { kind: "unsuspend" }>(null);
  const [modalError, setModalError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await adminListHosts({ q: q.trim() || undefined, badge: badge || undefined, state: state || undefined, page, limit: 25 });
      setHosts(r.items);
      setPages({ total: r.total, totalPages: r.totalPages });
    } catch (e) {
      setError(getErrorMessage(e, "Failed to load hosts."));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    const t = setTimeout(() => void load(), 300);
    return () => clearTimeout(t);
  }, [q, badge, state, page]); // eslint-disable-line react-hooks/exhaustive-deps

  const openHost = async (id: string) => {
    setError(null);
    setBusy(true);
    try {
      setSelected(await adminGetHost(id));
      setSp({ hostId: id }, { replace: true });
    } catch (e) {
      setError(getErrorMessage(e, "Failed to open this host."));
    } finally {
      setBusy(false);
    }
  };
  useEffect(() => {
    const id = sp.get("hostId");
    if (id) void openHost(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const run = async (fn: () => Promise<unknown>) => {
    if (!selected) return;
    setBusy(true);
    setModalError(null);
    try {
      await fn();
      setModal(null);
      await Promise.all([openHost(selected.id), load()]);
    } catch (e) {
      setModalError(getErrorMessage(e, "That didn't work. Try again."));
    } finally {
      setBusy(false);
    }
  };

  const verified = selected?.isVerified === "verified";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-neutral-500">Admin / Hosts</p>
          <h1 className="mt-1 font-serif text-2xl font-normal tracking-tight text-white">Hosts and badges</h1>
          <p className="mt-1 text-xs text-neutral-400">Give trust badges, and suspend hosts who break the rules. Every action is logged.</p>
        </div>
        <button type="button" onClick={() => void load()} className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-neutral-800 px-4 py-2 text-xs font-semibold text-neutral-300 hover:text-white">
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>
      <ErrorBanner message={error} />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <Panel title="Hosts" className="xl:col-span-7" action={<span className="text-[10px] text-neutral-500">{pages.total.toLocaleString()} total</span>}>
          <div className="mb-3 flex flex-wrap gap-2">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-500" />
              <input
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
                placeholder="Name, business, username, email or ID"
                className="w-full rounded-xl border border-neutral-800 bg-neutral-900 py-2 pl-9 pr-3 text-xs text-white outline-none focus:border-neutral-600"
              />
            </div>
            <select
              value={badge}
              aria-label="Badge"
              onChange={(e) => {
                setBadge(e.target.value as BadgeLevel | "");
                setPage(1);
              }}
              className="rounded-xl border border-neutral-800 bg-neutral-900 px-3 py-2 text-xs text-white outline-none [color-scheme:dark]"
            >
              <option value="">Any badge</option>
              {LEVELS.map((l) => (
                <option key={l.value} value={l.value}>
                  {l.label}
                </option>
              ))}
            </select>
            <select
              value={state}
              aria-label="Account state"
              onChange={(e) => {
                setState(e.target.value as typeof state);
                setPage(1);
              }}
              className="rounded-xl border border-neutral-800 bg-neutral-900 px-3 py-2 text-xs text-white outline-none [color-scheme:dark]"
            >
              <option value="">Everyone</option>
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
              <option value="unverified">Not verified</option>
            </select>
          </div>
          {loading ? (
            <div className="text-xs text-neutral-500">Loading hosts...</div>
          ) : hosts.length === 0 ? (
            <EmptyState message="No hosts match." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-neutral-800 text-neutral-400">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Host</th>
                    <th className="py-2 pr-3 font-medium">Badge</th>
                    <th className="py-2 pr-3 text-right font-medium">Events</th>
                    <th className="py-2 pr-3 text-right font-medium">Sold</th>
                    <th className="py-2 text-right font-medium">Rating</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-900">
                  {hosts.map((h) => (
                    <tr key={h.id} onClick={() => void openHost(h.id)} className={`cursor-pointer hover:bg-neutral-900/50 ${selected?.id === h.id ? "bg-neutral-900/60" : ""}`}>
                      <td className="py-3 pr-3">
                        <p className="flex items-center gap-1.5 font-medium text-white">
                          {h.displayName}
                          {h.suspendedAt && <StatusPill value="SUSPENDED" />}
                        </p>
                        <p className="text-[10px] text-neutral-500">{h.email}</p>
                      </td>
                      <td className="py-3 pr-3">
                        {h.badgeLevel !== "NONE" ? <HostBadge level={h.badgeLevel} /> : <span className="text-neutral-600">—</span>}
                        {h.suggestedBadge !== h.badgeLevel && !h.suspendedAt && (
                          <p className="mt-1 inline-flex items-center gap-1 text-[10px] text-amber-300">
                            <Sparkles className="h-3 w-3" />
                            Suggest {LEVEL_LABEL[h.suggestedBadge]}
                          </p>
                        )}
                      </td>
                      <td className="py-3 pr-3 text-right tabular-nums text-neutral-300">{h.stats.pastEvents + h.stats.upcomingEvents}</td>
                      <td className="py-3 pr-3 text-right tabular-nums text-neutral-300">{h.stats.ticketsSold.toLocaleString()}</td>
                      <td className="py-3 text-right tabular-nums text-neutral-300">
                        {h.stats.averageRating !== null ? `${h.stats.averageRating.toFixed(1)} (${h.stats.reviewCount})` : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {pages.totalPages > 1 && (
                <div className="mt-3 flex items-center justify-between text-[11px] text-neutral-400">
                  <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="cursor-pointer rounded-full border border-neutral-800 px-3 py-1.5 disabled:opacity-40">
                    Previous
                  </button>
                  <span>
                    Page {page} of {pages.totalPages}
                  </span>
                  <button type="button" disabled={page >= pages.totalPages} onClick={() => setPage((p) => p + 1)} className="cursor-pointer rounded-full border border-neutral-800 px-3 py-1.5 disabled:opacity-40">
                    Next
                  </button>
                </div>
              )}
            </div>
          )}
        </Panel>

        <Panel title="Host" className="xl:col-span-5">
          {!selected ? (
            <EmptyState message={busy ? "Opening..." : "Pick a host to see their record, set a badge or suspend them."} />
          ) : (
            <div className="space-y-5 text-xs">
              <div className="flex items-start gap-3">
                {selected.avatarUrl ? (
                  <img src={selected.avatarUrl} alt="" className="h-12 w-12 rounded-full object-cover" />
                ) : (
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-neutral-800 text-sm font-semibold text-white">
                    {selected.displayName.slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-white">
                    {selected.displayName}
                    {selected.badgeLevel !== "NONE" && <HostBadge level={selected.badgeLevel} compact />}
                  </p>
                  <p className="truncate text-neutral-400">
                    {selected.email}
                    {selected.username ? ` · @${selected.username}` : ""}
                  </p>
                  <p className="mt-1 flex flex-wrap gap-1.5">
                    <StatusPill value={verified ? "VERIFIED" : selected.isVerified || "UNVERIFIED"} />
                    {selected.suspendedAt && <StatusPill value="SUSPENDED" />}
                  </p>
                </div>
                {(
                  <Link to={`/hosts/${selected.id}`} target="_blank" className="shrink-0 text-[11px] font-semibold text-neutral-400 underline-offset-4 hover:text-white hover:underline">
                    Public page
                  </Link>
                )}
              </div>

              {selected.suspendedAt && (
                <div className="rounded-xl border border-rose-500/30 bg-rose-950/30 p-3 text-rose-200">
                  Suspended {new Date(selected.suspendedAt).toLocaleString()}.{selected.suspendedReason ? ` Reason: ${selected.suspendedReason}` : ""}
                </div>
              )}

              <div className="grid grid-cols-3 gap-2">
                <Stat label="Past events" value={selected.stats.pastEvents} />
                <Stat label="Upcoming" value={selected.stats.upcomingEvents} />
                <Stat label="Cancelled" value={selected.stats.cancelledEvents} />
                <Stat label="Tickets sold" value={selected.stats.ticketsSold.toLocaleString()} />
                <Stat label="Checked in" value={selected.stats.checkedIn.toLocaleString()} />
                <Stat label="Refunded" value={selected.stats.refundedTickets.toLocaleString()} />
                <Stat
                  label="Rating"
                  value={
                    selected.stats.averageRating !== null ? (
                      <span className="inline-flex items-center gap-1">
                        <Star className="h-3 w-3 fill-amber-300 text-amber-300" />
                        {selected.stats.averageRating.toFixed(1)}
                      </span>
                    ) : (
                      "—"
                    )
                  }
                />
                <Stat label="Reviews" value={selected.stats.reviewCount} />
                <Stat label="Followers" value={selected.stats.followers.toLocaleString()} />
              </div>

              <div>
                <p className="mb-2 font-semibold text-neutral-300">Badge</p>
                {!verified && <p className="mb-2 text-neutral-500">Only hosts who passed the ID check can hold a badge.</p>}
                <div className="grid grid-cols-2 gap-2">
                  {LEVELS.map((l) => {
                    const current = selected.badgeLevel === l.value;
                    const disabled = current || busy || (!verified && l.value !== "NONE") || Boolean(selected.suspendedAt && l.value !== "NONE");
                    return (
                      <button
                        key={l.value}
                        type="button"
                        disabled={disabled}
                        onClick={() => {
                          setModalError(null);
                          setModal({ kind: "badge", level: l.value });
                        }}
                        className={`cursor-pointer rounded-xl border p-3 text-left transition disabled:cursor-not-allowed ${
                          current ? "border-white bg-white/10" : "border-neutral-800 hover:border-neutral-600 disabled:opacity-40"
                        }`}
                      >
                        <p className="flex items-center justify-between gap-2 font-semibold text-white">
                          {l.label}
                          {selected.suggestedBadge === l.value && !current && <Sparkles className="h-3.5 w-3.5 text-amber-300" aria-label="Suggested" />}
                        </p>
                        <p className="mt-0.5 text-[10px] text-neutral-500">{current ? "Current" : l.hint}</p>
                      </button>
                    );
                  })}
                </div>
                {selected.suggestedBadge !== selected.badgeLevel && (
                  <p className="mt-2 text-[11px] text-neutral-500">
                    Their record fits <span className="text-amber-300">{LEVEL_LABEL[selected.suggestedBadge]}</span>. You decide.
                  </p>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {selected.suspendedAt ? (
                  <button
                    type="button"
                    onClick={() => {
                      setModalError(null);
                      setModal({ kind: "unsuspend" });
                    }}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-semibold text-black"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Lift suspension
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setModalError(null);
                      setModal({ kind: "suspend" });
                    }}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-rose-500/40 px-4 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/10"
                  >
                    <Ban className="h-3.5 w-3.5" />
                    Suspend host
                  </button>
                )}
              </div>

              {(selected.events || []).length > 0 && (
                <div>
                  <p className="mb-2 font-semibold text-neutral-300">Recent events</p>
                  <div className="divide-y divide-neutral-900 rounded-xl border border-neutral-800">
                    {(selected.events || []).map((ev) => (
                      <Link key={ev.id} to={`${adminPath("events")}?eventId=${ev.id}`} className="flex items-center justify-between gap-3 px-3 py-2 hover:bg-neutral-900/50">
                        <span className="min-w-0">
                          <span className="block truncate text-neutral-200">{ev.title}</span>
                          <span className="text-[10px] text-neutral-500">{new Date(ev.startDate).toLocaleDateString()}</span>
                        </span>
                        <StatusPill value={ev.status} />
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <p className="mb-2 font-semibold text-neutral-300">History</p>
                {(selected.history || []).length === 0 ? (
                  <p className="text-neutral-500">No admin actions yet.</p>
                ) : (
                  <ol className="space-y-2">
                    {(selected.history || []).map((h) => (
                      <li key={h.id} className="rounded-xl border border-neutral-800 bg-neutral-900/30 px-3 py-2">
                        <p className="flex justify-between gap-3">
                          <span className="font-semibold text-neutral-200">{ACTION_LABEL(h.action)}</span>
                          <span className="shrink-0 text-[10px] text-neutral-500">{new Date(h.createdAt).toLocaleString()}</span>
                        </p>
                        {h.reason && <p className="mt-1 text-neutral-400">{h.reason}</p>}
                        {h.admin && <p className="mt-1 text-[10px] text-neutral-600">by {h.admin.name || h.admin.email}</p>}
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </div>
          )}
        </Panel>
      </div>

      <ReasonModal
        open={modal?.kind === "badge"}
        optional
        title={modal?.kind === "badge" ? `Set badge: ${LEVEL_LABEL[modal.level]}` : ""}
        body={
          modal?.kind === "badge" && (modal.level === "TRUSTED" || modal.level === "TOP")
            ? "The badge shows on their profile and events right away, and we let them know by email."
            : "The badge on their profile and events changes right away."
        }
        confirmLabel="Save badge"
        busy={busy}
        error={modalError}
        onClose={() => setModal(null)}
        onConfirm={(reason) => modal?.kind === "badge" && selected && void run(() => adminSetBadge(selected.id, modal.level, reason || undefined))}
      />
      <ReasonModal
        open={modal?.kind === "suspend"}
        danger
        title="Suspend this host"
        body={
          <>
            They're signed out everywhere and can't sign in. Their live events are taken down and stop selling; tickets already sold still
            work. We email them the reason you give.
          </>
        }
        confirmLabel="Suspend"
        busy={busy}
        error={modalError}
        onClose={() => setModal(null)}
        onConfirm={(reason) => selected && void run(() => adminSuspendUser(selected.id, reason))}
      />
      <ReasonModal
        open={modal?.kind === "unsuspend"}
        optional
        title="Lift the suspension"
        body="They can sign in again, and the events taken down by the suspension go back on sale."
        confirmLabel="Lift suspension"
        busy={busy}
        error={modalError}
        onClose={() => setModal(null)}
        onConfirm={(reason) => selected && void run(() => adminUnsuspendUser(selected.id, reason || undefined))}
      />
    </div>
  );
};

export default HostsPage;

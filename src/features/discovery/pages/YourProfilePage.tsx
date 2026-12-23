import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Camera, Check, LogOut, Pencil, X } from "lucide-react";
import { useAuth } from "../../../context/AuthContext";
import { apiClient } from "../../../lib/api-client";
import { prepareAvatar } from "../../../lib/image";
import Avatar from "@/components/ui/Avatar";
import { isTicketPast, useMyTickets } from "../hooks/useMyTickets";
import OrderHistory from "../components/OrderHistory";
import ChangePasswordForm from "@/components/ChangePasswordForm";

type Field = "fullName" | "phoneNumber";

const PHONE_RE = /^\+?[0-9]{7,15}$/;

const Row: React.FC<{
  label: string;
  value: React.ReactNode;
  hint?: string;
  action?: React.ReactNode;
}> = ({ label, value, hint, action }) => (
  <div className="grid grid-cols-[1fr_auto] items-center gap-4 border-t border-white/[0.07] py-5 sm:grid-cols-[180px_1fr_auto]">
    <dt className="text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500 sm:text-[12px]">{label}</dt>
    <dd className="col-span-2 row-start-2 min-w-0 text-[15px] text-white sm:col-span-1 sm:row-start-auto">
      {value}
      {hint && <p className="mt-1 text-[12px] text-neutral-500">{hint}</p>}
    </dd>
    <div className="col-start-2 row-start-1 justify-self-end sm:col-start-auto sm:row-start-auto">{action}</div>
  </div>
);

export const YourProfilePage: React.FC = () => {
  const { user, logout, refetchUser } = useAuth();
  const { data: tickets = [] } = useMyTickets();
  const fileRef = useRef<HTMLInputElement>(null);

  const [editing, setEditing] = useState<Field | null>(null);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [confirmSignOut, setConfirmSignOut] = useState(false);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(t);
  }, [notice]);

  const name = user?.fullName || user?.username || user?.email?.split("@")[0] || "";
  const phone = user?.phoneNumber || user?.phone || "";
  const memberSince = user?.createdAt ? new Date(user.createdAt) : null;

  const stats = useMemo(() => {
    const now = Date.now();
    const upcomingEvents = new Set(tickets.filter((t) => !isTicketPast(t, now)).map((t) => t.eventId));
    const attended = new Set(tickets.filter((t) => t.state === "checked-in").map((t) => t.eventId));
    const next = tickets
      .filter((t) => !isTicketPast(t, now) && t.startDate)
      .sort((a, b) => new Date(a.startDate!).getTime() - new Date(b.startDate!).getTime())[0];
    return { upcoming: upcomingEvents.size, attended: attended.size, total: tickets.filter((t) => t.state !== "refunded").length, next };
  }, [tickets]);

  const patchMe = async (body: Record<string, unknown>, ok: string) => {
    await apiClient.patch("/auth/me", body);
    await refetchUser();
    setNotice({ tone: "ok", text: ok });
  };

  const startEdit = (field: Field) => {
    setEditing(field);
    setDraft(field === "fullName" ? user?.fullName || "" : phone);
  };

  const saveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const value = draft.trim();
    if (editing === "fullName" && (value.length < 2 || value.length > 100)) {
      setNotice({ tone: "error", text: "Your name needs 2 to 100 characters." });
      return;
    }
    const normalizedPhone = value.replace(/[\s()-]/g, "");
    if (editing === "phoneNumber" && !PHONE_RE.test(normalizedPhone)) {
      setNotice({ tone: "error", text: "Enter a phone number with its country code, like +2348012345678." });
      return;
    }
    try {
      setSaving(true);
      await patchMe(
        editing === "fullName" ? { fullName: value } : { phoneNumber: normalizedPhone },
        editing === "fullName" ? "Name updated." : "Phone number updated.",
      );
      setEditing(null);
    } catch (err) {
      setNotice({ tone: "error", text: err instanceof Error ? err.message : "That didn't save. Try again." });
    } finally {
      setSaving(false);
    }
  };

  const onPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      setPhotoBusy(true);
      const dataUrl = await prepareAvatar(file);
      await patchMe({ avatarUrl: dataUrl }, "Photo updated.");
    } catch (err) {
      setNotice({ tone: "error", text: err instanceof Error ? err.message : "That photo couldn't be uploaded." });
    } finally {
      setPhotoBusy(false);
    }
  };

  const removePhoto = async () => {
    try {
      setPhotoBusy(true);
      await patchMe({ avatarUrl: null }, "Photo removed.");
    } catch (err) {
      setNotice({ tone: "error", text: err instanceof Error ? err.message : "Couldn't remove the photo." });
    } finally {
      setPhotoBusy(false);
    }
  };

  // logout() clears the session and reloads to the landing page.
  const signOut = () => logout();

  const editButton = (field: Field) =>
    editing === field ? null : (
      <button
        type="button"
        onClick={() => startEdit(field)}
        className="inline-flex cursor-pointer items-center gap-1.5 text-[12px] font-semibold text-neutral-300 transition hover:text-white"
      >
        <Pencil className="h-3.5 w-3.5" /> Edit
      </button>
    );

  const editForm = (field: Field) => (
    <form onSubmit={saveEdit} className="flex flex-wrap items-center gap-2">
      <input
        autoFocus
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        type={field === "phoneNumber" ? "tel" : "text"}
        inputMode={field === "phoneNumber" ? "tel" : undefined}
        autoComplete={field === "phoneNumber" ? "tel" : "name"}
        aria-label={field === "phoneNumber" ? "Phone number" : "Full name"}
        placeholder={field === "phoneNumber" ? "+2348012345678" : "Your name"}
        maxLength={field === "phoneNumber" ? 20 : 100}
        className="min-w-0 flex-1 border border-white/20 bg-white/[0.04] px-3 py-2 text-[15px] text-white outline-none focus:border-white"
      />
      <button type="submit" disabled={saving} className="inline-flex cursor-pointer items-center gap-1.5 bg-white px-3.5 py-2 text-[13px] font-bold text-black disabled:opacity-50">
        <Check className="h-4 w-4" /> {saving ? "Saving…" : "Save"}
      </button>
      <button type="button" onClick={() => setEditing(null)} aria-label="Cancel" className="cursor-pointer p-2 text-neutral-400 hover:text-white">
        <X className="h-4 w-4" />
      </button>
    </form>
  );

  return (
    <div className="mx-auto max-w-4xl px-4 pb-16 pt-10 sm:px-6">
      {/* Identity */}
      <section className="flex flex-col gap-6 sm:flex-row sm:items-end">
        <div className="relative w-fit">
          <Avatar name={name} src={user?.avatarUrl} size={112} className={photoBusy ? "opacity-50" : ""} />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={photoBusy}
            aria-label={user?.avatarUrl ? "Change photo" : "Add photo"}
            className="absolute -bottom-1 -right-1 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border-4 border-[#0b0b0c] bg-white text-black transition hover:bg-[#E8202A] hover:text-white disabled:opacity-60"
          >
            {photoBusy ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-black/20 border-t-black" /> : <Camera className="h-4 w-4" />}
          </button>
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={onPhoto} />
        </div>
        <div className="min-w-0">
          <h1 className="break-words font-serif text-5xl leading-[0.95] text-white sm:text-6xl">{name || "Your profile"}</h1>
          <p className="mt-2 text-[14px] text-neutral-400">
            {user?.username ? `@${user.username}` : user?.email}
            {memberSince ? ` · Member since ${memberSince.toLocaleDateString(undefined, { month: "long", year: "numeric" })}` : ""}
          </p>
          {user?.avatarUrl && (
            <button type="button" onClick={removePhoto} disabled={photoBusy} className="mt-2 cursor-pointer text-[12px] text-neutral-500 underline-offset-4 hover:text-white hover:underline">
              Remove photo
            </button>
          )}
        </div>
      </section>

      <AnimatePresence>
        {notice && (
          <motion.p
            role={notice.tone === "error" ? "alert" : "status"}
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className={`mt-6 border px-4 py-3 text-[13px] ${
              notice.tone === "ok" ? "border-emerald-500/30 bg-emerald-950/30 text-emerald-200" : "border-[#E8202A]/40 bg-[#1a0b0c] text-neutral-100"
            }`}
          >
            {notice.text}
          </motion.p>
        )}
      </AnimatePresence>

      {/* Stats */}
      <dl className="mt-10 grid grid-cols-3 border-y border-white/10">
        {[
          ["Upcoming", stats.upcoming],
          ["Attended", stats.attended],
          ["Tickets", stats.total],
        ].map(([label, n], i) => (
          <div key={label} className={`py-6 ${i ? "border-l border-white/10 pl-5 sm:pl-8" : ""}`}>
            <dd className="font-serif text-5xl leading-none text-white tabular-nums">{n}</dd>
            <dt className="mt-2 text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500">{label}</dt>
          </div>
        ))}
      </dl>

      {/* Next up */}
      {stats.next ? (
        <Link
          to="/tickets"
          className="group mt-8 grid grid-cols-[72px_1fr_auto] items-center gap-4 border border-white/10 bg-white/[0.03] p-3 pr-5 transition hover:border-white/40"
        >
          <div className="aspect-square overflow-hidden bg-neutral-900">
            {stats.next.flyerUrl && <img src={stats.next.flyerUrl} alt="" className="h-full w-full object-cover" />}
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#ff4d55]">Next up</p>
            <p className="mt-1 truncate font-serif text-xl text-white">{stats.next.eventTitle}</p>
            <p className="truncate text-[12px] text-neutral-400">
              {new Date(stats.next.startDate!).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
            </p>
          </div>
          <ArrowRight className="h-5 w-5 text-neutral-500 transition group-hover:translate-x-0.5 group-hover:text-white" />
        </Link>
      ) : (
        <Link
          to="/events"
          className="group mt-8 flex items-center justify-between border border-dashed border-white/15 p-5 transition hover:border-white/40"
        >
          <span>
            <span className="block font-serif text-xl text-white">Nothing booked yet.</span>
            <span className="text-[13px] text-neutral-400">See what's on this week.</span>
          </span>
          <ArrowRight className="h-5 w-5 text-neutral-500 transition group-hover:translate-x-0.5 group-hover:text-white" />
        </Link>
      )}

      {/* Details */}
      <section className="mt-14">
        <h2 className="mb-2 font-serif text-3xl text-white">Account</h2>
        <dl className="border-b border-white/[0.07]">
          <Row label="Name" value={editing === "fullName" ? editForm("fullName") : user?.fullName || "—"} action={editButton("fullName")} />
          <Row label="Email" value={user?.email || "—"} hint="You sign in with this address." />
          <Row
            label="Phone"
            value={editing === "phoneNumber" ? editForm("phoneNumber") : phone || <span className="text-neutral-500">Not added</span>}
            action={editButton("phoneNumber")}
          />
          {user?.location && <Row label="Location" value={user.location} />}
          <Row label="Password" value={<ChangePasswordForm />} />
        </dl>
      </section>

      <OrderHistory />

      {/* Sign out */}
      <section className="mt-14">
        {confirmSignOut ? (
          <div className="flex flex-wrap items-center gap-3 border border-white/10 p-5">
            <p className="flex-1 text-[14px] text-white">Sign out on this device?</p>
            <button type="button" onClick={() => setConfirmSignOut(false)} className="cursor-pointer px-4 py-2.5 text-[13px] font-semibold text-neutral-300 hover:text-white">
              Stay
            </button>
            <button type="button" onClick={signOut} className="cursor-pointer bg-[#E8202A] px-4 py-2.5 text-[13px] font-bold text-white hover:bg-[#ff2f39]">
              Sign out
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmSignOut(true)}
            className="inline-flex cursor-pointer items-center gap-2 text-[14px] font-semibold text-neutral-400 transition hover:text-[#ff4d55]"
          >
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        )}
      </section>
    </div>
  );
};

export default YourProfilePage;

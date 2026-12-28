import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Camera, Check, ExternalLink, LogOut, Pencil, X } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import BirthdayInput from "@/components/BirthdayInput";
import LocationButton from "@/components/LocationButton";
import SocialLinksEditor from "@/components/SocialLinksEditor";
import DeleteAccount from "@/components/DeleteAccount";
import SmsOptIn from "@/components/SmsOptIn";
import { formatBirthday, parseStoredBirthday, validateBirthday, type BirthdayParts } from "@/lib/dates";
import { parseLatLng, toLatLngString, useUserLocation } from "@/lib/location";
import { getFollowing } from "@/features/hosts/api";
import { useAuth } from "../../../context/AuthContext";
import { apiClient } from "../../../lib/api-client";
import { prepareAvatar } from "../../../lib/image";
import Avatar from "@/components/ui/Avatar";
import { isTicketPast, useMyTickets } from "../hooks/useMyTickets";
import OrderHistory from "../components/OrderHistory";
import ChangePasswordForm from "@/components/ChangePasswordForm";

type Field = "fullName" | "phoneNumber" | "bio" | "birthday";

const BIO_MAX = 280;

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
  const [birthdayDraft, setBirthdayDraft] = useState<BirthdayParts>({ month: "", day: "", year: "" });
  const { location: deviceLocation, clear: clearDeviceLocation } = useUserLocation();
  const { data: following = [] } = useQuery({
    queryKey: ["following", user?.id],
    enabled: Boolean(user?.id),
    retry: false,
    queryFn: getFollowing,
  });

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
    if (field === "birthday") {
      setBirthdayDraft(parseStoredBirthday(user?.birthday) || { month: "", day: "", year: "" });
      return;
    }
    setDraft(field === "fullName" ? user?.fullName || "" : field === "bio" ? user?.bio || "" : phone);
  };

  const saveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (editing === "birthday") {
      const result = validateBirthday(birthdayDraft);
      if ("error" in result) {
        setNotice({ tone: "error", text: result.error });
        return;
      }
      try {
        setSaving(true);
        await patchMe({ birthday: result.value }, "Birthday updated.");
        setEditing(null);
      } catch (err) {
        setNotice({ tone: "error", text: err instanceof Error ? err.message : "That didn't save. Try again." });
      } finally {
        setSaving(false);
      }
      return;
    }
    if (editing === "bio") {
      const bio = draft.trim();
      if (bio.length > BIO_MAX) {
        setNotice({ tone: "error", text: `Keep your bio under ${BIO_MAX} characters.` });
        return;
      }
      try {
        setSaving(true);
        await patchMe({ bio: bio || null }, bio ? "Bio updated." : "Bio removed.");
        setEditing(null);
      } catch (err) {
        setNotice({ tone: "error", text: err instanceof Error ? err.message : "That didn't save. Try again." });
      } finally {
        setSaving(false);
      }
      return;
    }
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

  const saveButtons = (
    <>
      <button type="submit" disabled={saving} className="inline-flex cursor-pointer items-center gap-1.5 bg-white px-3.5 py-2 text-[13px] font-bold text-black disabled:opacity-50">
        <Check className="h-4 w-4" /> {saving ? "Saving…" : "Save"}
      </button>
      <button type="button" onClick={() => setEditing(null)} aria-label="Cancel" className="cursor-pointer p-2 text-neutral-400 hover:text-white">
        <X className="h-4 w-4" />
      </button>
    </>
  );

  const birthdayForm = (
    <form onSubmit={saveEdit} noValidate className="flex flex-wrap items-center gap-2">
      <BirthdayInput look="box" value={birthdayDraft} onChange={setBirthdayDraft} autoFocus />
      {saveButtons}
    </form>
  );

  const bioForm = (
    <form onSubmit={saveEdit} className="space-y-2">
      <textarea
        autoFocus
        value={draft}
        onChange={(e) => setDraft(e.target.value.slice(0, BIO_MAX))}
        rows={3}
        aria-label="Bio"
        placeholder="A line about you: the music you love, the parties you never miss…"
        className="w-full resize-none border border-white/20 bg-white/[0.04] px-3 py-2 text-[15px] text-white outline-none placeholder:text-neutral-600 focus:border-white"
      />
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] tabular-nums text-neutral-500">
          {draft.length}/{BIO_MAX}
        </span>
        <span className="flex items-center gap-2">{saveButtons}</span>
      </div>
    </form>
  );

  const accountLocation = parseLatLng(user?.location);
  const saveAccountLocation = async (loc: { lat: number; lng: number }) => {
    try {
      await patchMe({ location: toLatLngString(loc) }, "Location updated. Use Near me on Discover to see what's close.");
    } catch {
      // Older APIs don't accept location on PATCH /auth/me; the device copy still works for Near me.
      setNotice({ tone: "ok", text: "Location saved on this device. Use Near me on Discover to see what's close." });
    }
  };
  const locationValue = deviceLocation || accountLocation ? (
    <span>
      Shared
      <span className="block text-[12px] text-neutral-500">
        Used to show events near you.{deviceLocation ? ` Updated ${new Date(deviceLocation.at).toLocaleDateString(undefined, { day: "numeric", month: "short" })}.` : ""}
      </span>
    </span>
  ) : user?.location && !accountLocation ? (
    user.location
  ) : (
    <span className="text-neutral-500">Not shared</span>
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
          <Row
            label="Bio"
            value={editing === "bio" ? bioForm : user?.bio ? <span className="whitespace-pre-line break-words">{user.bio}</span> : <span className="text-neutral-500">Not added</span>}
            action={editButton("bio")}
          />
          <Row
            label="Birthday"
            value={editing === "birthday" ? birthdayForm : formatBirthday(user?.birthday) || <span className="text-neutral-500">Not added</span>}
            hint={editing === "birthday" ? "Month / Day / Year" : undefined}
            action={editButton("birthday")}
          />
          <Row
            label="Location"
            value={locationValue}
            action={
              <div className="flex flex-col items-end gap-2">
                <LocationButton label={deviceLocation || accountLocation ? "Update" : "Share location"} onLocated={saveAccountLocation} />
                {deviceLocation && (
                  <button type="button" onClick={clearDeviceLocation} className="cursor-pointer text-[12px] text-neutral-500 hover:text-white">
                    Stop using on this device
                  </button>
                )}
              </div>
            }
          />
          <Row label="Password" value={<ChangePasswordForm />} />
        </dl>
      </section>

      {/* Notifications */}
      <section className="mt-14" id="notifications">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-serif text-3xl text-white">Notifications</h2>
            <p className="mt-1 text-[13px] text-neutral-400">Choose how we reach you about your tickets and events.</p>
          </div>
          <Link to="/notifications" className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-neutral-300 hover:text-white">
            Email settings <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <SmsOptIn />
      </section>

      {/* Social links */}
      <section className="mt-14">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-serif text-3xl text-white">Social links</h2>
            <p className="mt-1 text-[13px] text-neutral-400">Shown on your public profile so people can find you.</p>
          </div>
          {user?.username && (
            <Link to={`/u/${encodeURIComponent(user.username)}`} className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-neutral-300 hover:text-white">
              <ExternalLink className="h-3.5 w-3.5" /> View public profile
            </Link>
          )}
        </div>
        <SocialLinksEditor value={user?.socials} onSave={(socials) => patchMe({ socials }, "Social links saved.")} />
      </section>

      {following.length > 0 && (
        <section className="mt-14">
          <h2 className="mb-4 font-serif text-3xl text-white">Hosts you follow</h2>
          <ul className="flex flex-wrap gap-3">
            {following.map((h) => (
              <li key={h.id}>
                <Link
                  to={`/hosts/${encodeURIComponent(h.username || h.id)}`}
                  className="flex items-center gap-2.5 border border-white/10 py-1.5 pl-1.5 pr-4 text-[13px] font-semibold text-white transition hover:border-white/40"
                >
                  <Avatar name={h.displayName} src={h.avatarUrl} size={32} />
                  {h.displayName}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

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

      <DeleteAccount />
    </div>
  );
};

export default YourProfilePage;

import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, CheckCircle2, AlertCircle, Camera, LogOut } from "lucide-react";
import { apiClient } from "@/lib/api-client";
import { useAuth } from "@/context/AuthContext";
import { prepareAvatar } from "@/lib/image";
import Avatar from "@/components/ui/Avatar";
import ChangePasswordForm from "@/components/ChangePasswordForm";
import SocialLinksEditor from "@/components/SocialLinksEditor";
import DeleteAccount from "@/components/DeleteAccount";
import SmsOptIn from "@/components/SmsOptIn";
import HostProfileForm from "./settings/HostProfileForm";

/** Same rule as PATCH /auth/me. */
const PHONE_RE = /^\+?[0-9]{7,15}$/;

const labelCls = "text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500";
const inputCls =
  "mt-2 w-full border border-white/10 bg-white/[0.03] px-3.5 py-3 text-[14px] text-white outline-none transition-colors placeholder:text-neutral-600 focus:border-white/40";

/** Settings rows: a label column on the left, the control on the right. */
const Row: React.FC<{ title: string; hint?: string; children: React.ReactNode }> = ({
  title,
  hint,
  children,
}) => (
  <div className="grid gap-4 border-t border-white/10 py-8 md:grid-cols-[240px_minmax(0,1fr)] md:gap-10">
    <div>
      <h2 className="text-[15px] font-semibold text-white">{title}</h2>
      {hint && <p className="mt-1.5 text-[13px] leading-relaxed text-neutral-500">{hint}</p>}
    </div>
    <div className="min-w-0">{children}</div>
  </div>
);

export const SettingsPage: React.FC = () => {
  const { user, logout, refetchUser } = useAuth();

  const savedName = user?.fullName || user?.name || "";
  const savedPhone = user?.phoneNumber || user?.phone || "";

  const [name, setName] = useState(savedName);
  const [phone, setPhone] = useState(savedPhone);
  const [saving, setSaving] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [banner, setBanner] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setName(savedName);
    setPhone(savedPhone);
  }, [savedName, savedPhone]);

  const normalizedPhone = phone.replace(/[\s()-]/g, "");
  const dirty = name.trim() !== savedName.trim() || normalizedPhone !== savedPhone.replace(/[\s()-]/g, "");

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      setBanner({ type: "error", message: "Your name needs at least 2 characters." });
      return;
    }
    if (normalizedPhone && !PHONE_RE.test(normalizedPhone)) {
      setBanner({ type: "error", message: "Enter the phone number with digits only, e.g. +2348012345678." });
      return;
    }
    try {
      setSaving(true);
      setBanner(null);
      const body: Record<string, unknown> = { fullName: trimmed };
      if (normalizedPhone) body.phoneNumber = normalizedPhone;
      await apiClient.patch("/auth/me", body);
      await refetchUser();
      setBanner({ type: "success", message: "Saved." });
    } catch (err: any) {
      setBanner({ type: "error", message: err?.message || "Couldn't save. Try again." });
    } finally {
      setSaving(false);
    }
  };

  const updatePhoto = async (avatarUrl: string | null, ok: string) => {
    try {
      setPhotoBusy(true);
      setBanner(null);
      await apiClient.patch("/auth/me", { avatarUrl });
      await refetchUser();
      setBanner({ type: "success", message: ok });
    } catch (err: any) {
      setBanner({ type: "error", message: err?.message || "Couldn't update the photo." });
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const dataUrl = await prepareAvatar(file);
      await updatePhoto(dataUrl, "Photo updated.");
    } catch (err: any) {
      setBanner({ type: "error", message: err?.message || "That image couldn't be used." });
    }
  };

  const verification = user?.isVerified;
  const isVerified = verification === "verified" || verification === true;
  const verificationLabel = isVerified
    ? { t: "Verified", c: "bg-emerald-400 text-black" }
    : verification === "pending"
      ? { t: "In review", c: "bg-amber-300 text-black" }
      : { t: "Not verified", c: "border border-white/20 text-neutral-300" };
  const stripeConnected = Boolean(user?.stripeAdded);
  const displayName = savedName || user?.username || "Organizer";

  return (
    <div className="mx-auto max-w-6xl pb-14">
      <p className={labelCls}>Account</p>
      <h1 className="mt-2 font-serif text-4xl leading-none text-white sm:text-5xl">Settings</h1>

      {banner && (
        <div
          role="status"
          className={`mt-8 flex items-center gap-3 border px-4 py-3 text-[13px] ${
            banner.type === "success"
              ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-300"
              : "border-[#E8202A]/40 bg-[#E8202A]/10 text-[#ff4d55]"
          }`}
        >
          {banner.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          {banner.message}
        </div>
      )}

      <div className="mt-10 max-w-4xl">
        <Row title="Photo" hint="Shown next to your name around Randévu.">
          <div className="flex items-center gap-5">
            <Avatar name={displayName} src={user?.avatarUrl} size={72} />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={photoBusy}
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-2 border border-white/15 px-4 py-2.5 text-[13px] font-bold text-white transition-colors hover:border-white/40 disabled:opacity-50"
              >
                <Camera className="h-4 w-4" />
                {photoBusy ? "Uploading…" : user?.avatarUrl ? "Change" : "Upload"}
              </button>
              {user?.avatarUrl && (
                <button
                  type="button"
                  disabled={photoBusy}
                  onClick={() => updatePhoto(null, "Photo removed.")}
                  className="px-3 py-2.5 text-[13px] font-bold text-neutral-400 hover:text-white disabled:opacity-50"
                >
                  Remove
                </button>
              )}
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />
            </div>
          </div>
        </Row>

        <Row title="Profile" hint="Your name appears on your events as the host.">
          <form onSubmit={handleSave} className="space-y-4">
            <label className="block">
              <span className={labelCls}>Name</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={100}
                autoComplete="name"
                placeholder="Your name or brand"
                className={inputCls}
              />
            </label>
            <label className="block">
              <span className={labelCls}>Phone</span>
              <input
                type="tel"
                inputMode="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                maxLength={20}
                autoComplete="tel"
                placeholder="+2348012345678"
                className={inputCls}
              />
            </label>
            <div className="block">
              <span className={labelCls}>Email</span>
              <p className="mt-2 border border-white/[0.06] px-3.5 py-3 text-[14px] text-neutral-400">
                {user?.email}
              </p>
              <p className="mt-2 text-[12px] text-neutral-500">You sign in with this address.</p>
            </div>
            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={saving || !dirty}
                className="bg-[#E8202A] px-5 py-3 text-[13px] font-bold text-white transition-colors hover:bg-[#ff2f39] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {saving ? "Saving…" : "Save changes"}
              </button>
            </div>
          </form>
        </Row>

        <Row title="Payouts" hint="Paid tickets need a connected Stripe account. Free events don't.">
          <div className="flex items-center justify-between gap-4 border border-white/10 px-5 py-4">
            <div className="flex items-center gap-3">
              <span
                className={`px-2 py-1 text-[10px] font-bold uppercase tracking-[0.15em] ${
                  stripeConnected ? "bg-emerald-400 text-black" : "border border-white/20 text-neutral-300"
                }`}
              >
                {stripeConnected ? "Connected" : "Not set up"}
              </span>
              <span className="text-[14px] text-neutral-300">Stripe</span>
            </div>
            <Link
              to="/organizer/payouts"
              className="inline-flex items-center gap-1 text-[13px] font-bold text-white hover:text-[#ff4d55]"
            >
              {stripeConnected ? "Manage" : "Connect"}
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        </Row>

        <Row title="Verification" hint="Randévu reviews organizers who sell paid tickets.">
          <div className="flex items-center gap-3 border border-white/10 px-5 py-4">
            <span className={`px-2 py-1 text-[10px] font-bold uppercase tracking-[0.15em] ${verificationLabel.c}`}>
              {verificationLabel.t}
            </span>
            <span className="text-[14px] text-neutral-400">
              {isVerified
                ? "Your organizer account is verified."
                : verification === "pending"
                  ? "We're reviewing your details."
                  : "Free events are open to you right away."}
            </span>
          </div>
        </Row>

        <Row title="Public profile" hint="What guests see on your host page and events.">
          <HostProfileForm />
        </Row>

        <Row title="Social links" hint="Instagram, TikTok, Facebook, X and YouTube. Shown on your host page and events.">
          <SocialLinksEditor
            value={user?.socials}
            onSave={async (socials) => {
              await apiClient.patch("/auth/me", { socials });
              await refetchUser();
            }}
          />
        </Row>

        <Row title="Text messages" hint="Optional texts about your orders and events. We text the phone number above.">
          <SmsOptIn />
        </Row>

        <Row title="Password" hint="Changing it signs you out on every other device.">
          <ChangePasswordForm />
        </Row>

        <Row title="Session">
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-2 border border-white/15 px-4 py-2.5 text-[13px] font-bold text-white transition-colors hover:border-[#E8202A] hover:text-[#ff4d55]"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </Row>
      </div>

      <DeleteAccount role="organizer" />
    </div>
  );
};

export default SettingsPage;

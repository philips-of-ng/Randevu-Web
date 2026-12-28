import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Check } from "lucide-react";
import { apiClient } from "@/lib/api-client";
import { useAuth } from "@/context/AuthContext";
import { normalizeSocial } from "@/lib/socials";

const BIO_MAX = 1000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^\+?[0-9]{7,15}$/;

const labelCls = "text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500";
const inputCls = (bad?: string) =>
  `mt-2 w-full border bg-white/[0.03] px-3.5 py-3 text-[14px] text-white outline-none transition-colors placeholder:text-neutral-600 focus:border-white/40 ${
    bad ? "border-[#E8202A]" : "border-white/10"
  }`;

/**
 * What guests see on the host profile and event pages: business name, bio and
 * public contact details. These are separate from the private account email and phone.
 */
export const HostProfileForm: React.FC = () => {
  const { user, refetchUser } = useAuth();
  const initial = {
    businessName: user?.businessName || "",
    bio: user?.bio || "",
    contactEmail: user?.contactEmail || "",
    contactPhone: user?.contactPhone || "",
    website: user?.website || "",
  };
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const key = JSON.stringify(initial);

  useEffect(() => {
    setForm(JSON.parse(key));
  }, [key]);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    if (errors[k]) setErrors((x) => ({ ...x, [k]: "" }));
  };

  const dirty = JSON.stringify(form) !== key;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (form.businessName.trim().length > 100) next.businessName = "Keep it under 100 characters.";
    if (form.contactEmail.trim() && !EMAIL_RE.test(form.contactEmail.trim())) next.contactEmail = "Enter a valid email, or leave it empty.";
    const phone = form.contactPhone.replace(/[\s()-]/g, "");
    if (phone && !PHONE_RE.test(phone)) next.contactPhone = "Use digits with the country code, like +14155550123.";
    let website: string | null = null;
    try {
      website = normalizeSocial("website", form.website);
    } catch (err) {
      next.website = err instanceof Error ? err.message : "Check the website address.";
    }
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;

    try {
      setBusy(true);
      setStatus(null);
      await apiClient.patch("/auth/me", {
        businessName: form.businessName.trim() || null,
        bio: form.bio.trim() || null,
        contactEmail: form.contactEmail.trim() || null,
        contactPhone: phone || null,
        website,
      });
      await refetchUser();
      setStatus({ ok: true, text: "Public profile saved." });
    } catch (err) {
      setStatus({ ok: false, text: err instanceof Error ? err.message : "That didn't save. Try again." });
    } finally {
      setBusy(false);
    }
  };

  const publicPath = user ? `/hosts/${encodeURIComponent(user.username || String(user.id))}` : null;

  return (
    <form onSubmit={submit} noValidate className="max-w-xl space-y-5">
      <label className="block">
        <span className={labelCls}>Business or stage name</span>
        <input value={form.businessName} onChange={set("businessName")} maxLength={100} placeholder={user?.fullName || "e.g. Lagos Night Co."} className={inputCls(errors.businessName)} />
        <span className="mt-1 block text-[12px] text-neutral-500">{errors.businessName || "Shown as the host on your events. Leave empty to use your name."}</span>
      </label>
      <label className="block">
        <span className={labelCls}>About</span>
        <textarea
          value={form.bio}
          onChange={(e) => {
            setForm((f) => ({ ...f, bio: e.target.value.slice(0, BIO_MAX) }));
          }}
          rows={5}
          placeholder="What kind of events you throw, the crowd, the vibe…"
          className={`${inputCls()} resize-y`}
        />
        <span className="mt-1 block text-right text-[11px] tabular-nums text-neutral-600">
          {form.bio.length}/{BIO_MAX}
        </span>
      </label>
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block">
          <span className={labelCls}>Public email</span>
          <input type="email" value={form.contactEmail} onChange={set("contactEmail")} maxLength={200} placeholder="bookings@…" className={inputCls(errors.contactEmail)} />
          {errors.contactEmail && <span className="mt-1 block text-[12px] text-[#ff4d55]">{errors.contactEmail}</span>}
        </label>
        <label className="block">
          <span className={labelCls}>Public phone</span>
          <input type="tel" value={form.contactPhone} onChange={set("contactPhone")} maxLength={20} placeholder="+1…" className={inputCls(errors.contactPhone)} />
          {errors.contactPhone && <span className="mt-1 block text-[12px] text-[#ff4d55]">{errors.contactPhone}</span>}
        </label>
      </div>
      <label className="block">
        <span className={labelCls}>Website</span>
        <input value={form.website} onChange={set("website")} maxLength={200} inputMode="url" placeholder="yourdomain.com" className={inputCls(errors.website)} />
        {errors.website && <span className="mt-1 block text-[12px] text-[#ff4d55]">{errors.website}</span>}
      </label>
      <p className="text-[12px] text-neutral-500">Leave contact fields empty to keep them private. Guests can always message you on Randévu.</p>
      {status && (
        <p role="status" className={`text-[13px] ${status.ok ? "text-emerald-300" : "text-[#ff4d55]"}`}>
          {status.text}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-4">
        <button
          type="submit"
          disabled={busy || !dirty}
          className="inline-flex cursor-pointer items-center gap-2 bg-white px-5 py-3 text-[13px] font-bold text-black transition hover:bg-[#E8202A] hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
        >
          {status?.ok && !dirty ? <Check className="h-4 w-4" /> : null}
          {busy ? "Saving…" : "Save public profile"}
        </button>
        {publicPath && (
          <Link to={publicPath} className="inline-flex items-center gap-1 text-[13px] font-semibold text-neutral-300 hover:text-white">
            View your host page <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>
    </form>
  );
};

export default HostProfileForm;

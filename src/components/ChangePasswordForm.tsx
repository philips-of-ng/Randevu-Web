import React, { useState } from "react";
import { Eye, EyeOff, KeyRound } from "lucide-react";
import { apiClient } from "@/lib/api-client";
import { useAuth } from "@/context/AuthContext";

const inputCls =
  "w-full border border-white/10 bg-white/[0.03] px-3.5 py-3 pr-10 text-[14px] text-white outline-none transition-colors placeholder:text-neutral-600 focus:border-white/40";

/**
 * PATCH /auth/me/password. The API revokes every other session and returns a
 * fresh token, which replaces the one stored on this device.
 */
export const ChangePasswordForm: React.FC = () => {
  const { setAuthSession } = useAuth();
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const reset = () => {
    setCurrent("");
    setNext("");
    setConfirm("");
    setShow(false);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!current) return setMsg({ ok: false, text: "Enter your current password." });
    if (next.length < 8 || next.length > 100) return setMsg({ ok: false, text: "The new password needs 8 to 100 characters." });
    if (next === current) return setMsg({ ok: false, text: "Pick a password that's different from your current one." });
    if (next !== confirm) return setMsg({ ok: false, text: "The two new passwords don't match." });
    try {
      setBusy(true);
      setMsg(null);
      const res = await apiClient.patch("/auth/me/password", { currentPassword: current, newPassword: next });
      const body = res.data?.data || res.data || {};
      const token: string | undefined = body.token || res.data?.token;
      const user = body.user || res.data?.user;
      if (token && user) setAuthSession(token, user);
      reset();
      setOpen(false);
      setMsg({ ok: true, text: "Password changed. You've been signed out everywhere else." });
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error && err.message ? err.message : "Your password didn't change. Try again." });
    } finally {
      setBusy(false);
    }
  };

  const field = (label: string, value: string, set: (v: string) => void, auto: string) => (
    <label className="block">
      <span className="text-[12px] text-neutral-400">{label}</span>
      <span className="relative mt-1 block">
        <input
          type={show ? "text" : "password"}
          value={value}
          onChange={(e) => set(e.target.value)}
          autoComplete={auto}
          maxLength={100}
          className={inputCls}
        />
      </span>
    </label>
  );

  return (
    <div>
      {msg && (
        <p
          role={msg.ok ? "status" : "alert"}
          className={`mb-4 border px-4 py-3 text-[13px] ${
            msg.ok ? "border-emerald-500/30 bg-emerald-950/30 text-emerald-200" : "border-[#E8202A]/40 bg-[#1a0b0c] text-neutral-100"
          }`}
        >
          {msg.text}
        </p>
      )}
      {!open ? (
        <button
          type="button"
          onClick={() => {
            setOpen(true);
            setMsg(null);
          }}
          className="inline-flex cursor-pointer items-center gap-2 border border-white/15 px-4 py-2.5 text-[13px] font-bold text-white transition-colors hover:border-white/40"
        >
          <KeyRound className="h-4 w-4" /> Change password
        </button>
      ) : (
        <form onSubmit={submit} className="max-w-md space-y-3">
          {field("Current password", current, setCurrent, "current-password")}
          {field("New password", next, setNext, "new-password")}
          {field("Confirm new password", confirm, setConfirm, "new-password")}
          <button
            type="button"
            onClick={() => setShow((v) => !v)}
            className="inline-flex cursor-pointer items-center gap-1.5 text-[12px] font-semibold text-neutral-400 hover:text-white"
          >
            {show ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {show ? "Hide passwords" : "Show passwords"}
          </button>
          <p className="text-[12px] text-neutral-500">At least 8 characters. Other devices will be signed out.</p>
          <div className="flex gap-2 pt-1">
            <button
              type="submit"
              disabled={busy}
              className="cursor-pointer bg-white px-5 py-3 text-[13px] font-bold text-black transition-colors hover:bg-[#E8202A] hover:text-white disabled:opacity-60"
            >
              {busy ? "Saving…" : "Update password"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                reset();
                setOpen(false);
                setMsg(null);
              }}
              className="cursor-pointer px-4 py-3 text-[13px] font-bold text-neutral-400 hover:text-white"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

export default ChangePasswordForm;

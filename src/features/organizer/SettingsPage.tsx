import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  User,
  Bell,
  ShieldCheck,
  Wallet,
  CheckCircle2,
  AlertCircle,
  Lock,
  ArrowUpRight,
  Save,
} from "lucide-react";
import { apiClient } from "@/lib/api-client";
import { useAuth } from "@/context/AuthContext";

interface NotificationPrefs {
  ticketSaleAlerts: boolean;
  payoutSummaries: boolean;
  checkInMilestones: boolean;
}

export const SettingsPage: React.FC = () => {
  const auth = useAuth();
  const user = auth?.user ?? null;
  const token = auth?.token ?? null;
  const setAuthSession =
    typeof auth?.setAuthSession === "function" ? auth.setAuthSession : null;

  const [name, setName] = useState<string>(user?.name || "");
  const [phone, setPhone] = useState<string>((user as any)?.phone || "");
  const [bio, setBio] = useState<string>((user as any)?.bio || "");
  const [savingProfile, setSavingProfile] = useState<boolean>(false);

  const [prefs, setPrefs] = useState<NotificationPrefs>({
    ticketSaleAlerts: true,
    payoutSummaries: true,
    checkInMilestones: false,
  });
  const [savingPrefs, setSavingPrefs] = useState<boolean>(false);

  const [currentPassword, setCurrentPassword] = useState<string>("");
  const [newPassword, setNewPassword] = useState<string>("");
  const [confirmPassword, setConfirmPassword] = useState<string>("");
  const [savingPassword, setSavingPassword] = useState<boolean>(false);

  const [banner, setBanner] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  useEffect(() => {
    if (user) {
      setName(user.name || "");
      setPhone((user as any)?.phone || "");
      setBio((user as any)?.bio || "");
    }
  }, [user]);

  useEffect(() => {
    let cancelled = false;

    const loadSettings = async () => {
      try {
        const res = await apiClient.get("/organizer/settings");
        const raw = res?.data?.data || res?.data || {};
        if (cancelled) return;

        if (raw.notifications && typeof raw.notifications === "object") {
          setPrefs((prev) => ({
            ticketSaleAlerts: Boolean(
              raw.notifications.ticketSaleAlerts ?? prev.ticketSaleAlerts
            ),
            payoutSummaries: Boolean(
              raw.notifications.payoutSummaries ?? prev.payoutSummaries
            ),
            checkInMilestones: Boolean(
              raw.notifications.checkInMilestones ?? prev.checkInMilestones
            ),
          }));
        }

        if (raw.profile && typeof raw.profile === "object") {
          if (typeof raw.profile.name === "string") setName(raw.profile.name);
          if (typeof raw.profile.phone === "string") setPhone(raw.profile.phone);
          if (typeof raw.profile.bio === "string") setBio(raw.profile.bio);
        }
      } catch {
        // Optional endpoint; local defaults remain active
      }
    };

    loadSettings();

    return () => {
      cancelled = true;
    };
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setBanner({
        type: "error",
        message: "Organizer display name is required.",
      });
      return;
    }

    try {
      setSavingProfile(true);
      setBanner(null);

      const payload = {
        name: name.trim(),
        phone: phone.trim(),
        bio: bio.trim(),
      };

      let res;
      try {
        res = await apiClient.patch("/organizer/profile", payload);
      } catch (primaryErr: any) {
        if (primaryErr?.response?.status === 404) {
          res = await apiClient.patch("/users/me", payload);
        } else {
          throw primaryErr;
        }
      }

      const updatedUser = res?.data?.user || res?.data?.data?.user;
      if (user && token && setAuthSession) {
        setAuthSession(
          token,
          updatedUser ? { ...user, ...updatedUser } : { ...user, ...payload }
        );
      }

      setBanner({
        type: "success",
        message: "Organizer profile updated.",
      });
    } catch (err: any) {
      setBanner({
        type: "error",
        message:
          err?.response?.data?.message ||
          "Could not save profile changes right now.",
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleTogglePref = async (key: keyof NotificationPrefs) => {
    const nextPrefs: NotificationPrefs = {
      ...prefs,
      [key]: !prefs[key],
    };
    setPrefs(nextPrefs);

    try {
      setSavingPrefs(true);
      await apiClient.patch("/organizer/settings/notifications", nextPrefs);
    } catch {
      // Keep optimistic toggle state if backend route is not wired yet
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);

    if (newPassword.length < 8) {
      setBanner({
        type: "error",
        message: "New password must be at least 8 characters long.",
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      setBanner({
        type: "error",
        message: "New password and confirmation do not match.",
      });
      return;
    }

    try {
      setSavingPassword(true);
      await apiClient.post("/auth/change-password", {
        currentPassword,
        newPassword,
      });

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setBanner({
        type: "success",
        message: "Password updated successfully.",
      });
    } catch (err: any) {
      setBanner({
        type: "error",
        message:
          err?.response?.data?.message ||
          "Could not update password. Verify your current password.",
      });
    } finally {
      setSavingPassword(false);
    }
  };

  const isVerified =
    (user as any)?.isVerified === "verified" ||
    (user as any)?.isVerified === true;
  const stripeConnected = Boolean(user?.stripeAdded);

  return (
    <div className="space-y-8 pb-14 max-w-4xl mx-auto text-white">
      {/* Page Header */}
      <div>
        <h1 className="font-serif text-2xl font-normal tracking-tight text-white sm:text-3xl">
          Organizer Settings
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-neutral-400">
          Manage your brand profile, payout readiness, notifications, and account
          security.
        </p>
      </div>

      {/* Feedback Banner */}
      {banner && (
        <div
          className={`flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-xs font-medium ${
            banner.type === "success"
              ? "border-emerald-500/30 bg-emerald-950/40 text-emerald-300"
              : "border-rose-500/30 bg-rose-950/40 text-rose-300"
          }`}
        >
          {banner.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
          )}
          <span>{banner.message}</span>
        </div>
      )}

      {/* Account Readiness Overview */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-3xl border border-neutral-800/90 bg-neutral-950/90 p-5 flex items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border ${
                stripeConnected
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                  : "border-amber-500/30 bg-amber-500/10 text-amber-400"
              }`}
            >
              <Wallet className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-white">Stripe Payouts</p>
              <p className="mt-0.5 text-[11px] text-neutral-400">
                {stripeConnected
                  ? "Connected · 88% real-time split active"
                  : "Required before publishing paid events"}
              </p>
            </div>
          </div>

          <Link
            to="/organizer/payouts"
            className="inline-flex items-center gap-1 rounded-full border border-neutral-800 bg-neutral-900 px-3 py-1.5 text-[11px] font-semibold text-neutral-200 hover:border-neutral-700 hover:text-white transition-colors shrink-0"
          >
            <span>{stripeConnected ? "Manage" : "Connect"}</span>
            <ArrowUpRight className="h-3 w-3" />
          </Link>
        </div>

        <div className="rounded-3xl border border-neutral-800/90 bg-neutral-950/90 p-5 flex items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border ${
                isVerified
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                  : "border-neutral-800 bg-neutral-900 text-neutral-400"
              }`}
            >
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-white">
                Organizer Verification
              </p>
              <p className="mt-0.5 text-[11px] text-neutral-400">
                {isVerified
                  ? "Verified organizer account"
                  : "Standard account · Free events enabled"}
              </p>
            </div>
          </div>

          <span
            className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
              isVerified
                ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30"
                : "bg-neutral-900 text-neutral-400 border border-neutral-800"
            }`}
          >
            {isVerified ? "VERIFIED" : "ACTIVE"}
          </span>
        </div>
      </section>

      {/* Brand & Profile Form */}
      <form
        onSubmit={handleSaveProfile}
        className="rounded-3xl border border-neutral-800/90 bg-neutral-950/90 p-6 sm:p-7 space-y-5"
      >
        <div className="flex items-center gap-2.5">
          <User className="h-4 w-4 text-amber-400" />
          <h2 className="text-base font-semibold text-white">
            Brand &amp; Profile Details
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
              Organizer / Brand Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Midnight Collective"
              className="w-full rounded-2xl border border-neutral-800 bg-neutral-900/90 px-4 py-3 text-xs text-white placeholder-neutral-500 outline-none focus:border-neutral-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
              Account Email
            </label>
            <input
              type="email"
              disabled
              value={user?.email || ""}
              className="w-full rounded-2xl border border-neutral-800/70 bg-neutral-900/40 px-4 py-3 text-xs text-neutral-400 cursor-not-allowed"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
              Support Phone Number
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+1 (555) 234-5678"
              className="w-full rounded-2xl border border-neutral-800 bg-neutral-900/90 px-4 py-3 text-xs text-white placeholder-neutral-500 outline-none focus:border-neutral-600"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
              Public Organizer Bio
            </label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Tell attendees about the experiences and events you host..."
              className="w-full rounded-2xl border border-neutral-800 bg-neutral-900/90 px-4 py-3 text-xs text-white placeholder-neutral-500 outline-none focus:border-neutral-600 resize-none"
            />
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-black hover:bg-neutral-200 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{savingProfile ? "Saving..." : "Save Profile"}</span>
          </button>
        </div>
      </form>

      {/* Notification Preferences */}
      <section className="rounded-3xl border border-neutral-800/90 bg-neutral-950/90 p-6 sm:p-7 space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Bell className="h-4 w-4 text-amber-400" />
            <h2 className="text-base font-semibold text-white">
              Notification Preferences
            </h2>
          </div>
          {savingPrefs && (
            <span className="text-[11px] text-neutral-500">Syncing...</span>
          )}
        </div>

        <div className="divide-y divide-neutral-800/70">
          {(
            [
              {
                key: "ticketSaleAlerts",
                title: "Instant Ticket Sale Alerts",
                desc: "Get notified whenever an attendee purchases or claims a ticket.",
              },
              {
                key: "payoutSummaries",
                title: "Settlement & Payout Summaries",
                desc: "Receive summaries of your 88% net earnings and Stripe transfers.",
              },
              {
                key: "checkInMilestones",
                title: "Door Check-In Milestones",
                desc: "Alerts at 25%, 50%, 75%, and 100% attendee check-in capacity.",
              },
            ] as const
          ).map((item) => {
            const enabled = prefs[item.key];
            return (
              <div
                key={item.key}
                className="flex items-center justify-between gap-4 py-4 first:pt-0 last:pb-0"
              >
                <div>
                  <p className="text-xs font-semibold text-white">
                    {item.title}
                  </p>
                  <p className="mt-0.5 text-[11px] text-neutral-400">
                    {item.desc}
                  </p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  onClick={() => handleTogglePref(item.key)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                    enabled ? "bg-amber-500" : "bg-neutral-800"
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      enabled ? "translate-x-6" : "translate-x-1"
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Password & Security */}
      <form
        onSubmit={handleUpdatePassword}
        className="rounded-3xl border border-neutral-800/90 bg-neutral-950/90 p-6 sm:p-7 space-y-5"
      >
        <div className="flex items-center gap-2.5">
          <Lock className="h-4 w-4 text-amber-400" />
          <h2 className="text-base font-semibold text-white">
            Security &amp; Password
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
              Current Password
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-2xl border border-neutral-800 bg-neutral-900/90 px-4 py-3 text-xs text-white placeholder-neutral-500 outline-none focus:border-neutral-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
              New Password
            </label>
            <input
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Min. 8 characters"
              className="w-full rounded-2xl border border-neutral-800 bg-neutral-900/90 px-4 py-3 text-xs text-white placeholder-neutral-500 outline-none focus:border-neutral-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
              Confirm New Password
            </label>
            <input
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repeat new password"
              className="w-full rounded-2xl border border-neutral-800 bg-neutral-900/90 px-4 py-3 text-xs text-white placeholder-neutral-500 outline-none focus:border-neutral-600"
            />
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="submit"
            disabled={savingPassword}
            className="inline-flex items-center gap-2 rounded-full border border-neutral-700 bg-neutral-900 px-5 py-2.5 text-xs font-semibold text-white hover:bg-neutral-800 transition-colors cursor-pointer disabled:opacity-50"
          >
            <span>
              {savingPassword ? "Updating Password..." : "Update Password"}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
};

export default SettingsPage;
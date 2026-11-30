import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  User,
  Mail,
  Shield,
  LogOut,
  Lock,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  Pencil,
  Check,
  X,
  Ticket,
  Compass,
  ChevronRight,
  KeyRound,
} from "lucide-react";
import { useAuth } from "../../../context/AuthContext";
import { useNavigate } from "react-router-dom";
import { apiClient } from "../../../lib/api-client";

export const YourProfilePage: React.FC = () => {
  const { user, logout, refreshUser } = useAuth() as any;
  const navigate = useNavigate();

  // Display Name / Username state
  const initialName =
    user?.fullName ||
    user?.username ||
    user?.name ||
    user?.email?.split("@")[0] ||
    "Attendee";

  const [displayName, setDisplayName] = useState<string>(initialName);
  const [draftName, setDraftName] = useState<string>(initialName);
  const [isEditingName, setIsEditingName] = useState<boolean>(false);
  const [isSavingName, setIsSavingName] = useState<boolean>(false);

  // Password Change state
  const [currentPassword, setCurrentPassword] = useState<string>("");
  const [newPassword, setNewPassword] = useState<string>("");
  const [confirmPassword, setConfirmPassword] = useState<string>("");
  const [showCurrentPw, setShowCurrentPw] = useState<boolean>(false);
  const [showNewPw, setShowNewPw] = useState<boolean>(false);
  const [isUpdatingPw, setIsUpdatingPw] = useState<boolean>(false);

  // Feedback banner state
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  // Logout confirmation modal state
  const [showLogoutModal, setShowLogoutModal] = useState<boolean>(false);
  const [isLoggingOut, setIsLoggingOut] = useState<boolean>(false);

  useEffect(() => {
    const updated =
      user?.fullName ||
      user?.username ||
      user?.name ||
      user?.email?.split("@")[0] ||
      "Attendee";
    setDisplayName(updated);
    if (!isEditingName) {
      setDraftName(updated);
    }
  }, [user, isEditingName]);

  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(null), 5000);
    return () => clearTimeout(timer);
  }, [feedback]);

  const handleSaveUsername = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draftName.trim();

    if (!trimmed) {
      setFeedback({ type: "error", message: "Username cannot be empty." });
      return;
    }

    if (trimmed === displayName) {
      setIsEditingName(false);
      return;
    }

    try {
      setIsSavingName(true);
      setFeedback(null);

      try {
        await apiClient.patch("/auth/profile", {
          fullName: trimmed,
          username: trimmed,
          name: trimmed,
        });
      } catch (primaryErr: any) {
        if (primaryErr?.response?.status === 404) {
          await apiClient.patch("/users/me", {
            fullName: trimmed,
            username: trimmed,
            name: trimmed,
          });
        } else {
          throw primaryErr;
        }
      }

      setDisplayName(trimmed);
      setIsEditingName(false);
      if (typeof refreshUser === "function") {
        await refreshUser();
      }
      setFeedback({
        type: "success",
        message: "Profile username updated successfully.",
      });
    } catch (err: any) {
      console.error("Failed to update username:", err?.response?.data || err);
      setFeedback({
        type: "error",
        message:
          err?.response?.data?.message ||
          "Could not update username. Please try again.",
      });
    } finally {
      setIsSavingName(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!currentPassword || !newPassword || !confirmPassword) {
      setFeedback({
        type: "error",
        message: "Please fill in all password fields.",
      });
      return;
    }

    if (newPassword.length < 8) {
      setFeedback({
        type: "error",
        message: "New password must be at least 8 characters long.",
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      setFeedback({
        type: "error",
        message: "New password and confirmation do not match.",
      });
      return;
    }

    if (currentPassword === newPassword) {
      setFeedback({
        type: "error",
        message: "New password must be different from your current password.",
      });
      return;
    }

    try {
      setIsUpdatingPw(true);

      try {
        await apiClient.post("/auth/change-password", {
          currentPassword,
          newPassword,
        });
      } catch (primaryErr: any) {
        if (primaryErr?.response?.status === 404) {
          await apiClient.patch("/auth/password", {
            currentPassword,
            newPassword,
          });
        } else {
          throw primaryErr;
        }
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setFeedback({
        type: "success",
        message: "Password updated successfully.",
      });
    } catch (err: any) {
      console.error("Password update failed:", err?.response?.data || err);
      setFeedback({
        type: "error",
        message:
          err?.response?.data?.message ||
          "Could not update password. Verify your current password and try again.",
      });
    } finally {
      setIsUpdatingPw(false);
    }
  };

  const handleConfirmLogout = async () => {
    try {
      setIsLoggingOut(true);
      await logout();
      setShowLogoutModal(false);
      navigate("/login");
    } finally {
      setIsLoggingOut(false);
    }
  };

  const avatarInitial =
    displayName?.[0]?.toUpperCase() || user?.email?.[0]?.toUpperCase() || "U";

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="max-w-2xl mx-auto px-4 py-6 pb-32 space-y-6 text-neutral-200"
    >
      {/* Header */}
      <div className="space-y-1">
        <h1 className="font-serif text-2xl sm:text-3xl font-normal leading-[1.15] tracking-tight text-white">
          Attendee Profile
        </h1>
        <p className="text-xs sm:text-sm font-normal tracking-wide text-neutral-400">
          Manage your identity, credentials, and account security.
        </p>
      </div>

      {/* Inline Status Feedback Banner */}
      <AnimatePresence>
        {feedback && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs ${
              feedback.type === "success"
                ? "border-emerald-500/30 bg-emerald-950/40 text-emerald-300"
                : "border-rose-500/30 bg-rose-950/40 text-rose-300"
            }`}
          >
            <div className="flex items-center gap-2.5">
              {feedback.type === "success" ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
              )}
              <span>{feedback.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-neutral-400 hover:text-white transition-colors cursor-pointer"
              aria-label="Dismiss message"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* User Identity Card */}
      <div className="rounded-3xl border border-neutral-800/80 bg-neutral-900/40 p-6 backdrop-blur-md space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="h-16 w-16 shrink-0 rounded-2xl bg-gradient-to-tr from-rose-600 to-amber-500 flex items-center justify-center font-serif text-xl font-medium text-white shadow-xl shadow-rose-500/10">
              {avatarInitial}
            </div>
            <div className="min-w-0">
              <h3 className="font-serif text-lg sm:text-xl font-normal tracking-tight text-white truncate">
                {displayName}
              </h3>
              <p className="text-xs text-neutral-400 truncate">
                {user?.email || "Attendee Account"}
              </p>
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/10 border border-rose-500/20 px-2.5 py-0.5 text-[10px] font-semibold text-rose-400 mt-1.5">
                <Shield className="h-3 w-3" /> Verified Attendee
              </span>
            </div>
          </div>
        </div>

        {/* Editable Account Fields */}
        <div className="divide-y divide-neutral-800/60 text-xs">
          {/* Username Row */}
          <div className="py-3.5">
            {isEditingName ? (
              <form
                onSubmit={handleSaveUsername}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <span className="text-neutral-400 flex items-center gap-2 shrink-0">
                  <User className="h-4 w-4 text-neutral-500" /> Username
                </span>
                <div className="flex items-center gap-2 flex-1 sm:justify-end">
                  <input
                    type="text"
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    placeholder="Enter username"
                    autoFocus
                    maxLength={40}
                    className="w-full sm:max-w-[210px] rounded-xl border border-neutral-700 bg-neutral-950 px-3 py-1.5 text-xs text-white outline-none focus:border-rose-500/60"
                  />
                  <button
                    type="submit"
                    disabled={isSavingName}
                    className="inline-flex items-center gap-1 rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-black hover:bg-neutral-200 transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>{isSavingName ? "Saving" : "Save"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDraftName(displayName);
                      setIsEditingName(false);
                    }}
                    className="rounded-xl border border-neutral-800 bg-neutral-900 p-1.5 text-neutral-400 hover:text-white transition-colors cursor-pointer"
                    aria-label="Cancel editing username"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </form>
            ) : (
              <div className="flex items-center justify-between gap-3">
                <span className="text-neutral-400 flex items-center gap-2">
                  <User className="h-4 w-4 text-neutral-500" /> Username
                </span>
                <div className="flex items-center gap-2.5">
                  <span className="font-sans font-medium text-white">
                    {displayName}
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsEditingName(true)}
                    className="inline-flex items-center gap-1 rounded-lg border border-neutral-800 bg-neutral-900/80 px-2 py-1 text-[11px] font-medium text-neutral-300 hover:border-neutral-700 hover:text-white transition-colors cursor-pointer"
                  >
                    <Pencil className="h-3 w-3" /> Edit
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Email Row */}
          <div className="py-3.5 flex items-center justify-between">
            <span className="text-neutral-400 flex items-center gap-2">
              <Mail className="h-4 w-4 text-neutral-500" /> Email Address
            </span>
            <span className="font-sans text-white">{user?.email}</span>
          </div>

          {/* Role Row */}
          <div className="py-3.5 flex items-center justify-between">
            <span className="text-neutral-400 flex items-center gap-2">
              <Shield className="h-4 w-4 text-neutral-500" /> Account Role
            </span>
            <span className="font-sans font-semibold text-amber-400 uppercase tracking-wider">
              {user?.role || "Attendee / User"}
            </span>
          </div>
        </div>
      </div>

      {/* Quick Navigation Shortcuts */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => navigate("/tickets")}
          className="flex items-center justify-between rounded-2xl border border-neutral-800/80 bg-neutral-900/40 px-4 py-3.5 text-left hover:border-neutral-700 hover:bg-neutral-900/70 transition-all cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-neutral-800 bg-neutral-950 text-rose-400">
              <Ticket className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-white">My Passes</p>
              <p className="text-[11px] text-neutral-400">
                View QR codes & entry details
              </p>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-neutral-500" />
        </button>

        <button
          type="button"
          onClick={() => navigate("/events")}
          className="flex items-center justify-between rounded-2xl border border-neutral-800/80 bg-neutral-900/40 px-4 py-3.5 text-left hover:border-neutral-700 hover:bg-neutral-900/70 transition-all cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-neutral-800 bg-neutral-950 text-amber-400">
              <Compass className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-white">Explore Feed</p>
              <p className="text-[11px] text-neutral-400">
                Discover upcoming experiences
              </p>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-neutral-500" />
        </button>
      </div>

      {/* Security & Password Update Card */}
      <div className="rounded-3xl border border-neutral-800/80 bg-neutral-900/40 p-6 backdrop-blur-md space-y-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-neutral-800 bg-neutral-950 text-neutral-300">
            <KeyRound className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-serif text-base sm:text-lg font-normal tracking-tight text-white">
              Security & Password
            </h2>
            <p className="text-[11px] text-neutral-400">
              Use a strong password of at least 8 characters.
            </p>
          </div>
        </div>

        <form onSubmit={handleUpdatePassword} className="space-y-3.5 text-xs">
          {/* Current Password */}
          <div className="space-y-1.5">
            <label className="block text-neutral-400 font-medium">
              Current Password
            </label>
            <div className="relative">
              <input
                type={showCurrentPw ? "text" : "password"}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter your current password"
                className="w-full rounded-2xl border border-neutral-800 bg-neutral-950/90 px-4 py-3 pr-10 text-xs text-white placeholder:text-neutral-600 outline-none focus:border-neutral-600 transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowCurrentPw((prev) => !prev)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-300 cursor-pointer"
                aria-label="Toggle current password visibility"
              >
                {showCurrentPw ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {/* New + Confirm Password */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-neutral-400 font-medium">
                New Password
              </label>
              <div className="relative">
                <input
                  type={showNewPw ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min. 8 characters"
                  className="w-full rounded-2xl border border-neutral-800 bg-neutral-950/90 px-4 py-3 pr-10 text-xs text-white placeholder:text-neutral-600 outline-none focus:border-neutral-600 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPw((prev) => !prev)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-300 cursor-pointer"
                  aria-label="Toggle new password visibility"
                >
                  {showNewPw ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-neutral-400 font-medium">
                Confirm New Password
              </label>
              <input
                type={showNewPw ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="w-full rounded-2xl border border-neutral-800 bg-neutral-950/90 px-4 py-3 text-xs text-white placeholder:text-neutral-600 outline-none focus:border-neutral-600 transition-colors"
              />
            </div>
          </div>

          <div className="pt-1">
            <button
              type="submit"
              disabled={isUpdatingPw}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-white px-5 py-3 text-xs font-semibold text-black hover:bg-neutral-200 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>
                {isUpdatingPw ? "Updating Password..." : "Update Password"}
              </span>
            </button>
          </div>
        </form>
      </div>

      {/* Sign Out Trigger */}
      <div className="pt-1">
        <button
          type="button"
          onClick={() => setShowLogoutModal(true)}
          className="w-full flex items-center justify-center gap-2 rounded-2xl border border-rose-500/30 bg-rose-950/20 py-3.5 text-xs font-semibold text-rose-400 hover:bg-rose-950/40 transition-colors shadow-lg cursor-pointer"
        >
          <LogOut className="h-4 w-4" /> Sign Out of Randevu
        </button>
      </div>

      {/* Sign Out Confirmation Modal */}
      <AnimatePresence>
        {showLogoutModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !isLoggingOut && setShowLogoutModal(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4 backdrop-blur-md"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 8 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 8 }}
              transition={{ duration: 0.18 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-3xl border border-neutral-800 bg-neutral-950 p-6 space-y-5 shadow-2xl"
            >
              <div className="flex items-start gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-rose-500/25 bg-rose-950/40 text-rose-400">
                  <LogOut className="h-4 w-4" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-serif text-lg font-normal text-white">
                    Sign out of Randevu?
                  </h3>
                  <p className="text-xs leading-relaxed text-neutral-400">
                    Are you sure you want to end your current session? You will
                    need to sign back in to access your passes and reservations.
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={isLoggingOut}
                  onClick={() => setShowLogoutModal(false)}
                  className="rounded-2xl border border-neutral-800 bg-neutral-900 px-4 py-2.5 text-xs font-semibold text-neutral-300 hover:bg-neutral-800 hover:text-white transition-colors disabled:opacity-50 cursor-pointer"
                >
                  Stay Signed In
                </button>
                <button
                  type="button"
                  disabled={isLoggingOut}
                  onClick={handleConfirmLogout}
                  className="inline-flex items-center gap-1.5 rounded-2xl bg-rose-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-rose-500 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>{isLoggingOut ? "Signing Out..." : "Yes, Sign Out"}</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

export default YourProfilePage;
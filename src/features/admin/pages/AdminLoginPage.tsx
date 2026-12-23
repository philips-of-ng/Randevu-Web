import React, { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { Shield, AlertCircle } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { getErrorMessage } from "../api/adminApi";
import { ADMIN_LOGIN_PATH, adminPath, isAdminRole } from "../routes/adminPaths";
import Logo from "@/components/ui/Logo";

export const AdminLoginPage: React.FC = () => {
  const { login, logout, user, token, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname;

  if (!loading && token && user && isAdminRole(user.role)) {
    return <Navigate to={from || adminPath("overview")} replace />;
  }

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const u = await login({ email: email.trim(), password });
      if (!isAdminRole(u.role)) {
        setError("This account is authenticated but does not have ADMIN access. Sign out and use an admin account.");
        return;
      }
      navigate(from || adminPath("overview"), { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, "Admin sign-in failed."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-black px-4 py-10 text-neutral-100">
      <div className="mx-auto flex min-h-[80vh] max-w-md items-center">
        <div className="w-full rounded-3xl border border-neutral-800/90 bg-neutral-950/90 p-7 shadow-2xl">
          <Logo className="mb-8 block" />
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-rose-500/30 bg-rose-500/10 text-rose-400">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-neutral-500">Randevu Operations</p>
              <h1 className="font-serif text-2xl font-normal tracking-tight text-white">Restricted Access</h1>
            </div>
          </div>

          <p className="mb-6 text-xs leading-relaxed text-neutral-400">
            Authorized administrators only. Activity may be logged. Do not use a public/customer account here.
          </p>

          {error && (
            <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-rose-500/30 bg-rose-950/40 px-4 py-3 text-xs text-rose-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="space-y-2">
                <p>{error}</p>
                {token && user && !isAdminRole(user.role) && (
                  <button type="button" onClick={logout} className="rounded-full border border-rose-500/30 px-3 py-1 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/10 cursor-pointer">
                    Sign out / return to site
                  </button>
                )}
              </div>
            </div>
          )}

          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-neutral-300">Admin email</label>
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-2xl border border-neutral-800 bg-neutral-900/90 px-4 py-3 text-xs text-white placeholder-neutral-500 outline-none focus:border-neutral-600" placeholder="admin@randevu.com" />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-neutral-300">Password</label>
              <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-2xl border border-neutral-800 bg-neutral-900/90 px-4 py-3 text-xs text-white placeholder-neutral-500 outline-none focus:border-neutral-600" placeholder="********" />
            </div>
            <button type="submit" disabled={busy}
              className="w-full rounded-full bg-[#E8202A] px-5 py-3 text-xs font-semibold text-white hover:bg-[#d01b24] disabled:opacity-50 cursor-pointer">
              {busy ? "Verifying access..." : "Access Admin Console"}
            </button>
          </form>

          <p className="mt-5 text-[10px] text-neutral-600">Route: {ADMIN_LOGIN_PATH}</p>
        </div>
      </div>
    </div>
  );
};
export default AdminLoginPage;

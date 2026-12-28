import React, { useState } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { AtSign, Lock, Eye, EyeOff, ArrowRight } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import images from "@/assets/images";
import { getPostLoginRoute } from "@/lib/auth-routing";
import Logo from "@/components/ui/Logo";

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  // Email address or username.
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = identifier.trim();
    const trimmedPassword = password.trim();

    if (!id) {
      setError("Enter your email address or username");
      return;
    }
    if (!trimmedPassword) {
      setError("Please enter your password");
      return;
    }

    setError(null);
    setLoading(true);

    try {
      const isEmail = id.includes("@");
      const username = id.replace(/^@/, "");
      const loggedInUser = await login(
        isEmail ? { email: id, identifier: id, password } : { identifier: username, username, password },
      );
      navigate(getPostLoginRoute(loggedInUser, location.state), { replace: true });
    } catch (err: any) {
      // The API explains wrong details ("Incorrect email/username or password") and lockouts.
      setError(err?.message || "Sign-in failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const isComplete = identifier.trim().length > 0 && password.trim().length > 0;

  return (
    <div className="flex min-h-[100dvh] w-full bg-black text-white antialiased">
      <aside className="relative hidden w-1/2 overflow-hidden border-r border-neutral-900 lg:block lg:min-h-[100dvh]">
        <img
          src={images.peoplePartying}
          alt="People partying at Randevu event"
          className="h-full w-full object-cover object-center brightness-[0.7]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/30 to-black/50" />
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-transparent to-black" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(232,32,42,0.18),transparent_35%)]" />
        <div className="absolute bottom-12 left-12 right-12 z-10 flex flex-col gap-2">
          <span className="text-xs font-semibold uppercase tracking-widest text-amber-400">Randevu Experiences</span>
          <h2 className="font-serif text-2xl font-normal leading-[1.15] tracking-tight text-white xl:text-3xl">
            Welcome back. Jump right back into the vibe.
          </h2>
        </div>
      </aside>

      <main className="relative flex min-h-[100dvh] flex-1 flex-col justify-between overflow-hidden px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))] sm:px-12 lg:justify-center lg:py-12 lg:px-16 xl:px-24">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(232,32,42,0.12),transparent_30%)]" />
        <div className="relative mx-auto flex w-full max-w-md flex-1 flex-col justify-between lg:flex-initial lg:gap-10">
          <header className="flex w-full items-center justify-between py-4">
            <button
              type="button"
              onClick={() => navigate("/")}
              className="rounded-full border border-neutral-800 bg-neutral-900/60 px-4 py-1.5 text-xs font-medium text-neutral-300 transition-colors hover:border-red-500/40 hover:text-white active:scale-95"
            >
              Back to Home
            </button>
            <Logo to="/" />
          </header>

          {/* Form Content */}
          <div className="flex flex-1 flex-col justify-center lg:flex-initial lg:gap-8">
            <section className="flex flex-col pt-6 lg:pt-0">
              <motion.h1
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: 0.05 }}
                className="font-serif text-3xl font-normal leading-[1.15] tracking-tight text-white sm:text-4xl"
              >
                Log in to your account
              </motion.h1>
              <motion.p
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: 0.1 }}
                className="mt-3 text-sm text-neutral-400"
              >
                Enter your credentials to access your events and tickets.
              </motion.p>

              <form id="login-form" onSubmit={handleLogin} noValidate className="mt-8 space-y-4">
                {/* Email Input */}
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, delay: 0.15 }}
                  className="relative flex items-center"
                >
                  <span className="pointer-events-none absolute left-4 text-neutral-400">
                    <AtSign className="h-5 w-5" />
                  </span>
                  <label htmlFor="identifier" className="sr-only">
                    Email or username
                  </label>
                  <input
                    id="identifier"
                    type="text"
                    inputMode="email"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    value={identifier}
                    onChange={(e) => {
                      setIdentifier(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="Email or username"
                    autoComplete="username"
                    className="w-full rounded-full border border-neutral-800 bg-neutral-900/60 py-3.5 pl-12 pr-5 text-sm font-medium text-white placeholder-neutral-500 outline-none transition-all focus:border-red-500/50 focus:ring-1 focus:ring-red-500/30"
                  />
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, delay: 0.2 }}
                  className="relative flex items-center"
                >
                  <span className="pointer-events-none absolute left-4 text-neutral-400">
                    <Lock className="h-5 w-5" />
                  </span>
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="Password"
                    autoComplete="current-password"
                    className="w-full rounded-full border border-neutral-800 bg-neutral-900/60 py-3.5 pl-12 pr-12 text-sm font-medium text-white placeholder-neutral-500 outline-none transition-all focus:border-red-500/50 focus:ring-1 focus:ring-red-500/30"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-4 text-neutral-400 hover:text-white transition-colors"
                  >
                    {showPassword ? (
                      <EyeOff className="h-5 w-5" />
                    ) : (
                      <Eye className="h-5 w-5" />
                    )}
                  </button>
                </motion.div>

                <AnimatePresence>
                  {error && (
                    <motion.p
                      initial={{ opacity: 0, y: -6, height: 0 }}
                      animate={{ opacity: 1, y: 0, height: "auto" }}
                      exit={{ opacity: 0, y: -6, height: 0 }}
                      transition={{ duration: 0.2 }}
                      className="px-4 text-xs font-medium text-rose-500"
                    >
                      {error}
                    </motion.p>
                  )}
                </AnimatePresence>
              </form>
            </section>

            {/* Create Account Link & Submit Action */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.25 }}
              className="pt-6 space-y-4"
            >
              <button
                type="submit"
                form="login-form"
                disabled={!isComplete || loading}
                className="group flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#E8202A] via-[#f04a2a] to-[#f59a3a] px-6 py-4 text-base font-semibold text-white shadow-[0_12px_30px_rgba(232,32,42,0.25)] transition-all hover:brightness-110 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span>{loading ? "Logging in..." : "Log In"}</span>
                {!loading && <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />}
              </button>

              <div className="text-center pt-2">
                <p className="text-xs text-neutral-400">
                  New here?{" "}
                  <Link
                    to="/onboarding"
                    className="font-semibold text-white underline underline-offset-4 hover:text-amber-400 transition-colors"
                  >
                    Create an account
                  </Link>
                </p>
                <p className="mt-3 text-xs text-neutral-500">
                  Bought tickets without an account?{" "}
                  <Link to="/tickets/find" className="font-semibold text-neutral-300 underline underline-offset-4 hover:text-white">
                    Find your tickets
                  </Link>
                </p>
              </div>
            </motion.div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default LoginPage;

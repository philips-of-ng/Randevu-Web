import React, { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { QrCode, KeyRound, ArrowRight } from "lucide-react";
import { apiClient } from "@/lib/api-client";
import { useAuth, User } from "@/context/AuthContext";
import { setGateEventId } from "@/lib/gate-session";
import Logo from "@/components/ui/Logo";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Accepts a bare event ID or a pasted gate link (…/gate?event=<id>). */
const extractEventId = (value: string): string => {
  const trimmed = value.trim();
  const match = trimmed.match(/[?&]event=([^&#\s]+)/);
  return match ? decodeURIComponent(match[1]) : trimmed;
};

/**
 * Door staff sign-in: event + 6-digit access PIN set by the organizer.
 * Organizers share /gate?event=<id>, so staff usually only type the PIN.
 */
export const GateLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, setAuthSession } = useAuth();

  const linkedEventId = searchParams.get("event") || "";
  const [eventInput, setEventInput] = useState(linkedEventId);
  const [pin, setPin] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const eventId = extractEventId(eventInput);
  const isComplete = UUID_REGEX.test(eventId) && /^\d{6}$/.test(pin);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!UUID_REGEX.test(eventId)) {
      setError("That event ID doesn't look right. Ask the organizer for the gate link.");
      return;
    }
    if (!/^\d{6}$/.test(pin)) {
      setError("Enter the 6-digit access PIN.");
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const res = await apiClient.post("/tickets/scanner/login", {
        eventId,
        accessPin: pin,
      });
      const raw = res.data;
      const token: string = raw?.token || raw?.data?.token;
      const signedInUser: User = raw?.user || raw?.data?.user;
      const gateEventId: string = raw?.data?.eventId || eventId;
      if (!token || !signedInUser) {
        throw new Error("Sign-in succeeded but no session was returned. Please try again.");
      }

      setGateEventId(gateEventId);
      setAuthSession(token, signedInUser);
      navigate("/gate/scan", { replace: true });
    } catch (err: any) {
      // 401 wrong PIN, 429 locked out after repeated attempts (message from API)
      setError(err?.message || "Could not sign in. Check the PIN and try again.");
      setPin("");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-[100dvh] w-full items-center justify-center bg-black px-5 text-white antialiased">
      <div className="w-full max-w-sm space-y-8">
        <div className="space-y-3 text-center">
          <div className="mb-8">
            <Logo />
          </div>
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-neutral-800 bg-neutral-900">
            <QrCode className="h-6 w-6 text-amber-400" />
          </div>
          <h1 className="font-serif text-3xl font-normal tracking-tight">
            Door staff sign-in
          </h1>
          <p className="text-sm text-neutral-400">
            Enter the access PIN the organizer gave you to start checking
            guests in.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {!linkedEventId && (
            <div className="space-y-1.5">
              <label htmlFor="gate-event" className="px-2 text-xs font-semibold text-neutral-300">
                Event ID or gate link
              </label>
              <input
                id="gate-event"
                type="text"
                value={eventInput}
                onChange={(e) => {
                  setEventInput(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Paste the link from the organizer"
                autoComplete="off"
                spellCheck={false}
                className="w-full rounded-full border border-neutral-800 bg-neutral-900/60 px-5 py-3.5 text-sm font-medium text-white placeholder-neutral-500 outline-none transition-all focus:border-neutral-500 focus:ring-1 focus:ring-neutral-500"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="gate-pin" className="px-2 text-xs font-semibold text-neutral-300">
              Access PIN
            </label>
            <div className="relative flex items-center">
              <KeyRound className="pointer-events-none absolute left-4 h-4 w-4 text-neutral-500" />
              <input
                id="gate-pin"
                type="password"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={pin}
                autoFocus={Boolean(linkedEventId)}
                onChange={(e) => {
                  setPin(e.target.value.replace(/\D/g, "").slice(0, 6));
                  if (error) setError(null);
                }}
                placeholder="6 digits"
                className="w-full rounded-full border border-neutral-800 bg-neutral-900/60 py-3.5 pl-11 pr-5 text-sm font-semibold tracking-[0.3em] text-white placeholder:tracking-normal placeholder-neutral-500 outline-none transition-all focus:border-neutral-500 focus:ring-1 focus:ring-neutral-500"
              />
            </div>
          </div>

          {error && (
            <p role="alert" className="px-2 text-xs font-medium text-rose-500">
              {error}
            </p>
          )}

          {user && (
            <p className="px-2 text-[11px] text-neutral-500">
              Signing in here replaces the current session for {user.email}.
            </p>
          )}

          <button
            type="submit"
            disabled={!isComplete || loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-red-600 via-rose-500 to-amber-500 px-5 py-3.5 text-sm font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-50 cursor-pointer"
          >
            <span>{loading ? "Signing in..." : "Start scanning"}</span>
            {!loading && <ArrowRight className="h-4 w-4" />}
          </button>
        </form>
      </div>
    </div>
  );
};

export default GateLoginPage;

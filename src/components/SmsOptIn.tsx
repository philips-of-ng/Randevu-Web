import React, { useState } from "react";
import { Link } from "react-router-dom";
import { MessageSquareText } from "lucide-react";
import { apiClient, ApiError } from "@/lib/api-client";
import { useAuth } from "@/context/AuthContext";

/** The consent wording carriers and Twilio check for. Keep it in step with the SMS section of /terms. */
export const SmsConsentText: React.FC<{ className?: string }> = ({ className = "" }) => (
  <span className={className}>
    I agree to receive text messages from Randévu about my tickets and events: order confirmations, ticket links, event reminders, and changes or
    cancellations to events I have tickets for. Message frequency varies. Message and data rates may apply. Reply STOP to unsubscribe or HELP for help at
    any time. Consent is not a condition of purchase. See our{" "}
    <Link to="/terms#sms" target="_blank" className="underline underline-offset-2 hover:text-white">
      Terms
    </Link>{" "}
    and{" "}
    <Link to="/privacy" target="_blank" className="underline underline-offset-2 hover:text-white">
      Privacy Policy
    </Link>
    .
  </span>
);

/** The opt-in box itself, without saving. Used by the account setting and the public /sms-opt-in page. */
export const SmsOptInCard: React.FC<{
  phone: string;
  optedIn: boolean;
  since?: Date | null;
  saving?: boolean;
  error?: string | null;
  onToggle: (next: boolean) => void;
  className?: string;
}> = ({ phone, optedIn, since = null, saving = false, error = null, onToggle, className = "" }) => (
  <div className={`border border-white/10 bg-white/[0.02] p-5 ${className}`}>
    <div className="flex items-start gap-3">
      <MessageSquareText className="mt-0.5 h-5 w-5 shrink-0 text-[#ff4d55]" />
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-semibold text-white">Text message alerts</p>
        <p className="mt-1 text-[13px] text-neutral-400">
          {phone ? (
            <>
              We'll text <span className="font-semibold text-white">{phone}</span>.
            </>
          ) : (
            "Add a phone number to your account to turn these on."
          )}
        </p>

        <label className={`mt-4 flex items-start gap-3 text-[13px] leading-relaxed text-neutral-300 ${phone ? "cursor-pointer" : "opacity-60"}`}>
          <input
            type="checkbox"
            checked={optedIn}
            disabled={saving || (!phone && !optedIn)}
            onChange={(e) => onToggle(e.target.checked)}
            className="mt-1 h-4 w-4 shrink-0 accent-[#E8202A]"
            aria-describedby="sms-status"
          />
          <SmsConsentText />
        </label>

        <p id="sms-status" className="mt-3 text-[12px] text-neutral-500" aria-live="polite">
          {saving
            ? "Saving…"
            : optedIn
              ? `You're opted in${since && !Number.isNaN(since.getTime()) ? ` since ${since.toLocaleDateString()}` : ""}. Untick the box or reply STOP to any message to opt out.`
              : "You're not receiving text messages."}
        </p>
        {error && (
          <p role="alert" className="mt-2 text-[12px] text-[#ff4d55]">
            {error}
          </p>
        )}
      </div>
    </div>
  </div>
);

/** Account setting: opt in or out of SMS notifications. Saved with PATCH /auth/me { smsOptIn }. */
const SmsOptIn: React.FC<{ className?: string }> = ({ className = "" }) => {
  const { user, refetchUser } = useAuth();
  const phone = user?.phoneNumber || user?.phone || "";
  const optedIn = user?.smsOptIn === true;
  const since = user?.smsOptInAt ? new Date(user.smsOptInAt) : null;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggle = async (next: boolean) => {
    if (next && !phone) {
      setError("Add a phone number to your account first.");
      return;
    }
    try {
      setSaving(true);
      setError(null);
      const res = await apiClient.patch("/auth/me", { smsOptIn: next });
      const saved = (res.data?.data?.user ?? res.data?.data ?? res.data?.user)?.smsOptIn;
      await refetchUser();
      if (typeof saved === "boolean" && saved !== next) setError("Text alerts aren't available yet. Try again later.");
    } catch (e) {
      setError(e instanceof ApiError && e.message ? e.message : "Couldn't save your text message setting. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return <SmsOptInCard phone={phone} optedIn={optedIn} since={since} saving={saving} error={error} onToggle={toggle} className={className} />;
};

export default SmsOptIn;

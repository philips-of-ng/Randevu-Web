import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { SmsConsentText, SmsOptInCard } from "@/components/SmsOptIn";

/** A clearly fictional number (555-01xx is reserved for examples). */
const EXAMPLE_PHONE = "+1 555 010 0123";

/**
 * Public page showing how people opt in to text messages, for carrier and Twilio
 * reviewers. It renders the same opt-in box account holders see, but nothing on
 * this page is saved.
 */
export const SmsOptInPage: React.FC = () => {
  const [optedIn, setOptedIn] = useState(false);
  const [checkoutBox, setCheckoutBox] = useState(false);

  useEffect(() => {
    document.title = "Text message opt-in · Randévu";
    window.scrollTo(0, 0);
  }, []);

  return (
    <article className="mx-auto max-w-3xl px-5 pb-24 pt-10 sm:px-8 sm:pt-16">
      <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500">Randévu Ticket Alerts</p>
      <h1 className="mt-3 font-serif text-4xl leading-none text-white sm:text-6xl">How you opt in to texts</h1>
      <p className="mt-5 text-[15px] leading-relaxed text-neutral-300">
        Randévu only sends text messages to people who choose to receive them. The box is never ticked for you, and you don't have to agree to buy a
        ticket. You can opt in in two places.
      </p>

      <h2 className="mt-12 font-serif text-2xl text-white sm:text-3xl">1. In your account settings</h2>
      <p className="mt-3 text-[14px] leading-relaxed text-neutral-400">Profile → Notifications → Text message alerts. This is the setting as it appears there:</p>
      <SmsOptInCard className="mt-5" phone={EXAMPLE_PHONE} optedIn={optedIn} onToggle={setOptedIn} />

      <h2 className="mt-12 font-serif text-2xl text-white sm:text-3xl">2. At checkout</h2>
      <p className="mt-3 text-[14px] leading-relaxed text-neutral-400">After entering a mobile number when buying tickets:</p>
      <div className="mt-5 border border-white/10 bg-white/[0.02] p-5">
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500">Mobile (optional)</p>
        <div className="mt-2 border border-white/10 bg-white/[0.03] px-3.5 py-3 text-[14px] text-white">{EXAMPLE_PHONE}</div>
        <label className="mt-3 flex cursor-pointer items-start gap-2.5 text-[12px] leading-relaxed text-neutral-400">
          <input type="checkbox" checked={checkoutBox} onChange={(e) => setCheckoutBox(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-[#E8202A]" />
          <SmsConsentText />
        </label>
      </div>

      <h2 className="mt-12 font-serif text-2xl text-white sm:text-3xl">Opting out</h2>
      <p className="mt-3 text-[14px] leading-relaxed text-neutral-400">
        Reply STOP to any message, or untick the box in your settings. Reply HELP for help. Full details are in our{" "}
        <Link to="/terms#sms" className="text-white underline underline-offset-2">
          SMS terms
        </Link>{" "}
        and{" "}
        <Link to="/privacy" className="text-white underline underline-offset-2">
          Privacy Policy
        </Link>
        .
      </p>

      <p className="mt-12 text-[12px] text-neutral-600">This page shows the opt-in screens for reference. Ticking the boxes here doesn't sign you up.</p>
    </article>
  );
};

export default SmsOptInPage;

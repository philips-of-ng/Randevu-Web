import React, { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { usePublicConfig } from "@/lib/publicConfig";

const UPDATED = "December 28, 2026";
const COMPANY = "Randevu Technologies Inc.";

const H2: React.FC<{ id?: string; children: React.ReactNode }> = ({ id, children }) => (
  <h2 id={id} className="mt-12 scroll-mt-24 font-serif text-2xl text-white sm:text-3xl">
    {children}
  </h2>
);
const P: React.FC<{ children: React.ReactNode }> = ({ children }) => <p className="mt-4 text-[15px] leading-relaxed text-neutral-300">{children}</p>;
const UL: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <ul className="mt-4 list-disc space-y-2 pl-5 text-[15px] leading-relaxed text-neutral-300 marker:text-neutral-600">{children}</ul>
);

const Contact: React.FC = () => {
  const { supportEmail } = usePublicConfig();
  return supportEmail ? (
    <a href={`mailto:${supportEmail}`} className="text-white underline underline-offset-2">
      {supportEmail}
    </a>
  ) : (
    <Link to="/help/contact" className="text-white underline underline-offset-2">
      our contact form
    </Link>
  );
};

const Shell: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => {
  const { hash } = useLocation();
  useEffect(() => {
    document.title = `${title} · Randévu`;
    if (!hash) {
      window.scrollTo(0, 0);
      return;
    }
    // Wait for the layout to finish its own scroll handling, then jump to the section.
    const timers = [80, 400].map((ms) => window.setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView(), ms));
    return () => timers.forEach(clearTimeout);
  }, [title, hash]);
  return (
    <article className="mx-auto max-w-3xl px-5 pb-24 pt-10 sm:px-8 sm:pt-16">
      <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500">Legal</p>
      <h1 className="mt-3 font-serif text-4xl leading-none text-white sm:text-6xl">{title}</h1>
      <p className="mt-4 text-[13px] text-neutral-500">Last updated {UPDATED}</p>
      <nav className="mt-6 flex gap-5 text-[13px] font-semibold">
        <Link to="/terms" className="text-neutral-400 hover:text-white">
          Terms of Service
        </Link>
        <Link to="/privacy" className="text-neutral-400 hover:text-white">
          Privacy Policy
        </Link>
        <Link to="/terms#sms" className="text-neutral-400 hover:text-white">
          SMS Terms
        </Link>
        <Link to="/sms-opt-in" className="text-neutral-400 hover:text-white">
          SMS opt-in
        </Link>
      </nav>
      {children}
    </article>
  );
};

export const SmsTermsSection: React.FC = () => (
  <>
    <H2 id="sms">Text messaging (SMS) terms</H2>
    <P>
      <strong className="text-white">Program name:</strong> Randévu Ticket Alerts. {COMPANY} ("Randévu") sends text messages about your tickets and events
      only to people who have agreed to receive them.
    </P>
    <P>
      <strong className="text-white">How you opt in:</strong> by ticking the text message box at checkout, or by turning on "Text message alerts" in your
      account settings, after entering your mobile number. We never tick that box for you, and you don't have to agree in order to buy a ticket or use
      Randévu.
    </P>
    <P>
      <strong className="text-white">What we send:</strong> order confirmations, links to your tickets, reminders before events you have tickets for, and
      notices when one of those events changes or is cancelled. We do not send marketing or promotional messages through this program.
    </P>
    <UL>
      <li>
        <strong className="text-white">Message frequency varies</strong> with how many orders you place and events you attend, usually 1 to 5 messages per
        order.
      </li>
      <li>
        <strong className="text-white">Message and data rates may apply</strong>, according to your mobile plan.
      </li>
      <li>
        <strong className="text-white">To stop</strong>, reply <strong className="text-white">STOP</strong> to any message. You'll get one message confirming
        you've been unsubscribed and no more after that. You can also untick "Text message alerts" in your account settings.
      </li>
      <li>
        <strong className="text-white">For help</strong>, reply <strong className="text-white">HELP</strong> to any message, or contact us at <Contact />.
      </li>
      <li>Mobile carriers are not liable for delayed or undelivered messages.</li>
      <li>
        We don't share or sell your mobile number or your consent to receive texts with anyone for their marketing. See our{" "}
        <Link to="/privacy" className="text-white underline underline-offset-2">
          Privacy Policy
        </Link>
        .
      </li>
    </UL>
  </>
);

export const TermsPage: React.FC = () => (
  <Shell title="Terms of Service">
    <P>
      These terms are an agreement between you and {COMPANY} ("Randévu", "we", "us") and cover your use of the Randévu website, apps and services (the
      "Service"). By creating an account, buying a ticket or otherwise using the Service, you agree to them. If you don't agree, please don't use the
      Service.
    </P>

    <H2>1. What Randévu does</H2>
    <P>
      Randévu lets event organizers ("hosts") list events and sell tickets, and lets attendees discover events, buy tickets and get into events. Unless we
      say otherwise, the host, not Randévu, puts on the event and is responsible for it, including its content, safety, timing and venue.
    </P>

    <H2>2. Accounts</H2>
    <UL>
      <li>You must be at least 13 years old to create an account, and old enough to enter into a binding contract where you live to buy tickets.</li>
      <li>Give us accurate information and keep it up to date. You're responsible for keeping your password safe and for activity on your account.</li>
      <li>You can delete your account at any time from your profile or settings page.</li>
    </UL>

    <H2>3. Buying tickets</H2>
    <UL>
      <li>Prices, fees, and any age or entry rules are set by the host and shown before you pay.</li>
      <li>Payments are processed by our payment provider. We don't store your full card details.</li>
      <li>
        Tickets are for personal use. Reselling tickets for more than face value, or using bots to buy them, isn't allowed, and we may cancel tickets bought
        that way.
      </li>
      <li>
        Refunds are set by each host's policy. If an event is cancelled, we'll tell you and work with the host to refund you. Contact us at <Contact /> if
        you need help.
      </li>
      <li>Your ticket's QR code gets you in once. Keep it private: anyone with the code can use it.</li>
    </UL>

    <H2>4. Hosts</H2>
    <P>
      If you host events, you agree to describe them accurately, honor the tickets you sell, follow the law and venue rules, and complete identity and
      payout checks when we ask. We pay out ticket revenue, less our fees, according to the payout terms shown in your dashboard. We may hold payouts or
      remove events that look fraudulent or break these terms.
    </P>

    <H2>5. Acceptable use</H2>
    <P>You agree not to:</P>
    <UL>
      <li>break the law or anyone's rights, or post content that is hateful, harassing, sexually explicit or misleading;</li>
      <li>send spam or abuse through messages, or impersonate anyone;</li>
      <li>scrape, overload, reverse engineer or get around the security of the Service.</li>
    </UL>
    <P>We may remove content, or suspend or close accounts, that break these terms.</P>

    <H2>6. Your content</H2>
    <P>
      You keep ownership of what you post, such as event flyers, profile photos and messages. You give us permission to host, display and share it as
      needed to run and promote the Service. Make sure you have the rights to anything you upload.
    </P>

    <H2>7. Notifications</H2>
    <P>
      We send emails about your account and orders. You can switch off emails about new events from hosts you follow on your notifications page. Text
      messages are only sent if you opt in, under the SMS terms below.
    </P>

    <SmsTermsSection />

    <H2>8. Disclaimers and limits</H2>
    <P>
      The Service is provided "as is". To the extent the law allows, Randévu isn't liable for indirect or consequential losses, or for events put on by
      hosts, and our total liability to you is limited to the fees you paid us in the 12 months before the claim. Nothing here limits rights you have
      under consumer law that can't be waived.
    </P>

    <H2>9. Changes</H2>
    <P>
      We may update these terms. If the changes are significant, we'll tell you by email or in the app before they take effect. Using the Service after
      that means you accept the new terms.
    </P>

    <H2>10. Contact</H2>
    <P>
      Questions about these terms? Contact us at <Contact />.
    </P>
  </Shell>
);

export const PrivacyPage: React.FC = () => (
  <Shell title="Privacy Policy">
    <P>
      This policy explains what personal information {COMPANY} ("Randévu", "we", "us") collects when you use our website, apps and services, how we use
      it, and the choices you have.
    </P>

    <H2>Information we collect</H2>
    <UL>
      <li>
        <strong className="text-white">Account details:</strong> name, email, username, password (stored encrypted), phone number, birthday, profile photo,
        bio and social links you choose to add.
      </li>
      <li>
        <strong className="text-white">Orders and tickets:</strong> the events you buy tickets for, what you paid, and check-in records. Card payments are
        handled by our payment provider; we don't see or store your full card number.
      </li>
      <li>
        <strong className="text-white">Location:</strong> only if you allow it, to show events near you.
      </li>
      <li>
        <strong className="text-white">Messages and support:</strong> messages you send to hosts and requests you send to our support team.
      </li>
      <li>
        <strong className="text-white">Usage and device data:</strong> basic logs such as IP address, browser type and pages visited, to keep the Service
        secure and working.
      </li>
      <li>
        <strong className="text-white">Hosts:</strong> business details and identity documents needed for verification and payouts.
      </li>
    </UL>

    <H2>How we use it</H2>
    <UL>
      <li>to run your account, process orders and deliver tickets;</li>
      <li>to send messages about your orders and events, and notifications you've switched on;</li>
      <li>to show events near you and from hosts you follow;</li>
      <li>to prevent fraud, keep the Service secure and meet legal obligations;</li>
      <li>to answer your support requests and improve the Service.</li>
    </UL>

    <H2>Who we share it with</H2>
    <UL>
      <li>
        <strong className="text-white">Hosts</strong> of events you buy tickets for get your name, email and ticket details so they can run the event and
        let you in.
      </li>
      <li>
        <strong className="text-white">Service providers</strong> who work for us under contract, such as payment processing, email and text delivery,
        image hosting and maps. They may only use your information to provide their service to us.
      </li>
      <li>
        <strong className="text-white">Authorities</strong>, when the law requires it or to protect people's safety.
      </li>
    </UL>
    <P>We don't sell your personal information.</P>

    <H2 id="sms">Text messages and your mobile number</H2>
    <P>
      If you opt in to text messages, we use your mobile number only to send the messages described in our{" "}
      <Link to="/terms#sms" className="text-white underline underline-offset-2">
        SMS terms
      </Link>
      .{" "}
      <strong className="text-white">
        No mobile information will be shared with third parties or affiliates for marketing or promotional purposes. Text messaging opt-in data and consent
        will not be shared with any third parties.
      </strong>{" "}
      The only outside parties that handle your number are the providers that deliver the messages for us. Reply STOP to any message, or untick "Text
      message alerts" in your settings, to opt out.
    </P>

    <H2>Your choices</H2>
    <UL>
      <li>Edit your details on your profile or settings page at any time.</li>
      <li>Turn off new-event emails on your notifications page, and text messages in your settings or by replying STOP.</li>
      <li>Stop sharing location in your browser settings or on your profile page.</li>
      <li>
        Delete your account from your profile or settings page. We delete or anonymize your personal information, except records we must keep for legal,
        tax or fraud-prevention reasons.
      </li>
      <li>
        Ask for a copy of your data, or for corrections, by contacting <Contact />.
      </li>
    </UL>

    <H2>Security and retention</H2>
    <P>
      We protect your information with encryption in transit, encrypted passwords and access controls. No system is completely secure, so please use a
      strong password. We keep information for as long as your account is open and as needed afterwards for the purposes above.
    </P>

    <H2>Children</H2>
    <P>Randévu isn't meant for children under 13, and we don't knowingly collect their information.</P>

    <H2>Changes</H2>
    <P>If we make significant changes to this policy, we'll tell you by email or in the app.</P>

    <H2>Contact</H2>
    <P>
      Questions or requests about your privacy? Contact us at <Contact />.
    </P>
  </Shell>
);

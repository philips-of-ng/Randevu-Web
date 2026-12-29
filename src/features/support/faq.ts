/** Help Center articles. Plain text; blank lines become paragraphs. */

export interface FaqSection {
  id: string;
  title: string;
  items: Array<{ q: string; a: string; link?: { label: string; to: string; state?: Record<string, unknown> } }>;
}

export const FAQ: FaqSection[] = [
  {
    id: "buying",
    title: "Buying tickets",
    items: [
      {
        q: "Do I need an account or the app to buy tickets?",
        a: "No. Open any event, choose your tickets and check out with your name and email. Your tickets arrive by email (and by text if you add a mobile number), and the link in that email opens them any time.\n\nAn account is optional. It keeps all your tickets in one place and lets you message hosts and follow them.",
      },
      {
        q: "How long are tickets held while I check out?",
        a: "We hold your tickets for 5 minutes once you press Checkout, and longer while you're on the payment page. If the timer runs out, the tickets go back on sale and you can pick them again.",
      },
      {
        q: "Which payment methods can I use?",
        a: "Card payments are handled securely by Stripe. Depending on your device and country, Apple Pay and Google Pay may also appear on the payment page. Randévu never sees or stores your card number.",
      },
      {
        q: "Are there booking fees?",
        a: "A small service fee is added on top of the ticket price. You'll see the ticket price, the fee and your total on the checkout page before you pay.",
      },
    ],
  },
  {
    id: "tickets",
    title: "Your tickets",
    items: [
      {
        q: "I bought tickets but can't find them.",
        a: "Check the email you used at checkout, including spam or promotions. It's titled \"Your tickets for …\". If you can't find it, we can send your ticket links again.",
        link: { label: "Email me my tickets", to: "/tickets/find" },
      },
      {
        q: "How do I get into the event?",
        a: "Open your ticket and show the QR code at the door. Door staff scan it, or type the short code under it. Turn your screen brightness up to make scanning quicker. Each ticket can be scanned once.",
      },
      {
        q: "Can I add my ticket to Apple Wallet?",
        a: "Yes, where it's available. Open your ticket and tap Add to Apple Wallet. The pass shows the event, date, time, venue, ticket type and the QR code, and opens without the Randévu app.",
      },
      {
        q: "Will my ticket work without signal?",
        a: "If you're signed in, the tickets you've opened recently stay available on your phone offline. For a guest order, take a screenshot of the QR code or add it to Apple Wallet before you go.",
      },
      {
        q: "Can I move my tickets into an account later?",
        a: "Yes. Open the link in your confirmation email and choose Create an account. We'll email you a code to confirm it's you. Tickets bought with that email then appear under Tickets when you sign in.",
      },
    ],
  },
  {
    id: "refunds",
    title: "Changes, cancellations and refunds",
    items: [
      {
        q: "What happens if an event is cancelled?",
        a: "Everyone with a ticket gets an email, and payments are refunded automatically to the card used. Refunds usually show on your statement within 5–10 business days, depending on your bank.",
      },
      {
        q: "What if the date, time or venue changes?",
        a: "We email every ticket holder with the new details. Your ticket stays valid for the new date. If you can't make it, contact the host from the event page or ask us for help.",
      },
      {
        q: "Can I get a refund if I can't go?",
        a: "Refunds for other reasons are up to the host. Message them from the event page, or contact support with your order number and we'll help.",
        link: { label: "Ask for a refund", to: "/help/contact", state: { category: "REFUND" } },
      },
    ],
  },
  {
    id: "account",
    title: "Your account",
    items: [
      {
        q: "Can I sign in with my username?",
        a: "Yes. On the sign-in page, enter either your email address or your username, then your password.",
      },
      {
        q: "How do I change my details or social links?",
        a: "Go to Profile. You can change your name, phone, birthday (MM/DD/YYYY), bio, photo and social links (Instagram, TikTok, Facebook, X, YouTube and a website). Clear a link to remove it.",
      },
      {
        q: "How do I use events near me?",
        a: "On Discover, tap Near me and allow location when your browser asks. If you said no before, turn it on in your browser's site settings, or on iPhone in Settings → Privacy & Security → Location Services → Safari Websites.",
      },
      {
        q: "How do I delete my account?",
        a: "Go to Profile, scroll to the bottom and choose Delete my account. You'll confirm with your password. This can't be undone. Receipts are kept without your personal details, because we must keep sales records for accounting.",
      },
    ],
  },
  {
    id: "hosts",
    title: "Hosting events",
    items: [
      {
        q: "How do I contact a host?",
        a: "Open the event and tap Message host, or open the host's profile. You'll need to be signed in so the host can reply to you. Replies appear in your Inbox and we email you when one arrives.",
      },
      {
        q: "I'm a host. How do I get paid?",
        a: "Connect Stripe from Payouts in your dashboard. Ticket money is paid out to your bank by Stripe. You can open your Stripe dashboard from the Payouts page at any time.",
      },
      {
        q: "How do I add my social links and business details?",
        a: "In your dashboard, open Settings and fill in Public profile: business name, bio, contact details and social links. These show on your host profile and event pages.",
      },
    ],
  },
];

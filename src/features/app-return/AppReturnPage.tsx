import React, { useEffect, useMemo } from "react";
import { Link, useLocation } from "react-router-dom";
import Logo from "@/components/ui/Logo";
import { appReturnLink } from "./appLink";

/** Adds a <meta> tag for as long as the page is open. */
function useMeta(name: string, content: string) {
  useEffect(() => {
    const el = document.createElement("meta");
    el.name = name;
    el.content = content;
    document.head.appendChild(el);
    return () => el.remove();
  }, [name, content]);
}

/**
 * /app-return?to=<app link>&…
 *
 * Where Stripe sends mobile-app buyers after checkout. The API only accepts web
 * callback URLs, so the app passes this page plus its own link in `to`. The page
 * forwards every other query parameter to that link and opens the app. No login,
 * no API calls. The URL carries session_id and access tokens, so it is noindex
 * and sends no referrer.
 */
export const AppReturnPage: React.FC = () => {
  const { search } = useLocation();
  const link = useMemo(() => appReturnLink(search), [search]);
  const canceled = new URLSearchParams(search).get("canceled") === "true";

  useMeta("robots", "noindex, nofollow");
  useMeta("referrer", "no-referrer");

  useEffect(() => {
    document.title = "Back to Randévu";
    if (link) window.location.replace(link);
  }, [link]);

  return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-center bg-[#0b0b0c] px-6 text-center text-white">
      <Logo size="lg" />
      {link ? (
        <>
          <h1 className="mt-8 font-serif text-3xl leading-tight sm:text-4xl">Taking you back to Randévu…</h1>
          <p className="mt-3 max-w-sm text-[14px] leading-relaxed text-neutral-400">
            {canceled ? "Checkout was cancelled." : "The app will confirm your order."} If it doesn't open, tap the button.
          </p>
          <a
            href={link}
            rel="noreferrer"
            className="mt-8 inline-flex items-center justify-center bg-white px-6 py-3 text-[14px] font-bold text-black transition-colors hover:bg-[#E8202A] hover:text-white"
          >
            Back to the app
          </a>
        </>
      ) : (
        <>
          <h1 className="mt-8 font-serif text-3xl leading-tight sm:text-4xl">This link can't open the app</h1>
          <p className="mt-3 max-w-sm text-[14px] leading-relaxed text-neutral-400">You can keep browsing events here instead.</p>
          <Link
            to="/events"
            rel="noreferrer"
            className="mt-8 inline-flex items-center justify-center bg-white px-6 py-3 text-[14px] font-bold text-black transition-colors hover:bg-[#E8202A] hover:text-white"
          >
            Browse events
          </Link>
        </>
      )}
    </main>
  );
};

export default AppReturnPage;

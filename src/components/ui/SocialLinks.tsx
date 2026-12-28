import React from "react";
import { Facebook, Globe, Instagram, Youtube } from "lucide-react";
import { SOCIAL_META, safeSocials, socialDisplay, type SocialKey } from "@/lib/socials";

const TikTokIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
    <path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 1 1-2.59-2.6c.27 0 .53.04.77.12V9.78a5.7 5.7 0 0 0-.77-.05 5.69 5.69 0 1 0 5.69 5.69V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3a4.3 4.3 0 0 1-3.25-1.48Z" />
  </svg>
);

const XIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
    <path d="M17.75 3h3.07l-6.7 7.66L22 21h-6.17l-4.83-6.32L5.47 21H2.4l7.17-8.2L2 3h6.33l4.36 5.77L17.75 3Zm-1.08 16.17h1.7L7.4 4.74H5.58l11.09 14.43Z" />
  </svg>
);

export const SocialIcon: React.FC<{ network: SocialKey; className?: string }> = ({ network, className = "h-4 w-4" }) => {
  switch (network) {
    case "instagram":
      return <Instagram className={className} />;
    case "facebook":
      return <Facebook className={className} />;
    case "youtube":
      return <Youtube className={className} />;
    case "tiktok":
      return <TikTokIcon className={className} />;
    case "x":
      return <XIcon className={className} />;
    default:
      return <Globe className={className} />;
  }
};

/** Clickable social links. "chips" show the handle; "icons" are a compact row of round buttons. */
export const SocialLinks: React.FC<{ socials: unknown; look?: "chips" | "icons"; className?: string }> = ({
  socials,
  look = "chips",
  className = "",
}) => {
  const links = safeSocials(socials);
  if (!links.length) return null;

  if (look === "icons") {
    return (
      <ul className={`flex flex-wrap gap-2 ${className}`}>
        {links.map(({ key, url }) => (
          <li key={key}>
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer nofollow"
              aria-label={`${SOCIAL_META[key].label}: ${socialDisplay(key, url)}`}
              title={SOCIAL_META[key].label}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 text-white transition hover:-translate-y-0.5 hover:border-white hover:bg-white hover:text-black"
            >
              <SocialIcon network={key} />
            </a>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <ul className={`flex flex-wrap gap-2 ${className}`}>
      {links.map(({ key, url }) => (
        <li key={key}>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="inline-flex items-center gap-2 border border-white/15 px-3.5 py-2 text-[12px] font-semibold text-white transition hover:border-white"
          >
            <SocialIcon network={key} className="h-3.5 w-3.5" />
            <span className="sr-only">{SOCIAL_META[key].label}: </span>
            {socialDisplay(key, url)}
          </a>
        </li>
      ))}
    </ul>
  );
};

export default SocialLinks;

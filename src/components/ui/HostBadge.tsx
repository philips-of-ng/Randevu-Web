import React from "react";
import { BadgeCheck, Crown, ShieldCheck } from "lucide-react";

export type BadgeLevel = "NONE" | "VERIFIED" | "TRUSTED" | "TOP";

const BADGES: Record<Exclude<BadgeLevel, "NONE">, { label: string; help: string; icon: React.ElementType; tone: string; ring: string }> = {
  VERIFIED: {
    label: "Verified",
    help: "Randevu checked this host's ID.",
    icon: BadgeCheck,
    tone: "text-sky-300",
    ring: "border-sky-400/30 bg-sky-400/10",
  },
  TRUSTED: {
    label: "Trusted host",
    help: "ID checked, and a track record of events that went ahead.",
    icon: ShieldCheck,
    tone: "text-emerald-300",
    ring: "border-emerald-400/30 bg-emerald-400/10",
  },
  TOP: {
    label: "Top host",
    help: "One of Randevu's best-rated hosts.",
    icon: Crown,
    tone: "text-amber-300",
    ring: "border-amber-400/35 bg-amber-400/10",
  },
};

export const badgeInfo = (level?: string | null) =>
  level && level !== "NONE" && level in BADGES ? BADGES[level as Exclude<BadgeLevel, "NONE">] : null;

/**
 * The trust badge next to a host's name. `compact` shows only the icon (with a tooltip and
 * screen-reader label), for tight spots like event cards.
 */
export const HostBadge: React.FC<{ level?: string | null; compact?: boolean; className?: string }> = ({ level, compact, className = "" }) => {
  const info = badgeInfo(level);
  if (!info) return null;
  const Icon = info.icon;
  if (compact) {
    return (
      <span title={`${info.label}: ${info.help}`} className={`inline-flex shrink-0 ${info.tone} ${className}`}>
        <Icon className="h-4 w-4" aria-hidden="true" />
        <span className="sr-only">{info.label}</span>
      </span>
    );
  }
  return (
    <span
      title={info.help}
      className={`inline-flex shrink-0 items-center gap-1 border px-2 py-0.5 text-[11px] font-bold uppercase tracking-[0.12em] ${info.ring} ${info.tone} ${className}`}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {info.label}
    </span>
  );
};

export default HostBadge;

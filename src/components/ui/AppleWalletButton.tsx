import React from "react";
import { Wallet } from "lucide-react";
import { usePublicConfig } from "@/lib/publicConfig";
import { isAppleDevice } from "@/lib/maps";

/**
 * "Add to Apple Wallet". Shown only when the API can sign passes. On Apple devices the
 * pass opens straight in Wallet; elsewhere it downloads a .pkpass file the buyer can AirDrop
 * or email to their iPhone.
 */
export const AppleWalletButton: React.FC<{ href: string; className?: string; compact?: boolean }> = ({ href, className = "", compact }) => {
  const { appleWalletEnabled } = usePublicConfig();
  if (!appleWalletEnabled || !href) return null;
  return (
    <a
      href={href}
      rel="noreferrer"
      {...(isAppleDevice() ? {} : { download: "randevu-ticket.pkpass" })}
      className={`inline-flex items-center justify-center gap-2.5 rounded-[10px] bg-black text-white ring-1 ring-white/25 transition hover:ring-white ${
        compact ? "px-4 py-2.5 text-[12px]" : "px-5 py-3 text-[13px]"
      } font-semibold ${className}`}
    >
      <Wallet className="h-4 w-4" />
      <span>
        <span className="block text-[9px] font-medium uppercase leading-none tracking-wider text-white/70">Add to</span>
        <span className="block leading-tight">Apple Wallet</span>
      </span>
    </a>
  );
};

export default AppleWalletButton;

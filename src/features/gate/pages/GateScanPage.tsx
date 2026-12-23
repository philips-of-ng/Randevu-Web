import React, { useEffect, useState } from "react";
import { LogOut } from "lucide-react";
import Logo from "@/components/ui/Logo";
import { apiClient } from "@/lib/api-client";
import { useAuth } from "@/context/AuthContext";
import { clearGateEventId, getGateEventId } from "@/lib/gate-session";
import ScannerPage, { getPendingCheckInCount } from "@/features/organizer/scanner/ScannerPage";

/** Door staff view: the scanner locked to the event they signed in for. */
export const GateScanPage: React.FC = () => {
  const { user } = useAuth();
  const eventId = getGateEventId() || "";
  const [eventTitle, setEventTitle] = useState<string | null>(null);

  useEffect(() => {
    if (!eventId) return;
    let cancelled = false;
    apiClient
      .get(`/events/${encodeURIComponent(eventId)}`)
      .then((res) => {
        const evt = res.data?.event || res.data?.data || res.data;
        if (!cancelled && evt?.title) setEventTitle(String(evt.title));
      })
      .catch(() => {
        // Title is cosmetic; scanning works without it.
      });
    return () => {
      cancelled = true;
    };
  }, [eventId]);

  const handleEndShift = () => {
    const pending = getPendingCheckInCount();
    if (
      pending > 0 &&
      !window.confirm(
        `${pending} check-in${pending === 1 ? " hasn't" : "s haven't"} synced yet. They stay on this device and only sync once someone signs in here again. End shift anyway?`
      )
    ) {
      return;
    }
    localStorage.removeItem("randevu_token");
    clearGateEventId();
    const base = (import.meta.env.BASE_URL || "/").replace(/\/+$/, "");
    // Back to the PIN screen for the same event, ready for the next shift.
    window.location.href = `${base}/gate?event=${encodeURIComponent(eventId)}`;
  };

  return (
    <div className="min-h-[100dvh] bg-[#0b0b0c] px-4 py-5 text-white antialiased selection:bg-[#E8202A] selection:text-white sm:px-8">
      <header className="mx-auto mb-8 flex max-w-6xl items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div className="flex min-w-0 items-center gap-4">
          <Logo size="sm" />
          <div className="min-w-0 border-l border-white/10 pl-4">
            <p className="truncate text-[14px] font-semibold text-white">{eventTitle || "Your event"}</p>
            {user?.fullName && (
              <p className="truncate text-[12px] text-neutral-500">Signed in as {String(user.fullName)}</p>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={handleEndShift}
          className="inline-flex shrink-0 items-center gap-2 border border-white/15 px-4 py-2.5 text-[13px] font-bold text-white transition-colors hover:border-white/40"
        >
          <LogOut className="h-4 w-4" />
          End shift
        </button>
      </header>

      <ScannerPage fixedEventId={eventId} />
    </div>
  );
};

export default GateScanPage;

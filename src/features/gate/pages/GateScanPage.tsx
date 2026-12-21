import React, { useEffect, useState } from "react";
import { LogOut } from "lucide-react";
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
    <div className="min-h-[100dvh] bg-black px-4 py-6 text-white antialiased sm:px-6">
      <header className="mx-auto mb-6 flex max-w-5xl items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-amber-400">
            Door check-in
          </p>
          <p className="truncate text-sm font-semibold text-white">
            {eventTitle || "Your event"}
          </p>
          {user?.fullName && (
            <p className="truncate text-[11px] text-neutral-500">Signed in as {String(user.fullName)}</p>
          )}
        </div>
        <button
          type="button"
          onClick={handleEndShift}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-neutral-800 bg-neutral-900 px-3.5 py-2 text-xs font-semibold text-neutral-300 transition-colors hover:text-white cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>End shift</span>
        </button>
      </header>

      <ScannerPage fixedEventId={eventId} />
    </div>
  );
};

export default GateScanPage;

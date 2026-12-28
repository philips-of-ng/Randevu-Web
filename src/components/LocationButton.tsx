import React, { useState } from "react";
import { LocateFixed } from "lucide-react";
import { LocationError, requestBrowserLocation, type StoredLocation } from "@/lib/location";

/**
 * Asks for the browser's location on tap and explains what to do if it's blocked.
 * The explanation shows under the button; `onError` gets it too.
 */
export const LocationButton: React.FC<{
  onLocated?: (loc: StoredLocation) => void;
  onError?: (message: string) => void;
  label?: string;
  className?: string;
  showError?: boolean;
}> = ({ onLocated, onError, label = "Use my location", className = "", showError = true }) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const go = async () => {
    try {
      setBusy(true);
      setError(null);
      const loc = await requestBrowserLocation();
      onLocated?.(loc);
    } catch (err) {
      const message = err instanceof LocationError ? err.message : "We couldn't get your location. Try again.";
      setError(message);
      onError?.(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-w-0">
      <button
        type="button"
        onClick={go}
        disabled={busy}
        className={`inline-flex cursor-pointer items-center gap-2 border border-white/15 px-3.5 py-2.5 text-[12px] font-semibold text-white transition hover:border-white disabled:opacity-60 ${className}`}
      >
        <LocateFixed className={`h-3.5 w-3.5 ${busy ? "animate-pulse" : ""}`} />
        {busy ? "Finding you…" : label}
      </button>
      {showError && error && (
        <p role="alert" className="mt-2 max-w-md text-[12px] leading-relaxed text-amber-200">
          {error}
        </p>
      )}
    </div>
  );
};

export default LocationButton;

import React, { useEffect, useRef, useState, useCallback } from "react";
import { motion } from "framer-motion";
import {
  QrCode,
  Camera,
  CameraOff,
  CheckCircle2,
  AlertCircle,
  WifiOff,
  Wifi,
  RefreshCw,
  Send,
} from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { apiClient } from "@/lib/api-client";

interface ScanRecord {
  code: string;
  status: "CHECKED_IN" | "DUPLICATE" | "QUEUED_OFFLINE" | "ERROR";
  message: string;
  scannedAt: string;
}

const OFFLINE_QUEUE_KEY = "randevu_pending_checkins_v1";
const SEEN_CODES_KEY = "randevu_checked_in_codes_v1";
const SELECTED_EVENT_KEY = "randevu_scanner_event_v1";

/**
 * POST /tickets/verify takes exactly one of:
 *  - { qrSignature, eventId? }: the signed token inside the pass QR (case-sensitive)
 *  - { ticketCode, eventId }:  the short code printed on the pass (normalized server-side)
 */
type CheckInTarget =
  | { qrSignature: string; eventId?: string }
  | { ticketCode: string; eventId: string };

const checkInTicket = (target: CheckInTarget) =>
  apiClient.post("/tickets/verify", target);

/**
 * Worth retrying later: no response (offline), server errors (e.g. 503 during a
 * database blip) and rate limiting. Other 4xx (400/403/404/409) are final answers.
 */
const isRetryable = (err: any) => {
  const status: number | undefined = err?.response?.status;
  return !status || status >= 500 || status === 429;
};

/** QR tokens are JWTs (three dot-separated parts); anything else is a typed ticket code. */
const looksLikeQrSignature = (value: string) =>
  value.length >= 40 && value.split(".").length === 3;

/** Local dedupe key; mirrors the server's ticket-code normalization ("rnv-1a2b 3c4d" = "RNV-1A2B3C4D"). */
const seenKey = (target: CheckInTarget) =>
  "ticketCode" in target
    ? `code:${target.eventId}:${target.ticketCode.toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^RNV/, "")}`
    : target.qrSignature;

const labelFor = (target: CheckInTarget) =>
  "ticketCode" in target ? target.ticketCode.toUpperCase() : target.qrSignature;

/** Older builds queued bare QR strings; newer entries are CheckInTarget objects. */
const parseQueue = (raw: unknown[]): CheckInTarget[] =>
  raw
    .map((item) =>
      typeof item === "string" ? { qrSignature: item } : (item as CheckInTarget)
    )
    .filter(
      (t) =>
        t &&
        (("qrSignature" in t && t.qrSignature) ||
          ("ticketCode" in t && t.ticketCode && t.eventId))
    );

/** QR tokens are long, so the log shows a shortened form. */
const displayCode = (code: string) =>
  code.length > 24 ? `${code.slice(0, 10)}…${code.slice(-6)}` : code;

/** Check-ins saved offline and not yet accepted by the server. */
export const getPendingCheckInCount = (): number => {
  try {
    const parsed = JSON.parse(localStorage.getItem(OFFLINE_QUEUE_KEY) || "[]");
    return Array.isArray(parsed) ? parsed.length : 0;
  } catch {
    return 0;
  }
};

interface ScannerPageProps {
  /**
   * Gate staff (PIN sign-in) are tied to one event: lock the scanner to it and
   * skip GET /organizer/events, which only organizers and admins can call.
   */
  fixedEventId?: string;
}

interface ScannerEvent {
  id: string;
  title: string;
  status?: string;
}

export const ScannerPage: React.FC<ScannerPageProps> = ({ fixedEventId }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanLoopRef = useRef<number | null>(null);
  const [searchParams] = useSearchParams();

  const [events, setEvents] = useState<ScannerEvent[]>([]);
  const [eventsError, setEventsError] = useState<string | null>(null);
  const [pickedEventId, setSelectedEventId] = useState<string>(
    () => searchParams.get("eventId") || localStorage.getItem(SELECTED_EVENT_KEY) || ""
  );
  const selectedEventId = fixedEventId || pickedEventId;
  // The camera loop holds an old copy of processScan, so read the event from a ref.
  const selectedEventIdRef = useRef(selectedEventId);
  selectedEventIdRef.current = selectedEventId;

  const [manualCode, setManualCode] = useState("");
  const [manualError, setManualError] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [history, setHistory] = useState<ScanRecord[]>([]);
  const [pendingCount, setPendingCount] = useState<number>(0);

  useEffect(() => {
    if (!fixedEventId && pickedEventId) localStorage.setItem(SELECTED_EVENT_KEY, pickedEventId);
  }, [fixedEventId, pickedEventId]);

  useEffect(() => {
    if (fixedEventId) return;
    let cancelled = false;
    const loadEvents = async () => {
      try {
        const res = await apiClient.get("/organizer/events");
        const rawList =
          res.data?.data?.events || res.data?.data || res.data?.events || res.data || [];
        if (cancelled || !Array.isArray(rawList)) return;
        const list: ScannerEvent[] = rawList
          .filter((evt: any) => evt?.id || evt?._id)
          .map((evt: any) => ({
            id: String(evt.id || evt._id),
            title: String(evt.title || "Untitled Event"),
            status: evt.status ? String(evt.status).toUpperCase() : undefined,
          }));
        setEvents(list);
        // Drop a remembered event that no longer belongs to this account.
        setSelectedEventId((current) =>
          current && !list.some((e) => e.id === current) ? "" : current
        );
      } catch (err: any) {
        if (!cancelled) setEventsError(err?.message || "Could not load your events.");
      }
    };
    loadEvents();
    return () => {
      cancelled = true;
    };
  }, [fixedEventId]);

  const readStoredArray = (key: string): string[] => {
    try {
      const parsed = JSON.parse(localStorage.getItem(key) || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };

  const refreshQueueCount = useCallback(() => {
    setPendingCount(readStoredArray(OFFLINE_QUEUE_KEY).length);
  }, []);

  const addHistory = (record: Omit<ScanRecord, "scannedAt">) =>
    setHistory((prev) => [
      { ...record, scannedAt: new Date().toLocaleTimeString() },
      ...prev.slice(0, 29),
    ]);

  const markSeenLocally = (target: CheckInTarget) => {
    const existing = new Set(readStoredArray(SEEN_CODES_KEY));
    existing.add(seenKey(target));
    localStorage.setItem(SEEN_CODES_KEY, JSON.stringify(Array.from(existing)));
  };

  const forgetSeenLocally = (target: CheckInTarget) => {
    const key = seenKey(target);
    const remaining = readStoredArray(SEEN_CODES_KEY).filter((k) => k !== key);
    localStorage.setItem(SEEN_CODES_KEY, JSON.stringify(remaining));
  };

  const queueOfflineCheckIn = (target: CheckInTarget) => {
    const queue = parseQueue(readStoredArray(OFFLINE_QUEUE_KEY));
    const key = seenKey(target);
    if (!queue.some((t) => seenKey(t) === key)) {
      queue.push(target);
      localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue));
    }
    markSeenLocally(target);
    refreshQueueCount();
  };

  const syncOfflineQueue = useCallback(async () => {
    if (!navigator.onLine) return;
    const queue = parseQueue(readStoredArray(OFFLINE_QUEUE_KEY));
    if (queue.length === 0) return;

    const remaining: CheckInTarget[] = [];
    for (const target of queue) {
      try {
        await checkInTicket(target);
      } catch (err: any) {
        if (isRetryable(err)) {
          remaining.push(target);
        } else {
          // Final answer (already used, cancelled event, unknown code): drop it.
          // It was marked seen when queued; clear that so a re-scan shows the reason.
          if (err?.response?.status !== 409) forgetSeenLocally(target);
        }
      }
    }

    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(remaining));
    refreshQueueCount();
  }, [refreshQueueCount]);

  useEffect(() => {
    refreshQueueCount();
    syncOfflineQueue();

    const handleOnline = () => {
      setIsOnline(true);
      syncOfflineQueue();
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [refreshQueueCount, syncOfflineQueue]);

  const processScan = useCallback(
    async (target: CheckInTarget) => {
      if (submitting) return;
      const code = labelFor(target);

      if (new Set(readStoredArray(SEEN_CODES_KEY)).has(seenKey(target))) {
        addHistory({ code, status: "DUPLICATE", message: "Already checked in on this device." });
        return;
      }

      if (!navigator.onLine) {
        queueOfflineCheckIn(target);
        addHistory({
          code,
          status: "QUEUED_OFFLINE",
          message: "Saved offline. Will sync automatically when online.",
        });
        return;
      }

      try {
        setSubmitting(true);
        const res = await checkInTicket(target);
        markSeenLocally(target);
        const result = res.data?.data;
        const who = [result?.attendeeName, result?.tierName].filter(Boolean).join(" · ");
        addHistory({
          code,
          status: "CHECKED_IN",
          message: who ? `Checked in: ${who}` : res.data?.message || "Pass verified and checked in.",
        });
      } catch (err: any) {
        const statusCode = err?.response?.status;
        // 409 already used, 400 event cancelled / refunded, 404 unknown code, 403 not your event
        const msg = err?.message || "Could not verify ticket.";

        if (isRetryable(err)) {
          queueOfflineCheckIn(target);
          addHistory({
            code,
            status: "QUEUED_OFFLINE",
            message: err?.response
              ? `Server busy (${statusCode}). Queued locally and will retry.`
              : "Network unreachable. Queued locally for sync.",
          });
        } else {
          if (statusCode === 409) markSeenLocally(target);
          addHistory({ code, status: statusCode === 409 ? "DUPLICATE" : "ERROR", message: msg });
        }
      } finally {
        setSubmitting(false);
      }
    },
    [submitting]
  );

  /** Camera scans: the QR token, tied to the selected event when there is one. */
  const processQrValue = useCallback(
    (raw: string) => {
      const qrSignature = raw.trim();
      if (!qrSignature) return;
      const eventId = selectedEventIdRef.current;
      return processScan(eventId ? { qrSignature, eventId } : { qrSignature });
    },
    [processScan]
  );

  const stopCamera = useCallback(() => {
    if (scanLoopRef.current) {
      cancelAnimationFrame(scanLoopRef.current);
      scanLoopRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  const startCamera = async () => {
    try {
      setCameraError(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError(
          "Camera access is unavailable in this browser. Enter pass codes manually below."
        );
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);

      const BarcodeDetectorCtor = (window as any).BarcodeDetector;
      if (BarcodeDetectorCtor) {
        const detector = new BarcodeDetectorCtor({ formats: ["qr_code"] });
        let lastDetected = "";
        let lastDetectedAt = 0;

        const tick = async () => {
          if (!videoRef.current || !streamRef.current) return;
          try {
            const barcodes = await detector.detect(videoRef.current);
            if (Array.isArray(barcodes) && barcodes.length > 0) {
              const value = String(barcodes[0]?.rawValue || "").trim();
              const now = Date.now();
              if (
                value &&
                (value !== lastDetected || now - lastDetectedAt > 2500)
              ) {
                lastDetected = value;
                lastDetectedAt = now;
                await processQrValue(value);
              }
            }
          } catch {
            // Ignore frame detection errors while scanning
          }
          scanLoopRef.current = requestAnimationFrame(tick);
        };

        scanLoopRef.current = requestAnimationFrame(tick);
      }
    } catch (err: any) {
      setCameraError(
        err?.message ||
          "Could not open camera. You can still type or paste pass codes below."
      );
      stopCamera();
    }
  };

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = manualCode.trim();
    if (!value) return;
    setManualError(null);

    // A pasted QR value still works; a typed pass code needs the event.
    if (looksLikeQrSignature(value)) {
      setManualCode("");
      await processQrValue(value);
      return;
    }
    if (!selectedEventId) {
      setManualError("Select the event you're scanning for before entering a ticket code.");
      return;
    }
    setManualCode("");
    await processScan({ ticketCode: value, eventId: selectedEventId });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-8 pb-12 max-w-5xl mx-auto"
    >
      {/* Header & Connectivity Status */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-serif text-2xl font-normal tracking-tight text-white sm:text-3xl">
            Door QR Scanner
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-neutral-400">
            Verify attendee passes at entry with duplicate protection and offline
            queue sync.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${
              isOnline
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                : "border-amber-500/30 bg-amber-500/10 text-amber-400"
            }`}
          >
            {isOnline ? (
              <>
                <Wifi className="h-3.5 w-3.5" />
                <span>Online</span>
              </>
            ) : (
              <>
                <WifiOff className="h-3.5 w-3.5" />
                <span>Offline Mode</span>
              </>
            )}
          </span>

          {pendingCount > 0 && (
            <button
              type="button"
              onClick={syncOfflineQueue}
              className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-950/50 px-3.5 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-900/50 transition-colors cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Sync ({pendingCount})</span>
            </button>
          )}
        </div>
      </div>

      {/* Event being scanned (organizers pick; gate staff are locked to theirs) */}
      {!fixedEventId && (
      <div className="rounded-3xl border border-neutral-800/90 bg-neutral-950/90 p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <label htmlFor="scanner-event" className="text-sm font-semibold text-white">
            Scanning for
          </label>
          <p className="mt-0.5 text-xs text-neutral-400">
            Passes for other events are rejected. Needed to enter ticket codes by hand.
          </p>
        </div>
        <div className="sm:w-80">
          <select
            id="scanner-event"
            value={selectedEventId}
            onChange={(e) => {
              setSelectedEventId(e.target.value);
              setManualError(null);
            }}
            className="w-full rounded-full border border-neutral-800 bg-neutral-900 px-4 py-2.5 text-xs font-semibold text-white outline-none focus:border-neutral-600"
          >
            <option value="">Select an event</option>
            {events.map((evt) => (
              <option key={evt.id} value={evt.id} disabled={evt.status === "CANCELLED"}>
                {evt.title}
                {evt.status === "CANCELLED" ? " (cancelled)" : ""}
              </option>
            ))}
          </select>
          {eventsError && (
            <p className="mt-1.5 text-[11px] font-medium text-amber-400">{eventsError}</p>
          )}
        </div>
      </div>
      )}

      {/* Camera & Manual Entry Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-3xl border border-neutral-800/90 bg-neutral-950/90 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <QrCode className="h-4 w-4 text-amber-400" />
              <span>Camera Pass Reader</span>
            </div>

            {cameraActive ? (
              <button
                type="button"
                onClick={stopCamera}
                className="inline-flex items-center gap-1.5 rounded-full border border-neutral-800 bg-neutral-900 px-3.5 py-1.5 text-xs font-semibold text-neutral-300 hover:text-white cursor-pointer"
              >
                <CameraOff className="h-3.5 w-3.5" />
                <span>Stop Camera</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={startCamera}
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-black hover:bg-neutral-200 cursor-pointer"
              >
                <Camera className="h-3.5 w-3.5" />
                <span>Start Camera</span>
              </button>
            )}
          </div>

          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-neutral-800 bg-black flex items-center justify-center">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`h-full w-full object-cover ${
                cameraActive ? "block" : "hidden"
              }`}
            />
            {!cameraActive && (
              <div className="p-6 text-center space-y-2">
                <p className="text-xs font-medium text-neutral-300">
                  Camera is currently off
                </p>
                <p className="text-[11px] text-neutral-500">
                  Start the camera to scan QR passes or enter a pass code
                  manually on the right.
                </p>
              </div>
            )}
          </div>

          {cameraError && (
            <p className="text-xs font-medium text-amber-400">{cameraError}</p>
          )}
        </div>

        <div className="lg:col-span-5 rounded-3xl border border-neutral-800/90 bg-neutral-950/90 p-6 flex flex-col justify-between space-y-6">
          <form onSubmit={handleManualSubmit} className="space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-white">
                Enter Code Manually
              </h2>
              <p className="mt-1 text-xs text-neutral-400">
                Type the ticket code printed under the guest&apos;s QR if the
                screen is cracked or dim. Dashes and spaces don&apos;t matter.
              </p>
            </div>

            <input
              type="text"
              value={manualCode}
              onChange={(e) => {
                setManualCode(e.target.value);
                if (manualError) setManualError(null);
              }}
              placeholder="e.g. RNV-1A2B3C4D"
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              className="w-full rounded-full border border-neutral-800 bg-neutral-900 px-4 py-3 text-xs font-semibold tracking-wider text-white placeholder-neutral-500 outline-none focus:border-neutral-600"
            />

            {manualError && (
              <p className="px-2 text-xs font-medium text-rose-400">{manualError}</p>
            )}

            <button
              type="submit"
              disabled={submitting || !manualCode.trim()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-red-600 via-rose-500 to-amber-500 px-5 py-3 text-xs font-semibold text-white hover:opacity-95 transition-opacity cursor-pointer disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{submitting ? "Verifying..." : "Verify & Check In"}</span>
            </button>
          </form>

          <div className="rounded-2xl border border-neutral-800/80 bg-neutral-900/40 p-4 text-[11px] text-neutral-400 space-y-1">
            <p className="font-semibold text-neutral-200">
              Offline Resilience Enabled
            </p>
            <p>
              If venue internet drops, scanned passes are stored locally and
              replayed to your backend once connectivity returns.
            </p>
          </div>
        </div>
      </div>

      {/* Recent Scan Log */}
      <section className="rounded-3xl border border-neutral-800/90 bg-neutral-950/90 p-6 space-y-4">
        <h2 className="font-serif text-lg font-normal text-white">
          Recent Check-Ins
        </h2>

        {history.length === 0 ? (
          <p className="text-xs text-neutral-500 py-4">
            No passes scanned in this session yet.
          </p>
        ) : (
          <div className="divide-y divide-neutral-800/60">
            {history.map((item, idx) => (
              <div
                key={`${item.code}-${item.scannedAt}-${idx}`}
                className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 py-3 text-xs"
              >
                <div className="flex items-center gap-2.5">
                  {item.status === "CHECKED_IN" ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                  ) : (
                    <AlertCircle
                      className={`h-4 w-4 shrink-0 ${
                        item.status === "DUPLICATE" ||
                        item.status === "QUEUED_OFFLINE"
                          ? "text-amber-400"
                          : "text-rose-400"
                      }`}
                    />
                  )}
                  <div>
                    <span className="font-semibold text-white">{displayCode(item.code)}</span>
                    <span className="ml-2 text-neutral-400">{item.message}</span>
                  </div>
                </div>
                <span className="text-[11px] text-neutral-500">
                  {item.scannedAt}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </motion.div>
  );
};

export default ScannerPage;
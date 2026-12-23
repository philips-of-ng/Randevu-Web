import React, { useEffect, useRef, useState, useCallback } from "react";
import { motion } from "framer-motion";
import {
  QrCode,
  Camera,
  CameraOff,
  CheckCircle2,
  AlertCircle,
  WifiOff,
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

  const labelCls = "text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500";
  const latest = history[0];
  const admittedCount = history.filter((h) => h.status === "CHECKED_IN").length;
  const RESULT_STYLE: Record<ScanRecord["status"], { title: string; cls: string; Icon: typeof CheckCircle2 }> = {
    CHECKED_IN: { title: "Let them in", cls: "bg-emerald-400 text-black", Icon: CheckCircle2 },
    DUPLICATE: { title: "Already used", cls: "bg-amber-300 text-black", Icon: AlertCircle },
    QUEUED_OFFLINE: { title: "Saved offline", cls: "bg-[#f4efe6] text-black", Icon: WifiOff },
    ERROR: { title: "Not valid", cls: "bg-[#E8202A] text-white", Icon: AlertCircle },
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
      className="mx-auto max-w-6xl space-y-8 pb-12"
    >
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className={labelCls}>At the door</p>
          <h1 className="mt-2 font-serif text-4xl leading-none text-white sm:text-5xl">Scanner</h1>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-2 px-3 py-2 text-[12px] font-bold ${
              isOnline ? "border border-white/10 text-neutral-300" : "bg-amber-300 text-black"
            }`}
          >
            {isOnline ? (
              <>
                <span className="h-2 w-2 bg-emerald-400" aria-hidden />
                Online
              </>
            ) : (
              <>
                <WifiOff className="h-4 w-4" />
                Offline
              </>
            )}
          </span>
          {pendingCount > 0 && (
            <button
              type="button"
              onClick={syncOfflineQueue}
              className="inline-flex items-center gap-2 border border-amber-300/40 px-3 py-2 text-[12px] font-bold text-amber-300 transition-colors hover:border-amber-300"
            >
              <RefreshCw className="h-4 w-4" />
              Sync {pendingCount}
            </button>
          )}
        </div>
      </div>

      {/* Event being scanned (organizers pick; gate staff are locked to theirs) */}
      {!fixedEventId && (
        <div className="flex flex-col gap-3 border border-white/10 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <label htmlFor="scanner-event" className="text-[15px] font-semibold text-white">
              Scanning for
            </label>
            <p className="mt-1 text-[13px] text-neutral-500">
              Tickets for other events are turned away. Needed for typed codes.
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
              className="w-full border border-white/10 bg-[#141416] px-3.5 py-3 text-[14px] font-semibold text-white outline-none [color-scheme:dark] focus:border-white/40"
            >
              <option value="">Choose an event</option>
              {events.map((evt) => (
                <option key={evt.id} value={evt.id} disabled={evt.status === "CANCELLED"}>
                  {evt.title}
                  {evt.status === "CANCELLED" ? " (cancelled)" : ""}
                </option>
              ))}
            </select>
            {eventsError && <p className="mt-2 text-[12px] font-medium text-amber-300">{eventsError}</p>}
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        {/* Camera */}
        <section className="border border-white/10">
          <div className="flex items-center justify-between border-b border-white/10 px-5 py-3">
            <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-400">Camera</span>
            {cameraActive ? (
              <button
                type="button"
                onClick={stopCamera}
                className="inline-flex items-center gap-2 px-2 py-1.5 text-[13px] font-bold text-neutral-300 hover:text-white"
              >
                <CameraOff className="h-4 w-4" />
                Stop
              </button>
            ) : (
              <button
                type="button"
                onClick={startCamera}
                className="inline-flex items-center gap-2 bg-white px-4 py-2 text-[13px] font-bold text-black transition-colors hover:bg-[#E8202A] hover:text-white"
              >
                <Camera className="h-4 w-4" />
                Start camera
              </button>
            )}
          </div>

          <div className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden bg-black">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`h-full w-full object-cover ${cameraActive ? "block" : "hidden"}`}
            />
            {cameraActive ? (
              <div aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="relative h-[55%] aspect-square">
                  {["left-0 top-0 border-l-2 border-t-2", "right-0 top-0 border-r-2 border-t-2", "left-0 bottom-0 border-l-2 border-b-2", "right-0 bottom-0 border-r-2 border-b-2"].map((c) => (
                    <span key={c} className={`absolute h-8 w-8 border-[#E8202A] ${c}`} />
                  ))}
                </div>
              </div>
            ) : (
              <div className="max-w-xs p-6 text-center">
                <QrCode className="mx-auto h-10 w-10 text-neutral-700" strokeWidth={1.25} />
                <p className="mt-4 text-[14px] font-semibold text-neutral-300">Camera is off</p>
                <p className="mt-1 text-[13px] text-neutral-500">
                  Start it to scan tickets, or type a code instead.
                </p>
              </div>
            )}
            {submitting && (
              <div className="absolute inset-x-0 bottom-0 bg-black/80 py-2 text-center text-[12px] font-bold text-white">
                Checking…
              </div>
            )}
          </div>
          {cameraError && (
            <p className="border-t border-white/10 px-5 py-3 text-[13px] font-medium text-amber-300">{cameraError}</p>
          )}
        </section>

        <div className="flex flex-col gap-6">
          {/* Latest result, big enough to read at a glance */}
          <section aria-live="polite">
            {latest ? (
              (() => {
                const r = RESULT_STYLE[latest.status];
                return (
                  <div className={`p-6 ${r.cls}`}>
                    <div className="flex items-center gap-3">
                      <r.Icon className="h-7 w-7 shrink-0" strokeWidth={2.25} />
                      <p className="font-serif text-4xl leading-none">{r.title}</p>
                    </div>
                    <p className="mt-4 text-[14px] font-semibold opacity-80">{latest.message}</p>
                    <p className="mt-2 font-mono text-[12px] opacity-60">
                      {displayCode(latest.code)} · {latest.scannedAt}
                    </p>
                  </div>
                );
              })()
            ) : (
              <div className="border border-dashed border-white/10 p-6">
                <p className="font-serif text-3xl leading-none text-neutral-600">Ready</p>
                <p className="mt-3 text-[13px] text-neutral-500">The result of each scan shows here.</p>
              </div>
            )}
          </section>

          {/* Typed codes */}
          <form onSubmit={handleManualSubmit} className="border border-white/10 p-5">
            <label htmlFor="manual-code" className="text-[15px] font-semibold text-white">
              Type a code
            </label>
            <p className="mt-1 text-[13px] text-neutral-500">
              For a cracked or dim screen: the code printed under the QR. Dashes and spaces don&apos;t matter.
            </p>
            <div className="mt-4 flex gap-2">
              <input
                id="manual-code"
                type="text"
                value={manualCode}
                onChange={(e) => {
                  setManualCode(e.target.value);
                  if (manualError) setManualError(null);
                }}
                placeholder="RNV-1A2B3C4D"
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
                className="min-w-0 flex-1 border border-white/10 bg-white/[0.03] px-3.5 py-3 font-mono text-[14px] font-semibold uppercase tracking-wider text-white outline-none placeholder:normal-case placeholder:text-neutral-600 focus:border-white/40"
              />
              <button
                type="submit"
                disabled={submitting || !manualCode.trim()}
                className="inline-flex shrink-0 items-center gap-2 bg-[#E8202A] px-4 py-3 text-[13px] font-bold text-white transition-colors hover:bg-[#ff2f39] disabled:opacity-40"
              >
                <Send className="h-4 w-4" />
                Check in
              </button>
            </div>
            {manualError && <p className="mt-3 text-[13px] font-medium text-[#ff4d55]">{manualError}</p>}
          </form>

          <p className="text-[12px] leading-relaxed text-neutral-500">
            If the venue internet drops, scans are saved on this device and sent once you&apos;re back online.
          </p>
        </div>
      </div>

      {/* Session log */}
      <section>
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-400">This session</h2>
          <span className="text-[12px] tabular-nums text-neutral-500">{admittedCount} admitted</span>
        </div>
        {history.length === 0 ? (
          <p className="border border-white/10 px-5 py-8 text-center text-[13px] text-neutral-500">
            No tickets scanned yet.
          </p>
        ) : (
          <ul className="divide-y divide-white/[0.06] border border-white/10">
            {history.map((item, idx) => {
              const dot =
                item.status === "CHECKED_IN"
                  ? "bg-emerald-400"
                  : item.status === "ERROR"
                    ? "bg-[#E8202A]"
                    : "bg-amber-300";
              return (
                <li
                  key={`${item.code}-${item.scannedAt}-${idx}`}
                  className="flex items-center gap-4 px-5 py-3"
                >
                  <span className={`h-2 w-2 shrink-0 ${dot}`} aria-hidden />
                  <span className="w-40 shrink-0 truncate font-mono text-[12px] text-neutral-300">
                    {displayCode(item.code)}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[13px] text-neutral-400">{item.message}</span>
                  <span className="shrink-0 text-[12px] tabular-nums text-neutral-500">{item.scannedAt}</span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </motion.div>
  );
};

export default ScannerPage;
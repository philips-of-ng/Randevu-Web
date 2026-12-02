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
import { apiClient } from "@/lib/api-client";

interface ScanRecord {
  code: string;
  status: "CHECKED_IN" | "DUPLICATE" | "QUEUED_OFFLINE" | "ERROR";
  message: string;
  scannedAt: string;
}

const OFFLINE_QUEUE_KEY = "randevu_pending_checkins_v1";
const SEEN_CODES_KEY = "randevu_checked_in_codes_v1";

export const ScannerPage: React.FC = () => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanLoopRef = useRef<number | null>(null);

  const [manualCode, setManualCode] = useState("");
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [history, setHistory] = useState<ScanRecord[]>([]);
  const [pendingCount, setPendingCount] = useState<number>(0);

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

  const markCodeSeenLocally = (code: string) => {
    const existing = new Set(readStoredArray(SEEN_CODES_KEY));
    existing.add(code.toUpperCase());
    localStorage.setItem(SEEN_CODES_KEY, JSON.stringify(Array.from(existing)));
  };

  const queueOfflineCheckIn = (code: string) => {
    const queue = readStoredArray(OFFLINE_QUEUE_KEY);
    if (!queue.includes(code)) {
      queue.push(code);
      localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue));
    }
    markCodeSeenLocally(code);
    refreshQueueCount();
  };

  const syncOfflineQueue = useCallback(async () => {
    if (!navigator.onLine) return;
    const queue = readStoredArray(OFFLINE_QUEUE_KEY);
    if (queue.length === 0) return;

    const remaining: string[] = [];
    for (const code of queue) {
      try {
        await apiClient.post("/tickets/check-in", { ticketCode: code });
        markCodeSeenLocally(code);
      } catch {
        remaining.push(code);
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

  const processTicketCode = useCallback(
    async (rawCode: string) => {
      const code = rawCode.trim().toUpperCase();
      if (!code || submitting) return;

      const seenLocally = new Set(readStoredArray(SEEN_CODES_KEY));
      if (seenLocally.has(code)) {
        setHistory((prev) => [
          {
            code,
            status: "DUPLICATE",
            message: "Already checked in on this device.",
            scannedAt: new Date().toLocaleTimeString(),
          },
          ...prev.slice(0, 29),
        ]);
        return;
      }

      if (!navigator.onLine) {
        queueOfflineCheckIn(code);
        setHistory((prev) => [
          {
            code,
            status: "QUEUED_OFFLINE",
            message: "Saved offline. Will sync automatically when online.",
            scannedAt: new Date().toLocaleTimeString(),
          },
          ...prev.slice(0, 29),
        ]);
        return;
      }

      try {
        setSubmitting(true);
        const res = await apiClient.post("/tickets/check-in", {
          ticketCode: code,
        });
        markCodeSeenLocally(code);
        setHistory((prev) => [
          {
            code,
            status: "CHECKED_IN",
            message: res.data?.message || "Pass verified and checked in.",
            scannedAt: new Date().toLocaleTimeString(),
          },
          ...prev.slice(0, 29),
        ]);
      } catch (err: any) {
        const statusCode = err?.response?.status;
        const msg =
          err?.response?.data?.message || "Could not verify ticket code.";

        if (!err?.response) {
          queueOfflineCheckIn(code);
          setHistory((prev) => [
            {
              code,
              status: "QUEUED_OFFLINE",
              message: "Network unreachable. Queued locally for sync.",
              scannedAt: new Date().toLocaleTimeString(),
            },
            ...prev.slice(0, 29),
          ]);
        } else {
          if (statusCode === 409) {
            markCodeSeenLocally(code);
          }
          setHistory((prev) => [
            {
              code,
              status: statusCode === 409 ? "DUPLICATE" : "ERROR",
              message: msg,
              scannedAt: new Date().toLocaleTimeString(),
            },
            ...prev.slice(0, 29),
          ]);
        }
      } finally {
        setSubmitting(false);
      }
    },
    [submitting]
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
                await processTicketCode(value);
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
    if (!manualCode.trim()) return;
    const codeToCheck = manualCode;
    setManualCode("");
    await processTicketCode(codeToCheck);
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
                Manual Pass Check-In
              </h2>
              <p className="mt-1 text-xs text-neutral-400">
                Type or scan a ticket code directly if a guest&apos;s screen is
                cracked or dim.
              </p>
            </div>

            <input
              type="text"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="e.g. RNDV-849201"
              className="w-full rounded-full border border-neutral-800 bg-neutral-900 px-4 py-3 text-xs font-semibold uppercase tracking-wider text-white placeholder-neutral-500 outline-none focus:border-neutral-600"
            />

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
                    <span className="font-semibold text-white">{item.code}</span>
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
import React, { useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { QRCodeCanvas } from "qrcode.react";
import { AlertCircle, Download, ImagePlus, X } from "lucide-react";
import { apiClient } from "@/lib/api-client";
import { prepareFlyer } from "../create/lib/flyer";
import { DEFAULT_CATEGORIES } from "../create/types";

const label = "text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500";
const inputCls =
  "w-full border border-white/10 bg-white/[0.03] px-3.5 py-3 text-[14px] text-white outline-none transition-colors placeholder:text-neutral-600 focus:border-white/40";

/** <input type="datetime-local"> wants local time without a zone. */
const toLocalInput = (v?: string | null) => {
  if (!v) return "";
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const fromLocalInput = (v: string) => (v ? new Date(v) : null);

/* ---------- Shell ---------- */

export const ModalShell: React.FC<{
  title: string;
  onClose: () => void;
  busy?: boolean;
  wide?: boolean;
  children: React.ReactNode;
}> = ({ title, onClose, busy, wide, children }) => (
  <motion.div
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    exit={{ opacity: 0 }}
    className="fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-black/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
    onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}
  >
    <motion.div
      initial={{ y: 24, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 24, opacity: 0 }}
      transition={{ duration: 0.2 }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className={`max-h-[92vh] w-full overflow-y-auto border border-white/10 bg-[#111113] p-6 sm:p-7 ${wide ? "max-w-2xl" : "max-w-md"}`}
    >
      <div className="flex items-start justify-between gap-4">
        <h3 className="font-serif text-3xl leading-none text-white">{title}</h3>
        <button
          type="button"
          aria-label="Close"
          disabled={busy}
          onClick={onClose}
          className="-mr-2 -mt-2 p-2 text-neutral-500 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>
      </div>
      {children}
    </motion.div>
  </motion.div>
);

const ErrorLine: React.FC<{ text: string | null }> = ({ text }) =>
  text ? (
    <p role="alert" className="mt-4 flex items-start gap-2 text-[13px] text-[#ff4d55]">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      {text}
    </p>
  ) : null;

const errMsg = (err: unknown, fallback: string) =>
  err instanceof Error && err.message ? err.message : fallback;

/* ---------- Edit details ---------- */

export const EditEventModal: React.FC<{
  event: any;
  hasSales: boolean;
  onClose: () => void;
  onSaved: () => void;
}> = ({ event, hasSales, onClose, onSaved }) => {
  const initial = useMemo(
    () => ({
      title: String(event?.title || ""),
      eventType: String(event?.eventType || ""),
      description: String(event?.description || ""),
      isVirtual: Boolean(event?.isVirtual),
      venue: String(event?.venue || ""),
      address: String(event?.address || ""),
      city: String(event?.city || ""),
      stateCountry: String(event?.stateCountry || ""),
      start: toLocalInput(event?.startDate),
      end: toLocalInput(event?.endDate),
      salesStart: toLocalInput(event?.ticketSalesStart),
      salesEnd: toLocalInput(event?.ticketSalesEnd),
    }),
    [event],
  );
  const [f, setF] = useState(initial);
  const [flyer, setFlyer] = useState<string | null>(null);
  const [flyerBusy, setFlyerBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setF((p) => ({ ...p, [k]: e.target.value }));

  const onFlyer = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      setFlyerBusy(true);
      setError(null);
      const { dataUrl } = await prepareFlyer(file);
      setFlyer(dataUrl);
    } catch (err) {
      setError(errMsg(err, "That image couldn't be used."));
    } finally {
      setFlyerBusy(false);
    }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (f.title.trim().length < 3) return setError("The title needs at least 3 characters.");
    const start = fromLocalInput(f.start);
    const end = fromLocalInput(f.end);
    if (!start || !end) return setError("Set when the event starts and ends.");
    if (end <= start) return setError("The event has to end after it starts.");
    const salesStart = fromLocalInput(f.salesStart);
    const salesEnd = fromLocalInput(f.salesEnd);
    if (salesStart && salesEnd && salesEnd <= salesStart) return setError("Ticket sales have to close after they open.");
    if (salesEnd && salesEnd > end) return setError("Ticket sales have to close by the time the event ends.");
    if (!f.isVirtual && (f.venue.trim().length < 2 || f.city.trim().length < 2)) {
      return setError("Add the venue name and city.");
    }

    // Send only what changed.
    const body: Record<string, unknown> = {};
    const text = (k: "title" | "eventType" | "description" | "stateCountry") => {
      if (f[k].trim() !== initial[k].trim()) body[k] = f[k].trim();
    };
    text("title");
    text("eventType");
    text("description");
    text("stateCountry");
    if (f.isVirtual !== initial.isVirtual) body.isVirtual = f.isVirtual;
    if (f.isVirtual && !initial.isVirtual) {
      body.venue = "Online event";
      body.address = "Online event";
      body.city = "Online";
    } else if (!f.isVirtual) {
      if (f.venue.trim() !== initial.venue) body.venue = f.venue.trim();
      const addr = f.address.trim() || f.venue.trim();
      if (addr !== initial.address && addr.length >= 3) body.address = addr;
      if (f.city.trim() !== initial.city) body.city = f.city.trim();
    }
    if (f.start !== initial.start) body.startDate = start.toISOString();
    if (f.end !== initial.end) body.endDate = end.toISOString();
    if (salesStart && f.salesStart !== initial.salesStart) body.ticketSalesStart = salesStart.toISOString();
    if (salesEnd && f.salesEnd !== initial.salesEnd) body.ticketSalesEnd = salesEnd.toISOString();
    if (flyer) body.flyerUrl = flyer;

    if (Object.keys(body).length === 0) return onClose();
    try {
      setSaving(true);
      setError(null);
      await apiClient.patch(`/events/${encodeURIComponent(event.id)}`, body);
      onSaved();
    } catch (err) {
      setError(errMsg(err, "Those changes didn't save. Try again."));
    } finally {
      setSaving(false);
    }
  };

  const whereChanged =
    f.venue.trim() !== initial.venue || f.address.trim() !== initial.address || f.city.trim() !== initial.city;
  const datesChanged = f.start !== initial.start || f.end !== initial.end || whereChanged;
  const flyerSrc = flyer || event?.bannerUrl || event?.flyerUrl;

  return (
    <ModalShell title="Edit event" onClose={onClose} busy={saving} wide>
      <form onSubmit={save} className="mt-6 space-y-5">
        <div className="grid gap-5 sm:grid-cols-[140px_1fr]">
          <div>
            <span className={label}>Flyer</span>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={flyerBusy}
              className="group relative mt-2 block aspect-[4/5] w-full overflow-hidden border border-white/10 bg-white/[0.03]"
            >
              {flyerSrc && <img src={flyerSrc} alt="" className="h-full w-full object-cover" />}
              <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black/55 text-[12px] font-bold text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                <ImagePlus className="h-5 w-5" />
                {flyerBusy ? "Preparing…" : "Replace"}
              </span>
            </button>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={onFlyer} />
          </div>
          <div className="space-y-4">
            <label className="block">
              <span className={label}>Title</span>
              <input value={f.title} onChange={set("title")} maxLength={150} className={`mt-2 ${inputCls}`} />
            </label>
            <label className="block">
              <span className={label}>Category</span>
              <select value={f.eventType} onChange={set("eventType")} className={`mt-2 [color-scheme:dark] ${inputCls}`}>
                <option value="">None</option>
                {[...new Set([...DEFAULT_CATEGORIES, ...(f.eventType ? [f.eventType] : [])])].map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <label className="block">
          <span className={label}>Description</span>
          <textarea value={f.description} onChange={set("description")} rows={5} className={`mt-2 resize-y ${inputCls}`} />
        </label>

        <fieldset>
          <legend className={label}>When</legend>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-[12px] text-neutral-400">Starts</span>
              <input type="datetime-local" value={f.start} onChange={set("start")} className={`mt-1 [color-scheme:dark] ${inputCls}`} />
            </label>
            <label className="block">
              <span className="text-[12px] text-neutral-400">Ends</span>
              <input type="datetime-local" value={f.end} onChange={set("end")} className={`mt-1 [color-scheme:dark] ${inputCls}`} />
            </label>
          </div>
          {datesChanged && hasSales && (
            <p className="mt-2 text-[12px] text-amber-300">
              Ticket holders will be emailed about date, time or location changes.
            </p>
          )}
        </fieldset>

        <fieldset>
          <div className="flex items-center justify-between">
            <legend className={label}>Where</legend>
            <label className="inline-flex cursor-pointer items-center gap-2 text-[12px] text-neutral-300">
              <input
                type="checkbox"
                checked={f.isVirtual}
                onChange={(e) => setF((p) => ({ ...p, isVirtual: e.target.checked }))}
                className="accent-[#E8202A]"
              />
              Online event
            </label>
          </div>
          {!f.isVirtual && (
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              <input value={f.venue} onChange={set("venue")} placeholder="Venue name" aria-label="Venue name" className={inputCls} />
              <input value={f.address} onChange={set("address")} placeholder="Street address" aria-label="Street address" className={inputCls} />
              <input value={f.city} onChange={set("city")} placeholder="City" aria-label="City" className={inputCls} />
              <input value={f.stateCountry} onChange={set("stateCountry")} placeholder="State / country" aria-label="State or country" className={inputCls} />
            </div>
          )}
        </fieldset>

        <fieldset>
          <legend className={label}>Ticket sales</legend>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-[12px] text-neutral-400">Open</span>
              <input type="datetime-local" value={f.salesStart} onChange={set("salesStart")} className={`mt-1 [color-scheme:dark] ${inputCls}`} />
            </label>
            <label className="block">
              <span className="text-[12px] text-neutral-400">Close</span>
              <input type="datetime-local" value={f.salesEnd} onChange={set("salesEnd")} className={`mt-1 [color-scheme:dark] ${inputCls}`} />
            </label>
          </div>
          <p className="mt-2 text-[12px] text-neutral-500">Each ticket type keeps its own dates inside this window.</p>
        </fieldset>

        <ErrorLine text={error} />

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} disabled={saving} className="px-4 py-3 text-[13px] font-bold text-neutral-400 hover:text-white">
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || flyerBusy}
            className="bg-[#E8202A] px-5 py-3 text-[13px] font-bold text-white transition-colors hover:bg-[#ff2f39] disabled:opacity-60"
          >
            {saving ? "Saving…" : "Save changes"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

/* ---------- Confirm (unpublish, delete, cancel) ---------- */

export const ConfirmModal: React.FC<{
  title: string;
  body: React.ReactNode;
  confirmLabel: string;
  /** If set, the organizer must type this word before confirming. */
  typeToConfirm?: string;
  danger?: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}> = ({ title, body, confirmLabel, typeToConfirm, danger, onClose, onConfirm }) => {
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ready = !typeToConfirm || typed.trim().toUpperCase() === typeToConfirm.toUpperCase();

  const go = async () => {
    try {
      setBusy(true);
      setError(null);
      await onConfirm();
    } catch (err) {
      setError(errMsg(err, "That didn't work. Try again."));
      setBusy(false);
    }
  };

  return (
    <ModalShell title={title} onClose={onClose} busy={busy}>
      <div className="mt-4 space-y-3 text-[14px] leading-relaxed text-neutral-300">{body}</div>
      {typeToConfirm && (
        <label className="mt-5 block">
          <span className={label}>Type {typeToConfirm} to confirm</span>
          <input autoFocus value={typed} onChange={(e) => setTyped(e.target.value)} className={`mt-2 ${inputCls}`} />
        </label>
      )}
      <ErrorLine text={error} />
      <div className="mt-7 flex justify-end gap-2">
        <button type="button" onClick={onClose} disabled={busy} className="px-4 py-3 text-[13px] font-bold text-neutral-400 hover:text-white">
          Keep it
        </button>
        <button
          type="button"
          onClick={go}
          disabled={busy || !ready}
          className={`px-5 py-3 text-[13px] font-bold transition-colors disabled:opacity-40 ${
            danger ? "bg-[#E8202A] text-white hover:bg-[#ff2f39]" : "bg-white text-black hover:bg-[#E8202A] hover:text-white"
          }`}
        >
          {busy ? "Working…" : confirmLabel}
        </button>
      </div>
    </ModalShell>
  );
};

/* ---------- Poster QR ---------- */

/** Draws a printable poster: title, date and a QR code that opens the event page. */
function drawPoster(qr: HTMLCanvasElement, title: string, when: string, url: string): string {
  const W = 1200;
  const H = 1600;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#f4efe6";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#E8202A";
  ctx.fillRect(0, 0, W, 18);

  ctx.fillStyle = "#0b0b0c";
  ctx.font = "bold 30px Manrope, Arial, sans-serif";
  ctx.fillText("RANDÉVU.", 90, 120);

  // Title, wrapped to three lines at most.
  ctx.font = "88px Karma, Georgia, serif";
  const words = title.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (ctx.measureText(next).width > W - 180 && line) {
      lines.push(line);
      line = w;
    } else line = next;
  }
  if (line) lines.push(line);
  const shown = lines.slice(0, 3);
  if (lines.length > 3) shown[2] = `${shown[2].replace(/\s+\S*$/, "")}…`;
  shown.forEach((l, i) => ctx.fillText(l, 90, 260 + i * 100));

  const afterTitle = 260 + shown.length * 100;
  ctx.font = "bold 34px Manrope, Arial, sans-serif";
  ctx.fillStyle = "#E8202A";
  ctx.fillText(when.toUpperCase(), 90, afterTitle + 10);

  const size = 760;
  const qx = (W - size) / 2;
  const qy = H - size - 260;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(qx - 30, qy - 30, size + 60, size + 60);
  ctx.drawImage(qr, qx, qy, size, size);

  ctx.fillStyle = "#0b0b0c";
  ctx.textAlign = "center";
  ctx.font = "bold 44px Manrope, Arial, sans-serif";
  ctx.fillText("Scan for tickets", W / 2, H - 150);
  ctx.font = "26px Manrope, Arial, sans-serif";
  ctx.fillStyle = "#555";
  ctx.fillText(url.replace(/^https?:\/\//, ""), W / 2, H - 100);
  return c.toDataURL("image/png");
}

export const PosterQrModal: React.FC<{ eventId: string; title: string; when: string; onClose: () => void }> = ({
  eventId,
  title,
  when,
  onClose,
}) => {
  const url = `${window.location.origin}/events/${eventId}`;
  const qrRef = useRef<HTMLCanvasElement>(null);
  const slug = title.replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-").toLowerCase() || "event";

  const download = (kind: "poster" | "qr") => {
    const qr = qrRef.current;
    if (!qr) return;
    const href = kind === "poster" ? drawPoster(qr, title, when, url) : qr.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = href;
    a.download = `${slug}-${kind}.png`;
    a.click();
  };

  return (
    <ModalShell title="QR code & poster" onClose={onClose}>
      <p className="mt-3 text-[13px] leading-relaxed text-neutral-400">
        Anyone who scans this lands on your event page, ready to buy. Print the poster for the venue, or post the code on
        social.
      </p>
      <div className="mt-6 flex justify-center bg-white p-5">
        <QRCodeCanvas ref={qrRef} value={url} size={1024} level="M" marginSize={2} style={{ width: 220, height: 220 }} />
      </div>
      <p className="mt-3 break-all text-center font-mono text-[11px] text-neutral-500">{url}</p>
      <div className="mt-6 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => download("qr")}
          className="inline-flex items-center justify-center gap-2 border border-white/15 px-4 py-3 text-[13px] font-bold text-white hover:border-white/40"
        >
          <Download className="h-4 w-4" /> QR only
        </button>
        <button
          type="button"
          onClick={() => download("poster")}
          className="inline-flex items-center justify-center gap-2 bg-[#E8202A] px-4 py-3 text-[13px] font-bold text-white hover:bg-[#ff2f39]"
        >
          <Download className="h-4 w-4" /> Poster
        </button>
      </div>
    </ModalShell>
  );
};

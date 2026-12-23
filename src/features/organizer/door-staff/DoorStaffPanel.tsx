import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Copy,
  KeyRound,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { buildGateLink } from "@/lib/gate-session";
import {
  DoorStaffMember,
  RevealedPin,
  generateAccessPin,
  isValidAccessPin,
  listDoorStaff,
  removeDoorStaff,
  saveDoorStaff,
} from "./doorStaffApi";

interface Props {
  eventId: string;
  eventTitle?: string;
  /** PINs set elsewhere (e.g. the create-event wizard) that still need sharing. */
  initialReveals?: RevealedPin[];
  /** e.g. staff from the wizard that couldn't be added. */
  initialError?: string;
  /** Cancelled events can't be scanned, so adding staff is pointless. */
  disabled?: boolean;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const DoorStaffPanel: React.FC<Props> = ({
  eventId,
  eventTitle,
  initialReveals = [],
  initialError,
  disabled = false,
}) => {
  const [staff, setStaff] = useState<DoorStaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(initialError || null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [email, setEmail] = useState("");
  const [pin, setPin] = useState(generateAccessPin);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [reveals, setReveals] = useState<RevealedPin[]>(initialReveals);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const gateLink = buildGateLink(eventId);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setStaff(await listDoorStaff(eventId));
    } catch (err: any) {
      setError(err?.message || "Could not load door staff.");
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    load();
  }, [load]);

  const reveal = (entry: RevealedPin) =>
    setReveals((prev) => [entry, ...prev.filter((r) => r.email !== entry.email)]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim().toLowerCase();
    if (!EMAIL_REGEX.test(trimmed)) {
      setFormError("Enter the staff member's email address.");
      return;
    }
    if (!isValidAccessPin(pin)) {
      setFormError("The PIN must be exactly 6 digits.");
      return;
    }
    try {
      setSaving(true);
      setFormError(null);
      await saveDoorStaff(eventId, trimmed, pin);
      reveal({ email: trimmed, pin });
      setEmail("");
      setPin(generateAccessPin());
      setShowForm(false);
      await load();
    } catch (err: any) {
      // 409: email belongs to an attendee/organizer account, or PIN already in use
      setFormError(err?.message || "Could not add this staff member.");
    } finally {
      setSaving(false);
    }
  };

  const handleResetPin = async (member: DoorStaffMember) => {
    if (!window.confirm(`Give ${member.email} a new PIN? Their old PIN stops working.`)) return;
    // Retry a couple of times in the unlikely case the random PIN is taken (409).
    for (let attempt = 0; attempt < 3; attempt++) {
      const newPin = generateAccessPin();
      try {
        setBusyId(member.userId);
        setError(null);
        await saveDoorStaff(eventId, member.email, newPin);
        reveal({ email: member.email, pin: newPin });
        return;
      } catch (err: any) {
        const pinTaken = err?.response?.status === 409 && /PIN/i.test(err?.message || "");
        if (!pinTaken || attempt === 2) {
          setError(err?.message || "Could not reset the PIN.");
          return;
        }
      } finally {
        setBusyId(null);
      }
    }
  };

  const handleRemove = async (member: DoorStaffMember) => {
    if (!window.confirm(`Remove ${member.email}? They won't be able to scan tickets for this event.`)) return;
    try {
      setBusyId(member.userId);
      setError(null);
      await removeDoorStaff(eventId, member.userId);
      setReveals((prev) => prev.filter((r) => r.email !== member.email));
      await load();
    } catch (err: any) {
      setError(err?.message || "Could not remove this staff member.");
    } finally {
      setBusyId(null);
    }
  };

  const copyDetails = (entry: RevealedPin) => {
    const text = [
      `Door check-in${eventTitle ? ` for ${eventTitle}` : ""}`,
      `Open: ${gateLink}`,
      `Your PIN: ${entry.pin}`,
    ].join("\n");
    navigator.clipboard.writeText(text);
    setCopiedKey(entry.email);
    setTimeout(() => setCopiedKey((k) => (k === entry.email ? null : k)), 2000);
  };

  const labelCls = "text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500";
  const ghostBtn =
    "inline-flex items-center gap-2 border border-white/15 px-4 py-2.5 text-[13px] font-bold text-white transition-colors hover:border-white/40 disabled:opacity-50";

  return (
    <section>
      <div className="mb-4 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className={labelCls}>At the door</p>
          <h2 className="mt-1 font-serif text-3xl leading-none text-white">Door staff</h2>
          <p className="mt-3 max-w-xl text-[13px] leading-relaxed text-neutral-400">
            Staff open the door link and sign in with their own 6-digit PIN to scan tickets for
            this event only. Nothing is emailed: send them the link and PIN yourself.
          </p>
        </div>
        {!disabled && !showForm && (
          <button
            type="button"
            onClick={() => {
              setShowForm(true);
              setFormError(null);
            }}
            className={`${ghostBtn} shrink-0`}
          >
            <Plus className="h-4 w-4" /> Add staff
          </button>
        )}
      </div>

      <div className="space-y-3">
        {disabled && (
          <p className="border border-white/10 px-4 py-3 text-[13px] text-neutral-400">
            This event was cancelled, so its tickets can't be checked in.
          </p>
        )}

        {/* PINs to share now: they can't be shown again later */}
        {reveals.map((entry) => (
          <div
            key={entry.email}
            className="flex flex-col gap-4 bg-[#f4efe6] p-5 text-black sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#E8202A]">
                Share now · shown once
              </p>
              <p className="mt-1 truncate text-[13px] font-semibold text-black/70">{entry.email}</p>
              <p className="mt-1 font-mono text-3xl font-bold tracking-[0.3em]">{entry.pin}</p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => copyDetails(entry)}
                className="inline-flex items-center gap-2 bg-black px-4 py-2.5 text-[13px] font-bold text-white transition-colors hover:bg-[#E8202A]"
              >
                {copiedKey === entry.email ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
                {copiedKey === entry.email ? "Copied" : "Copy link + PIN"}
              </button>
              <button
                type="button"
                aria-label="Dismiss"
                onClick={() => setReveals((prev) => prev.filter((r) => r.email !== entry.email))}
                className="p-2 text-black/50 hover:text-black"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}

        {showForm && (
          <form onSubmit={handleAdd} className="space-y-4 border border-white/10 p-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto]">
              <label className="block">
                <span className={labelCls}>Email</span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder="staff@example.com"
                  autoFocus
                  className="mt-2 w-full border border-white/10 bg-white/[0.03] px-3.5 py-3 text-[14px] text-white outline-none placeholder:text-neutral-600 focus:border-white/40"
                />
              </label>
              <div>
                <span className={labelCls}>PIN</span>
                <div className="mt-2 flex items-center gap-2">
                  <div className="relative">
                    <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
                    <input
                      type="text"
                      inputMode="numeric"
                      value={pin}
                      onChange={(e) => {
                        setPin(e.target.value.replace(/\D/g, "").slice(0, 6));
                        if (formError) setFormError(null);
                      }}
                      aria-label="6-digit PIN"
                      className="w-36 border border-white/10 bg-white/[0.03] py-3 pl-9 pr-3 font-mono text-[14px] font-bold tracking-[0.25em] text-white outline-none focus:border-white/40"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setPin(generateAccessPin())}
                    title="Generate a new PIN"
                    aria-label="Generate a new PIN"
                    className="border border-white/10 p-3 text-neutral-400 hover:border-white/40 hover:text-white"
                  >
                    <RefreshCw className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
            <p className="text-[12px] text-neutral-500">
              Use an email that isn&apos;t already an attendee or organizer account. Each staff
              member needs a different PIN.
            </p>
            {formError && <p className="text-[13px] font-medium text-[#ff4d55]">{formError}</p>}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2.5 text-[13px] font-bold text-neutral-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="bg-[#E8202A] px-5 py-2.5 text-[13px] font-bold text-white transition-colors hover:bg-[#ff2f39] disabled:opacity-50"
              >
                {saving ? "Saving…" : "Add staff"}
              </button>
            </div>
          </form>
        )}

        {error && <p className="text-[13px] font-medium text-[#ff4d55]">{error}</p>}

        {loading ? (
          <div className="h-14 animate-pulse border border-white/10 bg-white/[0.02]" />
        ) : staff.length === 0 ? (
          <p className="border border-dashed border-white/10 px-5 py-8 text-center text-[13px] text-neutral-500">
            No door staff yet. You can always scan tickets yourself from the scanner.
          </p>
        ) : (
          <ul className="divide-y divide-white/[0.06] border border-white/10">
            {staff.map((member) => (
              <li
                key={member.id}
                className="flex flex-col gap-2 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <Users className="h-4 w-4 shrink-0 text-neutral-500" />
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-semibold text-white">{member.email}</p>
                    {member.fullName && member.fullName !== member.email && (
                      <p className="truncate text-[12px] text-neutral-500">{member.fullName}</p>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {!disabled && (
                    <button
                      type="button"
                      disabled={busyId === member.userId}
                      onClick={() => handleResetPin(member)}
                      className="px-3 py-2 text-[12px] font-bold text-neutral-300 hover:text-white disabled:opacity-50"
                    >
                      Reset PIN
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busyId === member.userId}
                    onClick={() => handleRemove(member)}
                    aria-label={`Remove ${member.email}`}
                    className="p-2 text-neutral-500 hover:text-[#ff4d55] disabled:opacity-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        <p className="flex items-start gap-2 pt-1 text-[12px] leading-relaxed text-neutral-500">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-neutral-600" />
          <span>
            5 wrong PINs from one network lock door sign-in for this event for 15 minutes. Staff on
            the same venue Wi-Fi share that limit, so check they have the right PIN before doors open.
          </span>
        </p>
      </div>
    </section>
  );
};

export default DoorStaffPanel;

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

  return (
    <div className="rounded-3xl border border-neutral-800/80 bg-neutral-900/40 p-6 backdrop-blur-md space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 font-serif text-lg font-normal tracking-tight text-white">
            <Users className="h-4 w-4 text-amber-400" /> Door Staff
          </h2>
          <p className="mt-1 max-w-xl text-xs text-neutral-400">
            Staff open the door link and sign in with their own 6-digit PIN to
            scan tickets for this event only. No email is sent: share the link
            and PIN with them yourself.
          </p>
        </div>
        {!disabled && !showForm && (
          <button
            type="button"
            onClick={() => {
              setShowForm(true);
              setFormError(null);
            }}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-black hover:bg-neutral-200 transition-colors cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" /> Add Staff
          </button>
        )}
      </div>

      {disabled && (
        <p className="rounded-2xl border border-neutral-800 bg-neutral-950/60 px-4 py-3 text-xs text-neutral-400">
          This event was cancelled, so its tickets can't be checked in.
        </p>
      )}

      {/* PINs to share now: they can't be shown again later */}
      {reveals.length > 0 && (
        <div className="space-y-2">
          {reveals.map((entry) => (
            <div
              key={entry.email}
              className="flex flex-col gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 space-y-0.5">
                <p className="text-xs font-semibold text-emerald-300">
                  Share now: this PIN won&apos;t be shown again
                </p>
                <p className="truncate text-xs text-neutral-300">{entry.email}</p>
                <p className="font-mono text-lg font-bold tracking-[0.3em] text-white">{entry.pin}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => copyDetails(entry)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-neutral-700 bg-neutral-900 px-3.5 py-2 text-xs font-semibold text-neutral-200 hover:text-white cursor-pointer"
                >
                  {copiedKey === entry.email ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedKey === entry.email ? "Copied" : "Copy link + PIN"}</span>
                </button>
                <button
                  type="button"
                  aria-label="Dismiss"
                  onClick={() => setReveals((prev) => prev.filter((r) => r.email !== entry.email))}
                  className="rounded-full p-2 text-neutral-500 hover:bg-neutral-800 hover:text-white cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleAdd}
          className="space-y-3 rounded-2xl border border-neutral-800 bg-neutral-950 p-4"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto]">
            <input
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (formError) setFormError(null);
              }}
              placeholder="Staff member's email"
              autoFocus
              className="w-full rounded-full border border-neutral-800 bg-neutral-900 px-4 py-2.5 text-xs text-white outline-none focus:border-neutral-600"
            />
            <div className="flex items-center gap-2">
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-500" />
                <input
                  type="text"
                  inputMode="numeric"
                  value={pin}
                  onChange={(e) => {
                    setPin(e.target.value.replace(/\D/g, "").slice(0, 6));
                    if (formError) setFormError(null);
                  }}
                  aria-label="6-digit PIN"
                  className="w-32 rounded-full border border-neutral-800 bg-neutral-900 py-2.5 pl-8 pr-3 font-mono text-xs font-bold tracking-[0.2em] text-white outline-none focus:border-neutral-600"
                />
              </div>
              <button
                type="button"
                onClick={() => setPin(generateAccessPin())}
                title="Generate a new PIN"
                className="rounded-full border border-neutral-800 p-2.5 text-neutral-400 hover:text-white cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
          <p className="text-[11px] text-neutral-500">
            Use an email that isn&apos;t already an attendee or organizer account.
            Each staff member needs a different PIN.
          </p>
          {formError && <p className="text-xs font-medium text-rose-400">{formError}</p>}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-full px-3.5 py-1.5 text-xs font-semibold text-neutral-400 hover:text-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-full bg-white px-4 py-1.5 text-xs font-bold text-black hover:bg-neutral-200 disabled:opacity-50 cursor-pointer"
            >
              {saving ? "Saving..." : "Add Staff"}
            </button>
          </div>
        </form>
      )}

      {error && <p className="text-xs font-medium text-rose-400">{error}</p>}

      {loading ? (
        <p className="text-xs text-neutral-500">Loading door staff...</p>
      ) : staff.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-neutral-800 p-4 text-center text-xs text-neutral-500">
          No door staff yet. You can always scan tickets yourself from the scanner.
        </p>
      ) : (
        <div className="divide-y divide-neutral-800/60 rounded-2xl border border-neutral-800">
          {staff.map((member) => (
            <div
              key={member.id}
              className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-white">{member.email}</p>
                {member.fullName && member.fullName !== member.email && (
                  <p className="truncate text-[11px] text-neutral-500">{member.fullName}</p>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {!disabled && (
                  <button
                    type="button"
                    disabled={busyId === member.userId}
                    onClick={() => handleResetPin(member)}
                    className="rounded-full border border-neutral-800 px-3 py-1.5 text-[11px] font-semibold text-neutral-300 hover:text-white disabled:opacity-50 cursor-pointer"
                  >
                    Reset PIN
                  </button>
                )}
                <button
                  type="button"
                  disabled={busyId === member.userId}
                  onClick={() => handleRemove(member)}
                  aria-label={`Remove ${member.email}`}
                  className="rounded-full p-2 text-neutral-500 hover:bg-rose-950/40 hover:text-rose-400 disabled:opacity-50 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <p className="flex items-start gap-2 text-[11px] text-neutral-500">
        <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500/80" />
        <span>
          5 wrong PINs from one network lock door sign-in for this event for 15
          minutes. Staff on the same venue Wi-Fi share that limit, so make sure
          they have the right PIN before the doors open.
        </span>
      </p>
    </div>
  );
};

export default DoorStaffPanel;

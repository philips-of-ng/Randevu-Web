import React, { useState } from "react";
import { motion } from "framer-motion";
import { KeyRound, Plus, RefreshCw, ScanLine, Trash2, UserRound } from "lucide-react";
import type { CollaboratorItem, CreateEventFormData } from "../types";
import { newId } from "../lib/draft";
import { generateAccessPin, isValidAccessPin } from "@/features/organizer/door-staff/doorStaffApi";
import { Field, Section, TextInput, stepMotion } from "./FormKit";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface Props {
  form: CreateEventFormData;
  update: (fields: Partial<CreateEventFormData>) => void;
}

export const DoorStaffStep: React.FC<Props> = ({ form, update }) => {
  const [email, setEmail] = useState("");
  const [pin, setPin] = useState(generateAccessPin);
  const [error, setError] = useState<string | null>(null);
  const staff = form.collaborators;
  // PINs aren't kept in the saved draft, so restored entries need a new one.
  const missingPins = staff.filter((c) => !c.accessPin);

  const add = () => {
    const id = email.trim().toLowerCase();
    if (!EMAIL_REGEX.test(id)) return setError("Enter the door staff member's email address.");
    if (!isValidAccessPin(pin)) return setError("The PIN must be exactly 6 digits.");
    if (staff.some((c) => c.username === id)) return setError("This person is already on the list.");
    if (staff.some((c) => c.accessPin === pin)) return setError("Each person needs a different PIN.");
    const member: CollaboratorItem = { id: newId("staff"), username: id, role: "SCANNER", accessPin: pin };
    update({ collaborators: [...staff, member] });
    setEmail("");
    setPin(generateAccessPin());
    setError(null);
  };

  const regenerate = (id: string) => {
    const used = new Set(staff.map((c) => c.accessPin));
    let next = generateAccessPin();
    while (used.has(next)) next = generateAccessPin();
    update({ collaborators: staff.map((c) => (c.id === id ? { ...c, accessPin: next } : c)) });
  };

  return (
    <motion.div {...stepMotion} className="space-y-5">
      <Section
        title="Door staff"
        description="Optional. People who scan tickets at the entrance. They sign in with your event's door link and their own 6-digit PIN, so no account setup is needed. You can also add or remove them later from the event page."
        icon={<ScanLine className="h-4 w-4" />}
      >
        <div className="grid gap-3 sm:grid-cols-[1fr_150px_auto] sm:items-end">
          <Field label="Email">
            <TextInput
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  add();
                }
              }}
              placeholder="door@yourteam.com"
              error={error ?? undefined}
            />
          </Field>
          <Field label="Door PIN">
            <div className="relative">
              <TextInput
                inputMode="numeric"
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value.replace(/\D/g, "").slice(0, 6));
                  setError(null);
                }}
                aria-label="6-digit door PIN"
                className="pr-9 font-mono tracking-[0.25em]"
              />
              <button
                type="button"
                title="New PIN"
                aria-label="Generate a new PIN"
                onClick={() => setPin(generateAccessPin())}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-neutral-500 hover:text-white cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </div>
          </Field>
          <button
            type="button"
            onClick={add}
            className="inline-flex h-[42px] items-center justify-center gap-1.5 rounded-xl bg-white px-4 text-sm font-medium text-black hover:bg-neutral-200 cursor-pointer"
          >
            <Plus className="h-4 w-4" /> Add
          </button>
        </div>
        {error && <p role="alert" className="-mt-2 text-xs text-rose-400">{error}</p>}
        <p className="text-xs text-neutral-500">
          Use an email that isn&apos;t already an attendee or organizer account. You&apos;ll see every PIN once more after
          publishing so you can share it.
        </p>

        {staff.length === 0 ? (
          <div className="rounded-xl border border-dashed border-neutral-800 px-4 py-8 text-center text-xs text-neutral-500">
            No door staff yet. You can skip this and add them later.
          </div>
        ) : (
          <ul className="divide-y divide-neutral-900 rounded-xl border border-neutral-800">
            {staff.map((c) => (
              <li key={c.id} className="flex items-center gap-3 px-4 py-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-neutral-900 text-neutral-400">
                  <UserRound className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-white">{c.username}</p>
                  <p className="flex items-center gap-1 text-xs text-neutral-500">
                    <KeyRound className="h-3 w-3" />
                    {c.accessPin ? <span className="font-mono tracking-[0.2em] text-neutral-300">{c.accessPin}</span> : <span className="text-amber-300">Needs a new PIN</span>}
                  </p>
                </div>
                <button type="button" title="New PIN" aria-label={`New PIN for ${c.username}`} onClick={() => regenerate(c.id)} className="rounded-lg p-2 text-neutral-500 hover:bg-neutral-900 hover:text-white cursor-pointer">
                  <RefreshCw className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  title="Remove"
                  aria-label={`Remove ${c.username}`}
                  onClick={() => update({ collaborators: staff.filter((x) => x.id !== c.id) })}
                  className="rounded-lg p-2 text-neutral-500 hover:bg-rose-500/10 hover:text-rose-300 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
        {missingPins.length > 0 && (
          <p className="text-xs text-amber-300">
            PINs aren&apos;t saved with drafts. Give {missingPins.length === 1 ? "this person" : "these people"} a new PIN, or
            they&apos;ll be skipped when you publish.
          </p>
        )}
      </Section>
    </motion.div>
  );
};

export default DoorStaffStep;

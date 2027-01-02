import type { CreateEventFormData, TicketTierDraft } from "../types";

const KEY_PREFIX = "randevu_event_draft_v2";
const keyFor = (userId?: string) => `${KEY_PREFIX}:${userId || "anon"}`;

let tierSeq = 0;
export const newId = (prefix = "t") => `${prefix}_${Date.now().toString(36)}_${(tierSeq++).toString(36)}`;

export function newTier(overrides: Partial<TicketTierDraft> = {}): TicketTierDraft {
  return {
    id: newId("tier"),
    name: "General Admission",
    description: "",
    price: "",
    isFree: false,
    quantity: "100",
    maxPerOrder: "5",
    benefits: [],
    customWindow: false,
    salesStartDate: "",
    salesStartTime: "",
    salesEndDate: "",
    salesEndTime: "",
    ...overrides,
  };
}

export function emptyForm(): CreateEventFormData {
  return {
    title: "",
    description: "",
    eventType: "",
    flyerUrl: null,
    scheduleType: "one-time",
    startDate: "",
    startTime: "",
    endDate: "",
    endTime: "",
    isVirtual: false,
    venueName: "",
    streetAddress: "",
    city: "",
    stateCountry: "",
    salesStartMode: "on-publish",
    salesStartDate: "",
    salesStartTime: "",
    salesEndMode: "event-start",
    salesEndDate: "",
    salesEndTime: "",
    tiers: [newTier()],
    collaborators: [],
    notifyPastBuyers: false,
  };
}

interface StoredDraft {
  savedAt: number;
  form: CreateEventFormData;
}

export function loadDraft(userId?: string): StoredDraft | null {
  try {
    const raw = localStorage.getItem(keyFor(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredDraft;
    if (!parsed?.form || typeof parsed.savedAt !== "number") return null;
    // Merge over defaults so drafts from older shapes still load.
    const base = emptyForm();
    const form = { ...base, ...parsed.form };
    form.tiers = Array.isArray(form.tiers) && form.tiers.length ? form.tiers.map((t) => ({ ...newTier(), ...t })) : base.tiers;
    form.collaborators = Array.isArray(form.collaborators) ? form.collaborators : [];
    return { savedAt: parsed.savedAt, form };
  } catch {
    return null;
  }
}

/** Returns false if storage is full or unavailable. Door PINs are never written to storage. */
export function saveDraft(userId: string | undefined, form: CreateEventFormData): boolean {
  const safe: CreateEventFormData = {
    ...form,
    collaborators: form.collaborators.map(({ accessPin: _pin, ...c }) => c),
  };
  try {
    localStorage.setItem(keyFor(userId), JSON.stringify({ savedAt: Date.now(), form: safe }));
    return true;
  } catch {
    // Most likely the flyer pushed us over quota; keep everything else.
    try {
      localStorage.setItem(keyFor(userId), JSON.stringify({ savedAt: Date.now(), form: { ...safe, flyerUrl: null } }));
    } catch {
      /* ignore */
    }
    return false;
  }
}

export function clearDraft(userId?: string) {
  try {
    localStorage.removeItem(keyFor(userId));
  } catch {
    /* ignore */
  }
}

export function isFormDirty(form: CreateEventFormData): boolean {
  const base = emptyForm();
  const strip = (f: CreateEventFormData) => JSON.stringify({ ...f, tiers: f.tiers.map(({ id: _id, ...t }) => t) });
  return strip(form) !== strip(base);
}

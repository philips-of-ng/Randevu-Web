export type StepId = "details" | "schedule" | "tickets" | "team" | "review";

export const DEFAULT_CATEGORIES = [
  "Nightlife",
  "Party",
  "Concert",
  "Festival",
  "Carnival",
  "Conference",
  "Workshop",
  "Wellness",
  "Travel & outdoor",
  "Food & drink",
] as const;

export type EventCategory = (typeof DEFAULT_CATEGORIES)[number] | (string & {});

export interface CollaboratorItem {
  id: string;
  /** Door staff email (lowercased). */
  username: string;
  role: "SCANNER";
  /** 6-digit door PIN, sent to POST /organizer/scanners after the event is created. Never stored in the draft. */
  accessPin?: string;
}

/** When ticket sales open for the whole event. */
export type SalesStartMode = "on-publish" | "scheduled";
/** When ticket sales close for the whole event. */
export type SalesEndMode = "event-start" | "event-end" | "scheduled";

export interface TicketTierDraft {
  id: string;
  name: string;
  description: string;
  /** Dollars, as typed. */
  price: string;
  isFree: boolean;
  quantity: string;
  maxPerOrder: string;
  benefits: string[];
  /** Optional per-tier window inside the event's sales window (e.g. early bird). */
  customWindow: boolean;
  salesStartDate: string;
  salesStartTime: string;
  salesEndDate: string;
  salesEndTime: string;
  /** A lower starting price that ends after some tickets sell, or on a date. */
  earlyBird?: boolean;
  earlyBirdPrice?: string;
  earlyBirdEnd?: "sold" | "date";
  earlyBirdCount?: string;
  earlyBirdDate?: string;
  earlyBirdTime?: string;
}

export interface CreateEventFormData {
  // Details
  title: string;
  description: string;
  eventType: EventCategory | "";
  flyerUrl: string | null;

  // Date & venue (all local to the organizer's time zone)
  scheduleType: "one-time" | "recurring";
  startDate: string; // yyyy-mm-dd
  startTime: string; // HH:mm
  endDate: string;
  endTime: string;
  isVirtual: boolean;
  venueName: string;
  streetAddress: string;
  city: string;
  stateCountry: string;

  // Ticket sales window
  salesStartMode: SalesStartMode;
  salesStartDate: string;
  salesStartTime: string;
  salesEndMode: SalesEndMode;
  salesEndDate: string;
  salesEndTime: string;

  tiers: TicketTierDraft[];

  // Door staff
  collaborators: CollaboratorItem[];

  /** Email this party to past buyers who asked for this host's updates (optional on old drafts). */
  notifyPastBuyers?: boolean;
}

export type FieldErrors = Partial<Record<string, string>>;

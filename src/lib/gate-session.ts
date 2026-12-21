/**
 * Gate staff sign in with an event ID + 6-digit PIN (POST /tickets/scanner/login).
 * That login is tied to one event, which we keep here so the scanner can lock to it.
 */
const GATE_EVENT_KEY = "randevu_gate_event_v1";

export const getGateEventId = (): string | null => {
  try {
    return localStorage.getItem(GATE_EVENT_KEY) || null;
  } catch {
    return null;
  }
};

export const setGateEventId = (eventId: string) => {
  localStorage.setItem(GATE_EVENT_KEY, eventId);
};

export const clearGateEventId = () => {
  localStorage.removeItem(GATE_EVENT_KEY);
};

/** Absolute link an organizer shares with door staff. */
export const buildGateLink = (eventId: string) => {
  const base = (import.meta.env.BASE_URL || "/").replace(/\/+$/, "");
  return `${window.location.origin}${base}/gate?event=${encodeURIComponent(eventId)}`;
};

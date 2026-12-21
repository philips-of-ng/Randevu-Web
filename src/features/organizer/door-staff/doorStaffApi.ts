import { apiClient } from "@/lib/api-client";

/**
 * Door staff ("scanners") for an event. Each one signs in at the gate link with
 * a 6-digit PIN. PINs are hashed server-side, so they can only be shown at the
 * moment they're set.
 */
export interface DoorStaffMember {
  /** Assignment id */
  id: string;
  eventId: string;
  /** The staff member's user id (used to remove them) */
  userId: string;
  email: string;
  fullName?: string;
  createdAt?: string;
}

/** A PIN that was just set and must be shared now; it can't be read back later. */
export interface RevealedPin {
  email: string;
  pin: string;
}

export const generateAccessPin = (): string => {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return String(buf[0] % 1_000_000).padStart(6, "0");
};

export const isValidAccessPin = (pin: string) => /^\d{6}$/.test(pin);

/**
 * Adds a staff member, or updates their PIN if the email is already on this
 * event (the API upserts). 409s carry a message to show as-is: the email is an
 * attendee/organizer account, or another staff member has this PIN.
 */
export async function saveDoorStaff(
  eventId: string,
  userEmail: string,
  accessPin: string
): Promise<void> {
  await apiClient.post("/organizer/scanners", {
    eventId,
    userEmail: userEmail.trim().toLowerCase(),
    accessPin,
  });
}

export async function listDoorStaff(eventId: string): Promise<DoorStaffMember[]> {
  const res = await apiClient.get(
    `/organizer/events/${encodeURIComponent(eventId)}/scanners`
  );
  const raw = res.data?.data ?? res.data;
  const list: any[] = Array.isArray(raw) ? raw : raw?.scanners || [];
  return list.map((a) => ({
    id: String(a.id),
    eventId: String(a.eventId),
    userId: String(a.userId || a.user?.id),
    email: String(a.user?.email || ""),
    fullName: a.user?.fullName || undefined,
    createdAt: a.createdAt,
  }));
}

/** Takes effect immediately: their next scan is refused. */
export async function removeDoorStaff(eventId: string, userId: string): Promise<void> {
  await apiClient.delete(
    `/organizer/events/${encodeURIComponent(eventId)}/scanners/${encodeURIComponent(userId)}`
  );
}

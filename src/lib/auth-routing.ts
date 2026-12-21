import type { User } from "@/context/AuthContext";
import { getGateEventId } from "@/lib/gate-session";

export type NormalizedRole = "ATTENDEE" | "ORGANIZER" | "SCANNER" | "ADMIN" | string;

export function normalizeRole(role?: string | null): NormalizedRole {
  return String(role || "")
    .trim()
    .toUpperCase();
}

export function isOrganizerVerified(user?: Pick<User, "role" | "isVerified"> | null): boolean {
  if (!user) return false;
  if (normalizeRole(user.role) !== "ORGANIZER") return true;
  return user.isVerified === true || user.isVerified === "verified";
}

export function getOrganizerVerificationRoute(
  user?: Pick<User, "isVerified"> | null
): string {
  return user?.isVerified === "pending"
    ? "/onboarding/verification-pending"
    : "/onboarding/kyc";
}

/**
 * Returns the canonical home route for an authenticated user based on role
 * and organizer verification status.
 */
export function getDefaultRouteForUser(
  user?: Pick<User, "role" | "isVerified"> | null
): string {
  if (!user) return "/login";

  const role = normalizeRole(user.role);
  if (role === "ADMIN") {
    return (import.meta.env.VITE_ADMIN_BASE_PATH?.trim() || "/ops/rnv-admin").replace(/\/+$/, "") + "/overview";
  }
  if (role === "SCANNER") {
    // Gate staff only ever use the scanner for the event they signed in to.
    return getGateEventId() ? "/gate/scan" : "/gate";
  }
  if (role === "ORGANIZER") {
    return isOrganizerVerified(user)
      ? "/organizer/dashboard"
      : getOrganizerVerificationRoute(user);
  }

  return "/events";
}

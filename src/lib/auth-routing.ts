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
    const base = import.meta.env.VITE_ADMIN_BASE_PATH?.trim();
    return base ? `${base.replace(/\/+$/, "")}/overview` : "/";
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

/**
 * Where to go after signing in: the page that sent the user to /login (via
 * ProtectedRoute's `state.from`), if it is an in-app path, else their home route.
 * Pages the user's role can't open are bounced by ProtectedRoute as usual.
 */
export const getPostLoginRoute = (user: any, locationState: unknown): string => {
  const from = (locationState as { from?: { pathname?: string; search?: string } } | null)?.from;
  const path = from?.pathname;
  if (
    typeof path === "string" &&
    path.startsWith("/") &&
    !path.startsWith("//") &&
    !path.startsWith("/login") &&
    !path.startsWith("/onboarding") &&
    normalizeRole(user?.role) === "ATTENDEE"
  ) {
    return `${path}${from?.search || ""}`;
  }
  return getDefaultRouteForUser(user);
};

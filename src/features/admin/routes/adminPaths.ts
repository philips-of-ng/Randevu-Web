import { normalizeRole, type NormalizedRole } from "@/lib/auth-routing";

/**
 * The admin console lives at paths set only in the deployment environment
 * (VITE_ADMIN_LOGIN_PATH, VITE_ADMIN_BASE_PATH). With either unset the console
 * isn't mounted at all. The API's ADMIN role check is the real protection;
 * these paths only keep the console out of sight.
 */
export const ADMIN_LOGIN_PATH = import.meta.env.VITE_ADMIN_LOGIN_PATH?.trim() || "";
export const ADMIN_BASE_PATH = import.meta.env.VITE_ADMIN_BASE_PATH?.trim() || "";
export const ADMIN_ENABLED = ADMIN_LOGIN_PATH.startsWith("/") && ADMIN_BASE_PATH.startsWith("/");

export const ADMIN_ROLES: NormalizedRole[] = ["ADMIN"];

export function isAdminRole(role?: string | null): boolean {
  return normalizeRole(role) === "ADMIN";
}

export function adminPath(suffix = ""): string {
  const base = ADMIN_BASE_PATH.replace(/\/+$/, "");
  const clean = suffix.replace(/^\/+/, "");
  return clean ? `${base}/${clean}` : base;
}

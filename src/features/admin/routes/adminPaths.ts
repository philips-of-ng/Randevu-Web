import { normalizeRole, type NormalizedRole } from "@/lib/auth-routing";

export const ADMIN_LOGIN_PATH =
  import.meta.env.VITE_ADMIN_LOGIN_PATH?.trim() || "/ops/rnv-gate-login";
export const ADMIN_BASE_PATH =
  import.meta.env.VITE_ADMIN_BASE_PATH?.trim() || "/ops/rnv-admin";

export const ADMIN_ROLES: NormalizedRole[] = ["ADMIN"];

export function isAdminRole(role?: string | null): boolean {
  return normalizeRole(role) === "ADMIN";
}

export function adminPath(suffix = ""): string {
  const base = ADMIN_BASE_PATH.replace(/\/+$/, "");
  const clean = suffix.replace(/^\/+/, "");
  return clean ? `${base}/${clean}` : base;
}

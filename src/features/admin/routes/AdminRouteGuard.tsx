import React from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { getDefaultRouteForUser } from "@/lib/auth-routing";
import { ADMIN_LOGIN_PATH, adminPath, isAdminRole } from "./adminPaths";

export const AdminRouteGuard: React.FC = () => {
  const { user, token, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <div className="flex min-h-screen items-center justify-center bg-black text-xs text-neutral-400">Checking admin session...</div>;
  }
  if (!token || !user) {
    return <Navigate to={ADMIN_LOGIN_PATH} state={{ from: location }} replace />;
  }
  if (!isAdminRole(user.role)) {
    return <Navigate to={getDefaultRouteForUser(user)} replace />;
  }
  return <Outlet />;
};

export const AdminLoginGuard: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, token, loading } = useAuth();
  if (loading) return <div className="flex min-h-screen items-center justify-center bg-black text-xs text-neutral-400">Loading...</div>;
  if (token && user && isAdminRole(user.role)) return <Navigate to={adminPath("overview")} replace />;
  return <>{children}</>;
};

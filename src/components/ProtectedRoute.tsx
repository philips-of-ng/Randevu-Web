import React from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import {
  getDefaultRouteForUser,
  getOrganizerVerificationRoute,
  isOrganizerVerified,
  normalizeRole,
} from "@/lib/auth-routing";

interface ProtectedRouteProps {
  redirectTo?: string;
  allowedRoles?: string[];
  children?: React.ReactNode;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  redirectTo = "/login",
  allowedRoles,
  children,
}) => {
  const location = useLocation();
  const { user, token, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-black">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-red-600 border-t-transparent" />
      </div>
    );
  }

  if (!token || !user) {
    return <Navigate to={redirectTo} state={{ from: location }} replace />;
  }

  const userRole = normalizeRole(user.role);
  const normalizedAllowed = allowedRoles?.map(normalizeRole);

  if (normalizedAllowed && !normalizedAllowed.includes(userRole)) {
    return <Navigate to={getDefaultRouteForUser(user)} replace />;
  }

  if (
    userRole === "ORGANIZER" &&
    !isOrganizerVerified(user) &&
    !location.pathname.startsWith("/onboarding")
  ) {
    return <Navigate to={getOrganizerVerificationRoute(user)} replace />;
  }

  return children ? <>{children}</> : <Outlet />;
};

export default ProtectedRoute;
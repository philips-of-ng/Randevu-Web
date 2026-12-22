import React from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation, useSearchParams } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { AuthProvider, useAuth } from "./context/AuthContext";
import { OnboardingProvider } from "./context/OnboardingContext";

import LandingPage from "./features/marketing/routes/landing-page";
import ProtectedRoute from "./components/ProtectedRoute";

// Onboarding imports
import { OnboardingLayout } from "./features/onboarding/components/OnboardingLayout";
import { UsernameStepPage } from "./features/onboarding/pages/UsernameStepPage";
import { PhotoStepPage } from "./features/onboarding/pages/PhotoStepPage";
import { BirthdayStepPage } from "./features/onboarding/pages/BirthdayStepPage";
import { ContactStepPage } from "./features/onboarding/pages/ContactStepPage";
import { OtpVerificationStepPage } from "./features/onboarding/pages/OtpVerificationStepPage";
import { RoleSelectionStepPage } from "./features/onboarding/pages/RoleSelectionStepPage";
import { LocationStepPage } from "./features/onboarding/pages/LocationStepPage";
import { OnboardingSuccessPage } from "./features/onboarding/pages/OnboardingSuccessPage";
import PasswordStepPage from "./features/onboarding/pages/PasswordStepPage";
import LoginPage from "./features/auth/pages/LoginPage";
import {
  ADMIN_BASE_PATH,
  ADMIN_LOGIN_PATH,
  AdminLayout,
  AdminLoginGuard,
  AdminLoginPage,
  AdminRouteGuard,
  AnalyticsPage as AdminAnalyticsPage,
  EventsPage as AdminEventsPage,
  OrdersPage as AdminOrdersPage,
  OrganizersKycPage as AdminOrganizersKycPage,
  OverviewPage as AdminOverviewPage,
  TicketsPage as AdminTicketsPage,
} from "./features/admin";

// Organizer Portal imports
import OrganizerLayout from "./features/organizer/layout/OrganizerLayout";
import DashboardPage from "./features/organizer/dashboard/pages/DashboardPage";
import CreateEventPage from "./features/organizer/events/create/pages/CreateEventPage";
import ManageEventsPage from "./features/organizer/events/pages/ManageEventsPage";
import EventDetailsPage from "./features/organizer/events/pages/EventDetailsPage";

// Discovery / Attendee Feed import
import ExploreEventsPage from "./features/discovery/pages/ExploreEventsPage";
import AttendeeLayout from "./features/discovery/components/AttendeeLayout";
import YourTicketsPage from "./features/discovery/pages/YourTicketsPage";
import YourProfilePage from "./features/discovery/pages/YourProfilePage";
import AttendeeEventDetailPage from "./features/discovery/pages/AttendeeEventDetailPage";
import CheckoutPage from "./features/discovery/pages/CheckoutPage";
import OrganizerKycStepPage from "./features/onboarding/pages/OrganizerKycStepPage";
import VerificationPendingPage from "./features/onboarding/pages/VerificationPendingPage";
import PayoutsPage from "./features/organizer/pages/PayoutsPage";
import ScannerPage from "./features/organizer/scanner/ScannerPage";
import SettingsPage from "./features/organizer/SettingsPage";
import {
  getDefaultRouteForUser,
  getPostLoginRoute,
  isOrganizerVerified,
  normalizeRole,
} from "./lib/auth-routing";
import GateLoginPage from "./features/gate/pages/GateLoginPage";
import GateScanPage from "./features/gate/pages/GateScanPage";
import { getGateEventId } from "./lib/gate-session";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 2,
      refetchOnWindowFocus: false,
    },
  },
});

const FullScreenSessionLoader: React.FC = () => (
  <div className="flex h-screen items-center justify-center bg-[#09090b] text-xs font-semibold text-neutral-400">
    Loading session...
  </div>
);

const RootRouteHandler: React.FC = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return <FullScreenSessionLoader />;
  }

  if (user) {
    return <Navigate to={getDefaultRouteForUser(user)} replace />;
  }

  return <LandingPage />;
};

const GuestOnlyLoginRoute: React.FC = () => {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <FullScreenSessionLoader />;
  }

  if (user) {
    return <Navigate to={getPostLoginRoute(user, location.state)} replace />;
  }

  return <LoginPage />;
};

const GuestOnlyOnboardingRoute: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { user, loading } = useAuth();
  const startedAsGuestRef = React.useRef(false);

  if (loading) {
    return <FullScreenSessionLoader />;
  }

  if (!user) {
    startedAsGuestRef.current = true;
    return <>{children}</>;
  }

  // Allow the in-flight transition right after step-8 submits onboarding
  if (startedAsGuestRef.current) {
    return <>{children}</>;
  }

  return <Navigate to={getDefaultRouteForUser(user)} replace />;
};

const AttendeeOnboardingSuccessRoute: React.FC<{
  children: React.ReactNode;
}> = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return <FullScreenSessionLoader />;
  }

  if (user && normalizeRole(user.role) === "ORGANIZER") {
    return <Navigate to={getDefaultRouteForUser(user)} replace />;
  }

  return <>{children}</>;
};

const UnverifiedOrganizerRoute: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { user, token, loading } = useAuth();

  if (loading) {
    return <FullScreenSessionLoader />;
  }

  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }

  if (normalizeRole(user.role) !== "ORGANIZER" || isOrganizerVerified(user)) {
    return <Navigate to={getDefaultRouteForUser(user)} replace />;
  }

  return <>{children}</>;
};

/** PIN sign-in for door staff. Already signed in for this event → straight to scanning. */
const GateLoginRoute: React.FC = () => {
  const { user, loading } = useAuth();
  const [searchParams] = useSearchParams();

  if (loading) {
    return <FullScreenSessionLoader />;
  }

  const gateEventId = getGateEventId();
  const linkedEventId = searchParams.get("event");
  if (user && gateEventId && (!linkedEventId || linkedEventId === gateEventId)) {
    return <Navigate to="/gate/scan" replace />;
  }

  return <GateLoginPage />;
};

/** Scanner locked to the gate event; needs a session from the PIN sign-in. */
const GateScanRoute: React.FC = () => {
  const { user, token, loading } = useAuth();

  if (loading) {
    return <FullScreenSessionLoader />;
  }

  const gateEventId = getGateEventId();
  if (!token || !user || !gateEventId) {
    // Session expired (gate tokens last 24h): back to the PIN screen for the same event.
    return (
      <Navigate
        to={gateEventId ? `/gate?event=${encodeURIComponent(gateEventId)}` : "/gate"}
        replace
      />
    );
  }

  return <GateScanPage />;
};

export const App: React.FC = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter basename={import.meta.env.BASE_URL}>
          <Routes>
            {/* Smart Root & Login: Automatically redirects authenticated users to their portal */}
            <Route path="/" element={<RootRouteHandler />} />
            <Route path="/login" element={<GuestOnlyLoginRoute />} />

            {/* Authenticated Attendee Portal (ATTENDEE role only) */}
            <Route
              element={
                <ProtectedRoute
                  allowedRoles={["ATTENDEE"]}
                  redirectTo="/login"
                />
              }
            >
              <Route element={<AttendeeLayout />}>
                <Route path="/events" element={<ExploreEventsPage />} />
                <Route
                  path="/events/:eventId"
                  element={<AttendeeEventDetailPage />}
                />
                <Route path="/tickets" element={<YourTicketsPage />} />
                <Route path="/profile" element={<YourProfilePage />} />
                <Route path="/checkout" element={<CheckoutPage />} />
              </Route>
            </Route>

            {/* Multi-step Onboarding Flow */}
            <Route
              path="/onboarding"
              element={
                <OnboardingProvider>
                  <OnboardingLayout />
                </OnboardingProvider>
              }
            >
              <Route
                index
                element={
                  <GuestOnlyOnboardingRoute>
                    <Navigate to="step-1" replace />
                  </GuestOnlyOnboardingRoute>
                }
              />
              <Route
                path="step-1"
                element={
                  <GuestOnlyOnboardingRoute>
                    <UsernameStepPage />
                  </GuestOnlyOnboardingRoute>
                }
              />
              <Route
                path="step-2"
                element={
                  <GuestOnlyOnboardingRoute>
                    <PhotoStepPage />
                  </GuestOnlyOnboardingRoute>
                }
              />
              <Route
                path="step-3"
                element={
                  <GuestOnlyOnboardingRoute>
                    <BirthdayStepPage />
                  </GuestOnlyOnboardingRoute>
                }
              />
              <Route
                path="step-4"
                element={
                  <GuestOnlyOnboardingRoute>
                    <ContactStepPage />
                  </GuestOnlyOnboardingRoute>
                }
              />
              <Route
                path="step-5"
                element={
                  <GuestOnlyOnboardingRoute>
                    <OtpVerificationStepPage />
                  </GuestOnlyOnboardingRoute>
                }
              />
              <Route
                path="step-6"
                element={
                  <GuestOnlyOnboardingRoute>
                    <PasswordStepPage />
                  </GuestOnlyOnboardingRoute>
                }
              />
              <Route
                path="step-7"
                element={
                  <GuestOnlyOnboardingRoute>
                    <RoleSelectionStepPage />
                  </GuestOnlyOnboardingRoute>
                }
              />
              <Route
                path="step-8"
                element={
                  <GuestOnlyOnboardingRoute>
                    <LocationStepPage />
                  </GuestOnlyOnboardingRoute>
                }
              />
              <Route
                path="success"
                element={
                  <AttendeeOnboardingSuccessRoute>
                    <OnboardingSuccessPage />
                  </AttendeeOnboardingSuccessRoute>
                }
              />
              <Route
                path="kyc"
                element={
                  <UnverifiedOrganizerRoute>
                    <OrganizerKycStepPage />
                  </UnverifiedOrganizerRoute>
                }
              />
              <Route
                path="verification-pending"
                element={
                  <UnverifiedOrganizerRoute>
                    <VerificationPendingPage />
                  </UnverifiedOrganizerRoute>
                }
              />
            </Route>

            {/* Organizer Portal (Protected: ORGANIZER role only) */}
            <Route
              element={
                <ProtectedRoute
                  allowedRoles={["ORGANIZER"]}
                  redirectTo="/login"
                />
              }
            >
              <Route path="/organizer" element={<OrganizerLayout />}>
                <Route index element={<Navigate to="dashboard" replace />} />
                <Route path="dashboard" element={<DashboardPage />} />
                <Route path="events" element={<ManageEventsPage />} />
                <Route path="events/create" element={<CreateEventPage />} />
                <Route path="events/:eventId" element={<EventDetailsPage />} />


                <Route path="scanner" element={<ScannerPage />} />
                <Route path="payouts" element={<PayoutsPage />} />
                <Route path="settings" element={<SettingsPage />} />
              </Route>

              {/* Standalone Event Creation alias / fallback */}
              <Route path="/events/create" element={<CreateEventPage />} />
            </Route>

            {/* Door staff: PIN sign-in and event-locked scanner */}
            <Route path="/gate" element={<GateLoginRoute />} />
            <Route path="/gate/scan" element={<GateScanRoute />} />

            {/* Admin (secret login + ADMIN-guarded console). Not linked from public UI. */}
            <Route
              path={ADMIN_LOGIN_PATH}
              element={
                <AdminLoginGuard>
                  <AdminLoginPage />
                </AdminLoginGuard>
              }
            />
            <Route element={<AdminRouteGuard />}>
              <Route path={ADMIN_BASE_PATH} element={<AdminLayout />}>
                <Route index element={<Navigate to="overview" replace />} />
                <Route path="overview" element={<AdminOverviewPage />} />
                <Route path="events" element={<AdminEventsPage />} />
                <Route path="orders" element={<AdminOrdersPage />} />
                <Route path="tickets" element={<AdminTicketsPage />} />
                <Route path="organizers" element={<AdminOrganizersKycPage />} />
                <Route path="analytics" element={<AdminAnalyticsPage />} />
              </Route>
            </Route>

            {/* Fallback */}
            <Route path="*" element={<RootRouteHandler />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
};

export default App;

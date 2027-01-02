import React, { Suspense, lazy } from "react";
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
import { ADMIN_BASE_PATH, ADMIN_ENABLED, ADMIN_LOGIN_PATH } from "./features/admin/routes/adminPaths";
import { AdminLoginGuard, AdminRouteGuard } from "./features/admin/routes/AdminRouteGuard";

/**
 * Pages most visitors never open (organizer, admin, door staff, checkout) load on
 * demand. After a deploy, a tab left open can ask for files that no longer exist;
 * reload once to pick up the new build instead of failing.
 */
function lazyPage<T extends React.ComponentType<any>>(load: () => Promise<{ default: T }>) {
  return lazy(() =>
    load()
      .then((mod) => {
        sessionStorage.removeItem("randevu_chunk_reload");
        return mod;
      })
      .catch((err) => {
      const key = "randevu_chunk_reload";
      if (!sessionStorage.getItem(key)) {
        sessionStorage.setItem(key, "1");
        window.location.reload();
        return new Promise<{ default: T }>(() => {});
      }
      throw err;
    }),
  );
}

const AdminLayout = lazyPage(() => import("./features/admin/layouts/AdminLayout"));
const AdminLoginPage = lazyPage(() => import("./features/admin/pages/AdminLoginPage"));
const AdminAnalyticsPage = lazyPage(() => import("./features/admin/pages/AnalyticsPage"));
const AdminEventsPage = lazyPage(() => import("./features/admin/pages/EventsPage"));
const AdminHostsPage = lazyPage(() => import("./features/admin/pages/HostsPage"));
const AdminOrdersPage = lazyPage(() => import("./features/admin/pages/OrdersPage"));
const AdminOrganizersKycPage = lazyPage(() => import("./features/admin/pages/OrganizersKycPage"));
const AdminOverviewPage = lazyPage(() => import("./features/admin/pages/OverviewPage"));
const AdminTicketsPage = lazyPage(() => import("./features/admin/pages/TicketsPage"));
const AdminSupportPage = lazyPage(() => import("./features/admin/pages/SupportPage"));

// Organizer Portal
const OrganizerLayout = lazyPage(() => import("./features/organizer/layout/OrganizerLayout"));
const DashboardPage = lazyPage(() => import("./features/organizer/dashboard/pages/DashboardPage"));
const CreateEventPage = lazyPage(() => import("./features/organizer/events/create/pages/CreateEventPage"));
const ManageEventsPage = lazyPage(() => import("./features/organizer/events/pages/ManageEventsPage"));
const EventDetailsPage = lazyPage(() => import("./features/organizer/events/pages/EventDetailsPage"));

// Discovery / Attendee Feed import
import ExploreEventsPage from "./features/discovery/pages/ExploreEventsPage";
import AttendeeLayout from "./features/discovery/components/AttendeeLayout";
import YourTicketsPage from "./features/discovery/pages/YourTicketsPage";
import YourProfilePage from "./features/discovery/pages/YourProfilePage";
import AttendeeEventDetailPage from "./features/discovery/pages/AttendeeEventDetailPage";
const CheckoutPage = lazyPage(() => import("./features/discovery/pages/CheckoutPage"));
const OrganizerKycStepPage = lazyPage(() => import("./features/onboarding/pages/OrganizerKycStepPage"));
const VerificationPendingPage = lazyPage(() => import("./features/onboarding/pages/VerificationPendingPage"));
const PayoutsPage = lazyPage(() => import("./features/organizer/pages/PayoutsPage"));
const ScannerPage = lazyPage(() => import("./features/organizer/scanner/ScannerPage"));
const SettingsPage = lazyPage(() => import("./features/organizer/SettingsPage"));
const OrganizerMessagesPage = lazyPage(() => import("./features/messages/pages/OrganizerMessagesPage"));

// Public pages
const GuestTicketsPage = lazyPage(() => import("./features/guest/pages/GuestTicketsPage"));
const FindTicketsPage = lazyPage(() => import("./features/guest/pages/FindTicketsPage"));
const UnsubscribePage = lazyPage(() => import("./features/guest/pages/UnsubscribePage"));
const HostProfilePage = lazyPage(() => import("./features/hosts/pages/HostProfilePage"));
const PublicProfilePage = lazyPage(() => import("./features/hosts/pages/PublicProfilePage"));
const HelpCenterPage = lazyPage(() => import("./features/support/pages/HelpCenterPage"));
const TermsPage = lazyPage(() => import("./features/legal/LegalPages").then((m) => ({ default: m.TermsPage })));
const PrivacyPage = lazyPage(() => import("./features/legal/LegalPages").then((m) => ({ default: m.PrivacyPage })));
const SmsOptInPage = lazyPage(() => import("./features/legal/SmsOptInPage"));
const AppReturnPage = lazyPage(() => import("./features/app-return/AppReturnPage"));
const ContactSupportPage = lazyPage(() => import("./features/support/pages/ContactSupportPage"));
const SupportRequestsPage = lazyPage(() => import("./features/support/pages/SupportRequestsPage"));
const MessagesPage = lazyPage(() => import("./features/messages/pages/MessagesPage"));
const NotificationsPage = lazyPage(() => import("./features/notifications/pages/NotificationsPage"));
import {
  getDefaultRouteForUser,
  getPostLoginRoute,
  isOrganizerVerified,
  normalizeRole,
} from "./lib/auth-routing";
const GateLoginPage = lazyPage(() => import("./features/gate/pages/GateLoginPage"));
const GateScanPage = lazyPage(() => import("./features/gate/pages/GateScanPage"));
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

/** Checkout is open to visitors without an account and to attendees; other signed-in roles go home. */
const GuestOrAttendeeRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <FullScreenSessionLoader />;
  if (user && normalizeRole(user.role) !== "ATTENDEE") {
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
          <Suspense fallback={<FullScreenSessionLoader />}>
          <Routes>
            {/* Smart Root & Login: Automatically redirects authenticated users to their portal */}
            <Route path="/" element={<RootRouteHandler />} />
            <Route path="/login" element={<GuestOnlyLoginRoute />} />
            {/* Stripe hands mobile-app buyers back here; it forwards them into the app. */}
            <Route path="/app-return" element={<AppReturnPage />} />

            {/* Public: anyone can browse, buy without an account, and open their tickets from the link we send. */}
            <Route element={<AttendeeLayout />}>
              <Route path="/events" element={<ExploreEventsPage />} />
              <Route path="/events/:eventId" element={<AttendeeEventDetailPage />} />
              <Route path="/hosts/:hostId" element={<HostProfilePage />} />
              <Route path="/u/:username" element={<PublicProfilePage />} />
              <Route path="/help" element={<HelpCenterPage />} />
              <Route path="/terms" element={<TermsPage />} />
              <Route path="/privacy" element={<PrivacyPage />} />
              <Route path="/sms-opt-in" element={<SmsOptInPage />} />
              <Route path="/help/contact" element={<ContactSupportPage />} />
              <Route path="/tickets/find" element={<FindTicketsPage />} />
              <Route path="/updates/unsubscribe" element={<UnsubscribePage />} />
              <Route path="/t/:token" element={<GuestTicketsPage />} />
              <Route
                path="/checkout"
                element={
                  <GuestOrAttendeeRoute>
                    <CheckoutPage />
                  </GuestOrAttendeeRoute>
                }
              />

              {/* Signed-in attendees only */}
              <Route element={<ProtectedRoute allowedRoles={["ATTENDEE"]} redirectTo="/login" />}>
                <Route path="/tickets" element={<YourTicketsPage />} />
                <Route path="/profile" element={<YourProfilePage />} />
                <Route path="/messages" element={<MessagesPage />} />
                <Route path="/messages/:conversationId" element={<MessagesPage />} />
                <Route path="/help/requests" element={<SupportRequestsPage />} />
                <Route path="/notifications" element={<NotificationsPage />} />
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
                <Route path="messages" element={<OrganizerMessagesPage />} />
                <Route path="messages/:conversationId" element={<OrganizerMessagesPage />} />
              </Route>

              {/* Standalone Event Creation alias / fallback */}
              <Route path="/events/create" element={<CreateEventPage />} />
            </Route>

            {/* Door staff: PIN sign-in and event-locked scanner */}
            <Route path="/gate" element={<GateLoginRoute />} />
            <Route path="/gate/scan" element={<GateScanRoute />} />

            {/* Admin (secret login + ADMIN-guarded console). Not linked from public UI; off unless its paths are configured. */}
            {ADMIN_ENABLED && (
            <Route
              path={ADMIN_LOGIN_PATH}
              element={
                <AdminLoginGuard>
                  <AdminLoginPage />
                </AdminLoginGuard>
              }
            />
            )}
            {ADMIN_ENABLED && (
            <Route element={<AdminRouteGuard />}>
              <Route path={ADMIN_BASE_PATH} element={<AdminLayout />}>
                <Route index element={<Navigate to="overview" replace />} />
                <Route path="overview" element={<AdminOverviewPage />} />
                <Route path="events" element={<AdminEventsPage />} />
                <Route path="hosts" element={<AdminHostsPage />} />
                <Route path="orders" element={<AdminOrdersPage />} />
                <Route path="tickets" element={<AdminTicketsPage />} />
                <Route path="organizers" element={<AdminOrganizersKycPage />} />
                <Route path="analytics" element={<AdminAnalyticsPage />} />
                <Route path="support" element={<AdminSupportPage />} />
              </Route>
            </Route>
            )}

            {/* Fallback */}
            <Route path="*" element={<RootRouteHandler />} />
          </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
};

export default App;

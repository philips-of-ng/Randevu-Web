import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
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
import { Settings } from "lucide-react";
import SettingsPage from "./features/organizer/SettingsPage";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 2,
      refetchOnWindowFocus: false,
    },
  },
});

const RootRouteHandler: React.FC = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#09090b] text-xs font-semibold text-neutral-400">
        Loading session...
      </div>
    );
  }

  if (user) {
    return (
      <Navigate
        to={user.role === "ORGANIZER" ? "/organizer/dashboard" : "/events"}
        replace
      />
    );
  }

  return <LandingPage />;
};

const GuestOnlyLoginRoute: React.FC = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#09090b] text-xs font-semibold text-neutral-400">
        Loading session...
      </div>
    );
  }

  if (user) {
    return (
      <Navigate
        to={user.role === "ORGANIZER" ? "/organizer/dashboard" : "/events"}
        replace
      />
    );
  }

  return <LoginPage />;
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

            {/* Authenticated Attendee Portal with Navbar & Bottom Tab Bar */}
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

            {/* Multi-step Onboarding Flow */}
            <Route
              path="/onboarding"
              element={
                <OnboardingProvider>
                  <OnboardingLayout />
                </OnboardingProvider>
              }
            >
              <Route index element={<Navigate to="step-1" replace />} />
              <Route path="step-1" element={<UsernameStepPage />} />
              <Route path="step-2" element={<PhotoStepPage />} />
              <Route path="step-3" element={<BirthdayStepPage />} />
              <Route path="step-4" element={<ContactStepPage />} />
              <Route path="step-5" element={<OtpVerificationStepPage />} />
              <Route path="step-6" element={<PasswordStepPage />} />
              <Route path="step-7" element={<RoleSelectionStepPage />} />
              <Route path="step-8" element={<LocationStepPage />} />
              <Route path="success" element={<OnboardingSuccessPage />} />
              <Route path="kyc" element={<OrganizerKycStepPage />} />
              <Route
                path="verification-pending"
                element={<VerificationPendingPage />}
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

            {/* Fallback */}
            <Route path="*" element={<RootRouteHandler />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
};

export default App;

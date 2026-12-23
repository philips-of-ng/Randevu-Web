import React, { createContext, useContext, useState, useEffect } from "react";
import { apiClient, ApiError } from "@/lib/api-client";
import { useAuth, User } from "./AuthContext";

export type VerificationStatus = "unverified" | "pending" | "verified";

export interface OnboardingData {
  username?: string;
  avatarUrl?: string;
  birthday?: string;
  birthDay?: string;
  birthMonth?: string;
  birthYear?: string;
  email?: string;
  phoneNumber?: string;
  phone?: string;
  countryCode?: string;
  countryDial?: string;
  otp?: string;
  devOtp?: string;
  role?: "ATTENDEE" | "ORGANIZER";
  location?: string;
  interests?: string[];
  isVerified?: VerificationStatus;
  stripeAdded?: boolean;
  [key: string]: unknown;
}

interface OnboardingContextType {
  data: OnboardingData;
  updateData: (fields: Partial<OnboardingData>) => void;
  resetData: () => void;
  sendOtp: (email: string, phone?: string, channel?: "sms" | "email") => Promise<string | undefined>;
  verifyOtp: (otp: string) => Promise<void>;
  submitOnboarding: (overrideFields?: Partial<OnboardingData>) => Promise<User | undefined>;
  isSubmitting: boolean;
  error: string | null;
  clearError: () => void;
}

const STORAGE_KEY = "randevu_onboarding_draft";

/** The backend rejects signup with this message when the email OTP is missing or expired (15 min). */
export const isEmailVerificationRequiredError = (err: unknown): boolean =>
  err instanceof Error && /verify your email/i.test(err.message);

const OnboardingContext = createContext<OnboardingContextType | undefined>(undefined);

export const OnboardingProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { setAuthSession } = useAuth();

  const [data, setData] = useState<OnboardingData>(() => {
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (err) {
      console.error("Failed to cache onboarding draft:", err);
    }
  }, [data]);

  const updateData = (fields: Partial<OnboardingData>) => {
    setData((prev) => ({ ...prev, ...fields }));
  };

  const resetData = () => {
    setData({});
    sessionStorage.removeItem(STORAGE_KEY);
  };

  const clearError = () => setError(null);

  const sendOtp = async (
    email: string,
    phone?: string,
    channel: "sms" | "email" = "email"
  ): Promise<string | undefined> => {
    setIsSubmitting(true);
    setError(null);
    try {
      // Signup requires an email-channel code; SMS only verifies a phone.
      const response = await apiClient.post("/auth/send-otp", {
        email,
        ...(channel === "sms" ? { phone } : {}),
        channel,
      });
      // Only honoured in local development builds, even if an API ever returns it.
      const devOtp = import.meta.env.DEV
        ? response.data?.devOtp || response.data?.data?.devOtp
        : undefined;
      if (devOtp) {
        updateData({ devOtp: String(devOtp) });
      }
      return devOtp;
    } catch (err: any) {
      const message = err?.message || "Failed to send verification code.";
      setError(message);
      throw err;
    } finally {
      setIsSubmitting(false);
    }
  };

  const verifyOtp = async (otpCode: string): Promise<void> => {
    setIsSubmitting(true);
    setError(null);
    try {
      await apiClient.post("/auth/verify-otp", {
        email: data.email,
        otp: otpCode,
        channel: "email",
      });
      // The code is single-use: once verified, the backend remembers the email
      // for 15 minutes, so we don't resend it with /onboarding/complete.
      updateData({ otp: undefined, devOtp: undefined, emailVerifiedAt: Date.now() });
    } catch (err: any) {
      const message = err?.message || "Invalid or expired 6-digit code.";
      setError(message);
      throw err;
    } finally {
      setIsSubmitting(false);
    }
  };

  const submitOnboarding = async (
    overrideFields?: Partial<OnboardingData>
  ): Promise<User | undefined> => {
    setIsSubmitting(true);
    setError(null);
    const merged = { ...data, ...overrideFields };
    const resolvedRole = merged.role || "ATTENDEE";
    const defaultStatus: VerificationStatus =
      resolvedRole === "ORGANIZER" ? "unverified" : "verified";

    // Never send a consumed OTP (it would count as a failed attempt) or client-only fields.
    const { otp: _otp, devOtp: _devOtp, emailVerifiedAt: _verifiedAt, ...rest } = merged;

    // A photo picked before photos were resized can be several MB and would be
    // rejected (1 MB body limit); sign up without it rather than failing.
    if (typeof rest.avatarUrl === "string" && rest.avatarUrl.length > 300_000) {
      delete rest.avatarUrl;
    }

    const payload = {
      ...rest,
      role: resolvedRole,
      isVerified: merged.isVerified ?? defaultStatus,
      stripeAdded:
        typeof merged.stripeAdded === "boolean" ? merged.stripeAdded : false,
    };

    // The API uploads the photo to Cloudinary. If that upload is unavailable (503) or the
    // photo itself is rejected, finish signup without it rather than blocking the account.
    const post = async () => {
      try {
        return await apiClient.post("/onboarding/complete", payload);
      } catch (err) {
        const status = err instanceof ApiError ? err.status : undefined;
        const photoProblem =
          status === 503 ||
          status === 413 ||
          (status === 400 && /avatar|image|photo/i.test((err as Error).message));
        if (payload.avatarUrl && photoProblem) {
          const { avatarUrl: _dropped, ...withoutPhoto } = payload;
          updateData({ avatarUrl: undefined });
          return await apiClient.post("/onboarding/complete", withoutPhoto);
        }
        throw err;
      }
    };

    try {
      const response = await post();
      const raw = response.data;
      const receivedToken: string = raw?.token || raw?.data?.token;
      const receivedUser: User = raw?.user || raw?.data?.user;

      if (receivedToken && receivedUser) {
        setAuthSession(receivedToken, receivedUser);
      }

      return receivedUser;
    } catch (err: any) {
      const message =
        err?.message || "Failed to complete onboarding. Please try again.";
      setError(message);
      throw err;
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <OnboardingContext.Provider
      value={{
        data,
        updateData,
        resetData,
        sendOtp,
        verifyOtp,
        submitOnboarding,
        isSubmitting,
        error,
        clearError,
      }}
    >
      {children}
    </OnboardingContext.Provider>
  );
};

export const useOnboarding = () => {
  const context = useContext(OnboardingContext);
  if (!context) {
    throw new Error("useOnboarding must be used within an OnboardingProvider");
  }
  return context;
};
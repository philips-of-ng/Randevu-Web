import React, { createContext, useContext, useState, useEffect } from "react";
import { apiClient } from "../lib/api-client";
import { clearGateEventId } from "../lib/gate-session";

export interface LoginInput {
  /** Email address or username. */
  identifier?: string;
  email?: string;
  username?: string;
  password?: string;
  [key: string]: unknown;
}

export interface RegisterInput {
  email: string;
  password?: string;
  fullName?: string;
  phoneNumber?: string;
  role?: "ATTENDEE" | "ORGANIZER";
  /** 6-digit email OTP. Required unless the email was already verified via /auth/verify-otp. */
  otp?: string;
  [key: string]: unknown;
}

export interface OrganizerBalance {
  availableBalance: number | string;
  pendingBalance: number | string;
  currency: string;
}

export interface User {
  id: string;
  email: string;
  username?: string;
  name?: string;
  fullName: string;
  avatarUrl?: string | null;
  birthday?: string | null;
  phoneNumber?: string | null;
  phone?: string | null;
  bio?: string | null;
  socials?: Record<string, string | null> | null;
  /** Organizer public profile. */
  businessName?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  website?: string | null;
  /** Email me when a host I follow posts a new event (default on). */
  emailNewEvents?: boolean;
  /** Agreed to SMS notifications (off until the user ticks the box). */
  smsOptIn?: boolean;
  smsOptInAt?: string | null;
  countryCode?: string | null;
  location?: string | null;
  role: "ATTENDEE" | "ORGANIZER" | "SCANNER" | "ADMIN" | string;
  isVerified: boolean | "unverified" | "pending" | "verified" | null;
  stripeAdded?: boolean;
  organizerBalance?: OrganizerBalance | null;
  createdAt?: string;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (input: LoginInput) => Promise<User>;
  register: (input: RegisterInput) => Promise<User>;
  setAuthSession: (token: string, user: User) => void;
  logout: () => void;
  refetchUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(localStorage.getItem("randevu_token"));
  const [loading, setLoading] = useState<boolean>(true);

  const fetchCurrentUser = async () => {
    try {
      const storedToken = localStorage.getItem("randevu_token");
      if (!storedToken) {
        setUser(null);
        setLoading(false);
        return;
      }

      const response = await apiClient.get("/auth/me");
      const raw = response.data;

      const resolvedUser: User = raw?.user || raw?.data?.user || raw?.data;
      setUser(resolvedUser || null);
    } catch {
      // Expired or invalid token: start a fresh session.
      localStorage.removeItem("randevu_token");
      setToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCurrentUser();
  }, [token]);

  // The API suspended this account: end the session here and say why.
  const [suspendedNotice, setSuspendedNotice] = useState<string | null>(null);
  useEffect(() => {
    const onSuspended = (e: Event) => {
      const msg = (e as CustomEvent<{ message?: string }>).detail?.message;
      localStorage.removeItem("randevu_token");
      clearGateEventId();
      setToken(null);
      setUser(null);
      setSuspendedNotice(msg || "This account has been suspended. Contact Randevu support if you think this is a mistake.");
    };
    window.addEventListener("randevu:account-suspended", onSuspended);
    return () => window.removeEventListener("randevu:account-suspended", onSuspended);
  }, []);

  const setAuthSession = (newToken: string, newUser: User) => {
    localStorage.setItem("randevu_token", newToken);
    setToken(newToken);
    setUser(newUser);
  };

  const login = async (input: LoginInput): Promise<User> => {
    const response = await apiClient.post("/auth/login", input);
    const raw = response.data;
    const receivedToken: string = raw?.token || raw?.data?.token;
    const receivedUser: User = raw?.user || raw?.data?.user;

    if (!receivedToken || !receivedUser) {
      throw new Error("Sign-in failed. Please try again.");
    }

    // A normal sign-in ends any door-staff (gate) session on this device.
    clearGateEventId();
    setAuthSession(receivedToken, receivedUser);
    return receivedUser;
  };

  const register = async (input: RegisterInput): Promise<User> => {
    const response = await apiClient.post("/auth/register", input);
    const raw = response.data;
    const receivedToken: string = raw?.token || raw?.data?.token;
    const receivedUser: User = raw?.user || raw?.data?.user;

    if (!receivedToken || !receivedUser) {
      throw new Error("Sign-up failed. Please try again.");
    }

    setAuthSession(receivedToken, receivedUser);
    return receivedUser;
  };

  const logout = () => {
    localStorage.removeItem("randevu_token");
    clearGateEventId();
    // Offline ticket copies and saved events belong to this person; don't leave them on a shared device.
    try {
      Object.keys(localStorage)
        .filter((k) => k.startsWith("randevu_wallet_v1") || k.startsWith("randevu_saved_v1"))
        .forEach((k) => localStorage.removeItem(k));
    } catch {
      /* ignore */
    }
    setToken(null);
    setUser(null);
    window.location.href = "/";
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        login,
        register,
        setAuthSession,
        logout,
        refetchUser: fetchCurrentUser,
      }}
    >
      {children}
      {suspendedNotice && (
        <div role="alert" className="fixed inset-x-3 bottom-3 z-[80] mx-auto flex max-w-lg items-start gap-3 border border-[#E8202A]/40 bg-[#160b0c] p-4 text-[13px] leading-relaxed text-neutral-100 shadow-2xl">
          <p className="flex-1">
            <span className="block font-semibold text-white">You've been signed out</span>
            {suspendedNotice}{" "}
            <a href="/help/contact" className="font-semibold text-white underline underline-offset-4">
              Contact support
            </a>
          </p>
          <button type="button" onClick={() => setSuspendedNotice(null)} aria-label="Dismiss" className="cursor-pointer px-1 text-neutral-400 hover:text-white">
            ×
          </button>
        </div>
      )}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
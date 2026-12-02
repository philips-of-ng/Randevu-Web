import React, { useEffect, useState, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Wallet,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  ArrowUpRight,
  Clock,
  Percent,
  RefreshCw,
  Unlink,
} from "lucide-react";
import { apiClient } from "@/lib/api-client";
import { useAuth } from "@/context/AuthContext";

interface PayoutTransaction {
  id: string;
  eventTitle: string;
  grossAmount: number;
  platformFee: number;
  netAmount: number;
  status: "PAID" | "PENDING" | "PROCESSING";
  createdAt: string;
}

interface PayoutSummary {
  stripeConnected: boolean;
  stripeAccountId?: string | null;
  availableBalance: number;
  pendingBalance: number;
  totalNetEarnings: number;
  totalGrossSales: number;
  platformFeePercent: number;
  organizerSharePercent: number;
  transactions: PayoutTransaction[];
}

const DEFAULT_SUMMARY: PayoutSummary = {
  stripeConnected: false,
  stripeAccountId: null,
  availableBalance: 0,
  pendingBalance: 0,
  totalNetEarnings: 0,
  totalGrossSales: 0,
  platformFeePercent: 12,
  organizerSharePercent: 88,
  transactions: [],
};

export const PayoutsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, token, setAuthSession } = useAuth();

  const [summary, setSummary] = useState<PayoutSummary>(DEFAULT_SUMMARY);
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const syncUserStripeFlag = useCallback(
    (connected: boolean) => {
      if (user && token && user.stripeAdded !== connected) {
        setAuthSession(token, { ...user, stripeAdded: connected });
      }
    },
    [user, token, setAuthSession]
  );

  const fetchSummary = useCallback(async () => {
    try {
      setLoading(true);
      const res = await apiClient.get("/organizer/payouts/summary");
      const raw = res.data?.data || res.data || {};
      const connected = Boolean(
        raw.stripeConnected ?? raw.stripeAdded ?? user?.stripeAdded
      );

      setSummary({
        stripeConnected: connected,
        stripeAccountId: raw.stripeAccountId || null,
        availableBalance: Number(raw.availableBalance || 0),
        pendingBalance: Number(raw.pendingBalance || 0),
        totalNetEarnings: Number(raw.totalNetEarnings || 0),
        totalGrossSales: Number(raw.totalGrossSales || 0),
        platformFeePercent: Number(raw.platformFeePercent ?? 12),
        organizerSharePercent: Number(raw.organizerSharePercent ?? 88),
        transactions: Array.isArray(raw.transactions) ? raw.transactions : [],
      });

      syncUserStripeFlag(connected);
    } catch {
      setSummary((prev) => ({
        ...prev,
        stripeConnected: Boolean(user?.stripeAdded),
      }));
    } finally {
      setLoading(false);
    }
  }, [user?.stripeAdded, syncUserStripeFlag]);

  const handleConnectStripe = useCallback(async () => {
    try {
      setConnecting(true);
      setBanner(null);
      const res = await apiClient.get("/organizer/stripe/connect-url");
      const url = res.data?.url || res.data?.data?.url;

      if (!url) {
        throw new Error("No Stripe onboarding link returned by server.");
      }

      window.location.href = url;
    } catch (err: any) {
      setConnecting(false);
      setBanner({
        type: "error",
        message:
          err?.response?.data?.message ||
          err?.message ||
          "Could not start Stripe onboarding.",
      });
    }
  }, []);

  // Handle Stripe Account Links return (?connected=1 or ?refresh=1)
  useEffect(() => {
    const connectedParam = searchParams.get("connected");
    const refreshParam = searchParams.get("refresh");

    if (refreshParam === "1") {
      setBanner({
        type: "error",
        message:
          "Your Stripe onboarding link expired or needs refresh. Click 'Set Up Stripe Payouts' to generate a fresh link.",
      });
      setSearchParams({}, { replace: true });
      fetchSummary();
      return;
    }

    if (connectedParam === "1") {
      setBanner({
        type: "success",
        message:
          "Returned from Stripe. Checking your payout account status...",
      });
      setSearchParams({}, { replace: true });
    }

    fetchSummary();
  }, [searchParams, setSearchParams, fetchSummary]);

  const handleDisconnectStripe = async () => {
    try {
      setDisconnecting(true);
      setBanner(null);
      await apiClient.post("/organizer/stripe/disconnect");
      syncUserStripeFlag(false);
      setSummary((prev) => ({
        ...prev,
        stripeConnected: false,
        stripeAccountId: null,
      }));
      setBanner({
        type: "success",
        message: "Stripe payout account disconnected.",
      });
    } catch (err: any) {
      setBanner({
        type: "error",
        message:
          err?.response?.data?.message ||
          "Could not disconnect Stripe right now.",
      });
    } finally {
      setDisconnecting(false);
    }
  };

  const formatMoney = (amount: number) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 2,
    }).format(amount);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-8 pb-10"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-serif text-2xl font-normal tracking-tight text-white sm:text-3xl">
            Payouts &amp; Stripe
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-neutral-400">
            Set up Stripe Connect to receive your{" "}
            <span className="font-semibold text-white">
              {summary.organizerSharePercent}%
            </span>{" "}
            organizer ticket share automatically on each sale.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchSummary}
          disabled={loading}
          className="inline-flex items-center gap-2 self-start rounded-full border border-neutral-800 bg-neutral-900/80 px-4 py-2 text-xs font-medium text-neutral-300 hover:border-neutral-700 hover:text-white transition-colors cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Status Alert Banner */}
      {banner && (
        <div
          className={`flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-xs font-medium ${
            banner.type === "success"
              ? "border-emerald-500/30 bg-emerald-950/40 text-emerald-300"
              : "border-rose-500/30 bg-rose-950/40 text-rose-300"
          }`}
        >
          {banner.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
          )}
          <span>{banner.message}</span>
        </div>
      )}

      {/* Stripe Connection Card */}
      <section className="rounded-3xl border border-neutral-800/90 bg-neutral-950/90 p-6 sm:p-7">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <div
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border ${
                summary.stripeConnected
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                  : "border-amber-500/30 bg-amber-500/10 text-amber-400"
              }`}
            >
              <Wallet className="h-5 w-5" />
            </div>

            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-base font-semibold text-white">
                  Stripe Payout Account
                </h2>
                {summary.stripeConnected ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-400">
                    <CheckCircle2 className="h-3 w-3" />
                    Connected
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-400">
                    Action Required
                  </span>
                )}
              </div>

              <p className="text-xs leading-relaxed text-neutral-400 max-w-xl">
                {summary.stripeConnected
                  ? `Connected to Stripe${
                      summary.stripeAccountId ? ` (${summary.stripeAccountId})` : ""
                    }. Your 88% net share splits automatically on every ticket checkout.`
                  : "Complete Stripe Connect onboarding so attendees can buy paid tickets and your 88% share settles straight to your Stripe account."}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {summary.stripeConnected ? (
              <button
                type="button"
                onClick={handleDisconnectStripe}
                disabled={disconnecting}
                className="inline-flex items-center gap-2 rounded-full border border-neutral-800 bg-neutral-900 px-4 py-2.5 text-xs font-semibold text-neutral-300 hover:border-rose-500/40 hover:text-rose-300 transition-colors cursor-pointer disabled:opacity-50"
              >
                <Unlink className="h-3.5 w-3.5" />
                <span>{disconnecting ? "Disconnecting..." : "Disconnect"}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleConnectStripe}
                disabled={connecting}
                className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-red-600 via-rose-500 to-amber-500 px-5 py-3 text-xs font-semibold text-white shadow-[0_0_24px_rgba(239,68,68,0.35)] hover:opacity-95 transition-opacity cursor-pointer disabled:opacity-50"
              >
                <span>
                  {connecting ? "Opening Stripe..." : "Set Up Stripe Payouts"}
                </span>
                <ExternalLink className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Metrics Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-3xl border border-neutral-800/90 bg-neutral-950/90 p-5">
          <div className="flex items-center justify-between text-xs text-neutral-400">
            <span>Net Earnings ({summary.organizerSharePercent}%)</span>
            <ArrowUpRight className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-3 text-2xl font-semibold text-white">
            {formatMoney(summary.totalNetEarnings)}
          </p>
          <p className="mt-1 text-[11px] text-emerald-400">
            Your real-time organizer share
          </p>
        </div>

        <div className="rounded-3xl border border-neutral-800/90 bg-neutral-950/90 p-5">
          <div className="flex items-center justify-between text-xs text-neutral-400">
            <span>Available Balance</span>
            <Wallet className="h-4 w-4 text-amber-400" />
          </div>
          <p className="mt-3 text-2xl font-semibold text-white">
            {formatMoney(summary.availableBalance)}
          </p>
          <p className="mt-1 text-[11px] text-neutral-500">
            Paid out automatically by Stripe
          </p>
        </div>

        <div className="rounded-3xl border border-neutral-800/90 bg-neutral-950/90 p-5">
          <div className="flex items-center justify-between text-xs text-neutral-400">
            <span>Pending Settlement</span>
            <Clock className="h-4 w-4 text-neutral-400" />
          </div>
          <p className="mt-3 text-2xl font-semibold text-white">
            {formatMoney(summary.pendingBalance)}
          </p>
          <p className="mt-1 text-[11px] text-neutral-500">
            Clearing standard Stripe hold
          </p>
        </div>

        <div className="rounded-3xl border border-neutral-800/90 bg-neutral-950/90 p-5">
          <div className="flex items-center justify-between text-xs text-neutral-400">
            <span>Revenue Split</span>
            <Percent className="h-4 w-4 text-amber-400" />
          </div>
          <p className="mt-3 text-2xl font-semibold text-white">
            {summary.organizerSharePercent}% / {summary.platformFeePercent}%
          </p>
          <p className="mt-1 text-[11px] text-neutral-500">
            You keep {summary.organizerSharePercent}% · Randevu fee{" "}
            {summary.platformFeePercent}%
          </p>
        </div>
      </section>

      {/* Settlement Ledger */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-lg font-normal text-white">
            Settlement Ledger
          </h2>
          <span className="text-xs text-neutral-500">
            Gross Sales: {formatMoney(summary.totalGrossSales)}
          </span>
        </div>

        <div className="overflow-hidden rounded-3xl border border-neutral-800/90 bg-neutral-950/90">
          {summary.transactions.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-medium text-neutral-300">
                No payouts recorded yet
              </p>
              <p className="mt-1 text-xs text-neutral-500">
                Once attendees purchase tickets to your events, your 88% net
                settlements will appear here.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-neutral-800/80 text-neutral-400">
                  <tr>
                    <th className="px-5 py-3.5 font-medium">Event</th>
                    <th className="px-5 py-3.5 font-medium">Gross</th>
                    <th className="px-5 py-3.5 font-medium">
                      Platform Fee ({summary.platformFeePercent}%)
                    </th>
                    <th className="px-5 py-3.5 font-medium">
                      Net Payout ({summary.organizerSharePercent}%)
                    </th>
                    <th className="px-5 py-3.5 font-medium">Status</th>
                    <th className="px-5 py-3.5 font-medium">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-800/60 text-neutral-200">
                  {summary.transactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-neutral-900/40">
                      <td className="px-5 py-4 font-medium text-white">
                        {tx.eventTitle}
                      </td>
                      <td className="px-5 py-4 text-neutral-300">
                        {formatMoney(tx.grossAmount)}
                      </td>
                      <td className="px-5 py-4 text-neutral-400">
                        -{formatMoney(tx.platformFee)}
                      </td>
                      <td className="px-5 py-4 font-semibold text-emerald-400">
                        {formatMoney(tx.netAmount)}
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            tx.status === "PAID"
                              ? "bg-emerald-500/10 text-emerald-400"
                              : tx.status === "PROCESSING"
                              ? "bg-amber-500/10 text-amber-400"
                              : "bg-neutral-800 text-neutral-300"
                          }`}
                        >
                          {tx.status}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-neutral-400">
                        {new Date(tx.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </motion.div>
  );
};

export default PayoutsPage;
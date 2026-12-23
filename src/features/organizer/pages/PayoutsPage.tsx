import React, { useEffect, useState, useCallback, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Unlink,
  LayoutDashboard,
} from "lucide-react";
import { apiClient } from "@/lib/api-client";
import { useAuth } from "@/context/AuthContext";

interface PayoutTransaction {
  id: string;
  eventTitle: string;
  buyerName?: string | null;
  grossAmount: number;
  platformFee: number;
  netAmount: number;
  status: "PAID" | "PENDING" | "PROCESSING";
  createdAt: string;
}

interface PayoutSummary {
  stripeConnected: boolean;
  chargesEnabled: boolean;
  payoutsEnabled: boolean;
  stripeAccountId?: string | null;
  currency: string;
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
  chargesEnabled: false,
  payoutsEnabled: false,
  stripeAccountId: null,
  currency: "USD",
  availableBalance: 0,
  pendingBalance: 0,
  totalNetEarnings: 0,
  totalGrossSales: 0,
  platformFeePercent: 12,
  organizerSharePercent: 88,
  transactions: [],
};

const getErrorMessage = (err: unknown, fallback: string) => {
  if (err instanceof Error && err.message) return err.message;
  const anyErr = err as { response?: { data?: { message?: string } }; message?: string };
  return anyErr?.response?.data?.message || anyErr?.message || fallback;
};

export const PayoutsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, token, setAuthSession } = useAuth();

  const [summary, setSummary] = useState<PayoutSummary>(DEFAULT_SUMMARY);
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [openingDashboard, setOpeningDashboard] = useState(false);

  // GET /organizer/stripe/dashboard-link. Open the tab first so popup blockers allow it.
  const openStripeDashboard = async () => {
    const tab = window.open("", "_blank");
    try {
      setOpeningDashboard(true);
      const res = await apiClient.get("/organizer/stripe/dashboard-link");
      const url: string | undefined = res.data?.data?.url || res.data?.url;
      if (!url) throw new Error("Stripe didn't return a dashboard link. Try again.");
      if (tab) tab.location.href = url;
      else window.location.href = url;
    } catch (err) {
      tab?.close();
      setBanner({ type: "error", message: err instanceof Error && err.message ? err.message : "Couldn't open Stripe. Try again." });
    } finally {
      setOpeningDashboard(false);
    }
  };
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const userRef = useRef(user);
  const tokenRef = useRef(token);
  userRef.current = user;
  tokenRef.current = token;

  const syncUserStripeFlag = useCallback(
    (connected: boolean) => {
      const currentUser = userRef.current;
      const currentToken = tokenRef.current;
      if (currentUser && currentToken && currentUser.stripeAdded !== connected) {
        setAuthSession(currentToken, { ...currentUser, stripeAdded: connected });
      }
    },
    [setAuthSession]
  );

  const fetchSummary = useCallback(async () => {
    try {
      setLoading(true);
      const res = await apiClient.get("/organizer/payouts/summary");
      const raw = res.data?.data || res.data || {};

      const hasAccount = Boolean(raw.stripeAccountId);
      const connected = Boolean(
        raw.stripeConnected ?? (hasAccount && (raw.chargesEnabled ?? true))
      );
      const platformFeePercent = Number(raw.platformFeePercent ?? 12);

      setSummary({
        stripeConnected: connected,
        chargesEnabled: Boolean(raw.chargesEnabled ?? connected),
        payoutsEnabled: Boolean(raw.payoutsEnabled ?? connected),
        stripeAccountId: raw.stripeAccountId || null,
        currency: String(raw.currency || "USD").toUpperCase(),
        availableBalance: Number(raw.availableBalance || 0),
        pendingBalance: Number(raw.pendingBalance || 0),
        totalNetEarnings: Number(raw.totalNetEarnings || 0),
        totalGrossSales: Number(raw.totalGrossSales || 0),
        platformFeePercent,
        organizerSharePercent: Number(
          raw.organizerSharePercent ?? Math.max(0, 100 - platformFeePercent)
        ),
        transactions: Array.isArray(raw.transactions) ? raw.transactions : [],
      });

      syncUserStripeFlag(connected);
    } catch (err) {
      setBanner({
        type: "error",
        message: getErrorMessage(err, "Failed to load payout summary."),
      });
    } finally {
      setLoading(false);
    }
  }, [syncUserStripeFlag]);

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
    } catch (err) {
      setConnecting(false);
      setBanner({
        type: "error",
        message: getErrorMessage(err, "Could not start Stripe onboarding."),
      });
    }
  }, []);

  // Guards against StrictMode's double effect run requesting two Stripe links.
  const refreshHandledRef = useRef(false);

  useEffect(() => {
    const connectedParam = searchParams.get("connected");
    const refreshParam = searchParams.get("refresh");

    if (refreshParam === "1") {
      // Stripe sends organizers here when the onboarding link expired:
      // request a fresh link and send them straight back to Stripe.
      setSearchParams({}, { replace: true });
      if (!refreshHandledRef.current) {
        refreshHandledRef.current = true;
        handleConnectStripe();
        // Set after the call: handleConnectStripe clears the banner synchronously.
        setBanner({
          type: "success",
          message: "Your Stripe onboarding link expired. Opening a fresh one...",
        });
      }
      return;
    } else if (connectedParam === "1") {
      setBanner({
        type: "success",
        message:
          "Returned from Stripe. Syncing your payout account status...",
      });
      setSearchParams({}, { replace: true });
    }

    fetchSummary();
  }, [searchParams, setSearchParams, fetchSummary, handleConnectStripe]);

  const handleDisconnectStripe = async () => {
    try {
      setDisconnecting(true);
      setBanner(null);
      await apiClient.post("/organizer/stripe/disconnect");
      syncUserStripeFlag(false);
      setSummary((prev) => ({
        ...prev,
        stripeConnected: false,
        chargesEnabled: false,
        payoutsEnabled: false,
        stripeAccountId: null,
      }));
      setBanner({
        type: "success",
        message: "Stripe payout account disconnected.",
      });
    } catch (err) {
      setBanner({
        type: "error",
        message: getErrorMessage(err, "Could not disconnect Stripe right now."),
      });
    } finally {
      setDisconnecting(false);
    }
  };

  const formatMoney = (amount: number) => {
    try {
      return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: summary.currency || "USD",
        minimumFractionDigits: 2,
      }).format(amount);
    } catch {
      return `${summary.currency} ${amount.toFixed(2)}`;
    }
  };

  const isFullyReady =
    summary.stripeConnected && summary.chargesEnabled && summary.payoutsEnabled;

  const labelCls = "text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500";
  const accountState = isFullyReady
    ? { label: "Connected", cls: "bg-emerald-400 text-black" }
    : summary.stripeAccountId
      ? { label: "Verification pending", cls: "bg-amber-300 text-black" }
      : { label: "Not set up", cls: "border border-white/20 text-neutral-300" };

  const stats = [
    {
      k: "Your earnings",
      v: formatMoney(summary.totalNetEarnings),
      sub: `${summary.organizerSharePercent}% of ${formatMoney(summary.totalGrossSales)} in sales`,
    },
    { k: "Available", v: formatMoney(summary.availableBalance), sub: "Stripe pays this out on its schedule" },
    { k: "Pending", v: formatMoney(summary.pendingBalance), sub: "Still inside Stripe's standard hold" },
    {
      k: "Split",
      v: `${summary.organizerSharePercent} / ${summary.platformFeePercent}`,
      sub: `You keep ${summary.organizerSharePercent}%. Buyers pay the ticket price only.`,
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
      className="mx-auto max-w-6xl space-y-10 pb-10"
    >
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className={labelCls}>Money</p>
          <h1 className="mt-2 font-serif text-4xl leading-none text-white sm:text-5xl">Payouts</h1>
        </div>
        <button
          type="button"
          onClick={fetchSummary}
          disabled={loading}
          className="inline-flex items-center gap-2 self-start border border-white/15 px-4 py-3 text-[13px] font-bold text-white transition-colors hover:border-white/40 disabled:opacity-50 sm:self-auto"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {banner && (
        <div
          role="status"
          className={`flex items-center gap-3 border px-4 py-3 text-[13px] ${
            banner.type === "success"
              ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-300"
              : "border-[#E8202A]/40 bg-[#E8202A]/10 text-[#ff4d55]"
          }`}
        >
          {banner.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{banner.message}</span>
        </div>
      )}

      {/* Stripe account */}
      <section
        className={`flex flex-col gap-6 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8 ${
          isFullyReady ? "border border-white/10" : "bg-[#f4efe6] text-black"
        }`}
      >
        <div className="max-w-xl">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className={`font-serif text-3xl leading-none ${isFullyReady ? "text-white" : "text-black"}`}>
              Stripe account
            </h2>
            <span className={`px-2 py-1 text-[10px] font-bold uppercase tracking-[0.15em] ${accountState.cls}`}>
              {loading && !summary.stripeAccountId ? "Checking" : accountState.label}
            </span>
          </div>
          <p className={`mt-3 text-[14px] leading-relaxed ${isFullyReady ? "text-neutral-400" : "text-black/70"}`}>
            {isFullyReady
              ? `Paid ticket sales settle straight to your Stripe account${
                  summary.stripeAccountId ? ` (${summary.stripeAccountId})` : ""
                }, with your ${summary.organizerSharePercent}% split out on every order.`
              : summary.stripeAccountId
                ? `Account ${summary.stripeAccountId} is linked, but Stripe still needs a few details before it can pay you.`
                : "Connect Stripe to sell paid tickets. Free events work without it."}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {summary.stripeAccountId && (
            <button
              type="button"
              onClick={openStripeDashboard}
              disabled={openingDashboard}
              className={`inline-flex items-center gap-2 px-4 py-3 text-[13px] font-bold transition-colors disabled:opacity-60 ${
                isFullyReady
                  ? "border border-white/15 text-white hover:border-white/40"
                  : "border border-black/20 text-black hover:border-black/50"
              }`}
            >
              <LayoutDashboard className="h-4 w-4" />
              {openingDashboard ? "Opening Stripe…" : "Stripe dashboard"}
            </button>
          )}
          {summary.stripeConnected ? (
            <button
              type="button"
              onClick={() => {
                if (window.confirm("Disconnect Stripe? You won't be able to sell paid tickets until you reconnect.")) {
                  handleDisconnectStripe();
                }
              }}
              disabled={disconnecting}
              className="inline-flex items-center gap-2 border border-white/15 px-4 py-3 text-[13px] font-bold text-neutral-300 transition-colors hover:border-[#E8202A] hover:text-[#ff4d55] disabled:opacity-50"
            >
              <Unlink className="h-4 w-4" />
              {disconnecting ? "Disconnecting…" : "Disconnect"}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleConnectStripe}
              disabled={connecting}
              className="inline-flex items-center gap-2 bg-[#E8202A] px-5 py-3 text-[13px] font-bold text-white transition-colors hover:bg-[#ff2f39] disabled:opacity-60"
            >
              {connecting
                ? "Opening Stripe…"
                : summary.stripeAccountId
                  ? "Finish Stripe setup"
                  : "Connect Stripe"}
              <ExternalLink className="h-4 w-4" />
            </button>
          )}
        </div>
      </section>

      {/* Numbers */}
      <section className="grid grid-cols-2 gap-px border border-white/10 bg-white/10 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.k} className="bg-[#0b0b0c] p-5">
            <p className={labelCls}>{s.k}</p>
            <p className="mt-3 font-serif text-3xl leading-none tabular-nums text-white sm:text-4xl">
              {loading ? <span className="text-neutral-700">—</span> : s.v}
            </p>
            <p className="mt-3 text-[12px] leading-snug text-neutral-500">{s.sub}</p>
          </div>
        ))}
      </section>

      {/* Ledger */}
      <section>
        <div className="mb-4">
          <p className={labelCls}>Ledger</p>
          <h2 className="mt-1 font-serif text-3xl leading-none text-white">Paid orders</h2>
        </div>

        {summary.transactions.length === 0 ? (
          <p className="border border-dashed border-white/10 px-6 py-12 text-center text-[13px] text-neutral-500">
            {loading
              ? "Loading…"
              : `No paid orders yet. Each sale shows up here with your ${summary.organizerSharePercent}% share.`}
          </p>
        ) : (
          <div className="overflow-x-auto border border-white/10">
            <table className="w-full min-w-[720px] text-left">
              <thead>
                <tr className="border-b border-white/10">
                  {["Event", "Buyer", "Gross", `Fee ${summary.platformFeePercent}%`, "You get", "Date"].map((h, i) => (
                    <th key={h} className={`px-5 py-3 ${labelCls} ${i >= 2 && i <= 4 ? "text-right" : ""}`}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {summary.transactions.map((tx) => (
                  <tr key={tx.id} className="transition-colors hover:bg-white/[0.02]">
                    <td className="max-w-[240px] truncate px-5 py-3.5 text-[14px] font-semibold text-white">
                      {tx.eventTitle}
                    </td>
                    <td className="max-w-[200px] truncate px-5 py-3.5 text-[13px] text-neutral-400">
                      {tx.buyerName || "—"}
                    </td>
                    <td className="px-5 py-3.5 text-right text-[13px] tabular-nums text-neutral-300">
                      {formatMoney(Number(tx.grossAmount) || 0)}
                    </td>
                    <td className="px-5 py-3.5 text-right text-[13px] tabular-nums text-neutral-500">
                      −{formatMoney(Number(tx.platformFee) || 0)}
                    </td>
                    <td className="px-5 py-3.5 text-right text-[14px] font-semibold tabular-nums text-white">
                      {formatMoney(Number(tx.netAmount) || 0)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-[13px] text-neutral-400">
                      {new Date(tx.createdAt).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </motion.div>
  );
};

export default PayoutsPage;
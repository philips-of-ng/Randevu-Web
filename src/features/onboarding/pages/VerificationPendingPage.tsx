import React from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Clock, ShieldCheck } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

export const VerificationPendingPage: React.FC = () => {
  const navigate = useNavigate();
  const { logout } = useAuth();

  const handleBackToHome = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="flex flex-1 flex-col justify-between py-6 lg:flex-initial lg:gap-12"
    >
      <section className="flex flex-col items-center text-center pt-8 space-y-5">
        <div className="relative flex h-24 w-24 items-center justify-center rounded-full border border-amber-500/30 bg-amber-500/10 text-amber-400 shadow-[0_0_30px_rgba(245,158,11,0.2)]">
          <Clock className="h-10 w-10" />
        </div>

        <div className="space-y-2 max-w-sm">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-neutral-800 bg-neutral-900 px-3 py-1 text-[11px] font-semibold text-neutral-300">
            <ShieldCheck className="h-3.5 w-3.5 text-amber-400" />
            Under Review
          </span>

          <h1 className="font-serif text-3xl font-normal leading-[1.15] tracking-tight text-white">
            Your ID is under verification
          </h1>

          <p className="text-xs sm:text-sm leading-relaxed text-neutral-400 pt-1">
            We&apos;ve received your identification documents. Our team is
            reviewing your submission and will notify you once your organizer
            account is approved.
          </p>
        </div>
      </section>

      <footer className="pt-8 pb-2 lg:pt-0 lg:pb-0">
        <button
          type="button"
          onClick={handleBackToHome}
          className="w-full rounded-full bg-white py-4 text-center text-sm font-semibold text-black shadow-lg transition-colors hover:bg-neutral-200 cursor-pointer"
        >
          Back to Login
        </button>
      </footer>
    </motion.div>
  );
};

export default VerificationPendingPage;
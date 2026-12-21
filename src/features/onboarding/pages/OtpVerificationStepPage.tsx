import React, { useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { OnboardingContinueButton } from "../components/ContinueBtn";
import { useOnboarding } from "@/context/OnboardingContext";

const OTP_LENGTH = 6;

export const OtpVerificationStepPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { data, verifyOtp, sendOtp, isSubmitting } = useOnboarding();

  // Set when a later step bounced back here because the email verification expired.
  const navState = (location.state as { returnTo?: string; notice?: string } | null) || {};

  const [otp, setOtp] = useState<string[]>(() => {
    if (typeof data.otp === "string" && data.otp.length === OTP_LENGTH) {
      return data.otp.split("");
    }
    return Array(OTP_LENGTH).fill("");
  });

  const [error, setError] = useState<string | null>(null);
  const [resendNotice, setResendNotice] = useState<string | null>(
    navState.notice || null
  );
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  const emailDisplay = (() => {
    const email = typeof data.email === "string" ? data.email : "";
    const [name, domain] = email.split("@");
    if (!name || !domain) return email || "your email";
    const visible = name.length <= 2 ? name.slice(0, 1) : name.slice(0, 2);
    return `${visible}***@${domain}`;
  })();

  const handleChange = (index: number, value: string) => {
    const cleanVal = value.replace(/\D/g, "");
    if (!cleanVal) {
      const nextOtp = [...otp];
      nextOtp[index] = "";
      setOtp(nextOtp);
      return;
    }

    const nextOtp = [...otp];
    if (cleanVal.length > 1) {
      const chars = cleanVal.slice(0, OTP_LENGTH).split("");
      chars.forEach((c, i) => {
        if (i < OTP_LENGTH) nextOtp[i] = c;
      });
      setOtp(nextOtp);
      const focusIdx = Math.min(chars.length, OTP_LENGTH - 1);
      inputRefs.current[focusIdx]?.focus();
      return;
    }

    nextOtp[index] = cleanVal.slice(-1);
    setOtp(nextOtp);
    if (error) setError(null);

    if (index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleContinue = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    const code = otp.join("");
    if (code.length < OTP_LENGTH) {
      setError(`Please enter the complete ${OTP_LENGTH}-digit code`);
      return;
    }

    setError(null);
    setResendNotice(null);

    try {
      await verifyOtp(code);
      navigate(navState.returnTo || "/onboarding/step-6", { replace: Boolean(navState.returnTo) });
    } catch (err: any) {
      setError(err?.message || `Invalid or expired ${OTP_LENGTH}-digit code`);
    }
  };

  const handleResend = async () => {
    if (!data.email) return;
    setError(null);
    setResendNotice(null);
    try {
      await sendOtp(String(data.email), undefined, "email");
      setOtp(Array(OTP_LENGTH).fill(""));
      setResendNotice(`New code sent to ${data.email}`);
    } catch (err: any) {
      setError(err?.message || "Failed to resend the code");
    }
  };

  const isComplete = otp.every((digit) => digit !== "");

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -16 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="flex flex-1 flex-col justify-between lg:flex-initial lg:gap-8"
    >
      {/* Title & OTP Inputs */}
      <section className="flex flex-col pt-6 lg:pt-0">
        <motion.h1
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.05 }}
          className="font-serif text-3xl font-normal leading-[1.15] tracking-tight text-white sm:text-4xl"
        >
          We just emailed you a {OTP_LENGTH}-digit code
        </motion.h1>
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.1 }}
          className="mt-3 text-sm text-neutral-400"
        >
          Enter the code sent to {emailDisplay}. It expires in a few minutes.
        </motion.p>

        {/* Dev OTP Helper Pill (Only appears if backend sends devOtp in non-prod) */}
        {data.devOtp && (
          <div className="mt-3">
            <button
              type="button"
              onClick={() =>
                setOtp(String(data.devOtp).slice(0, OTP_LENGTH).split(""))
              }
              className="rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 font-sans text-xs tabular-nums text-amber-400 hover:bg-amber-500/20 transition-colors"
            >
              Dev OTP: {String(data.devOtp)} (click to fill)
            </button>
          </div>
        )}

        <form onSubmit={handleContinue} className="mt-10 flex flex-col items-center">
          {/* 6 Circular PIN Slots */}
          <div className="flex items-center justify-center gap-2 sm:gap-3">
            {otp.map((digit, idx) => {
              const isFilled = Boolean(digit);
              return (
                <motion.div
                  key={idx}
                  initial={{ opacity: 0, scale: 0.7 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{
                    type: "spring",
                    stiffness: 300,
                    damping: 20,
                    delay: 0.12 + idx * 0.04,
                  }}
                  className={`relative flex h-12 w-12 items-center justify-center rounded-full border transition-all duration-200 sm:h-14 sm:w-14 ${
                    isFilled
                      ? "border-neutral-500 bg-neutral-900 shadow-[0_0_16px_rgba(255,255,255,0.08)]"
                      : "border-neutral-800 bg-neutral-900/60"
                  } focus-within:border-neutral-400 focus-within:ring-1 focus-within:ring-neutral-400`}
                >
                  <input
                    ref={(el) => {
                      inputRefs.current[idx] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    maxLength={OTP_LENGTH}
                    value={digit}
                    autoFocus={idx === 0}
                    onChange={(e) => handleChange(idx, e.target.value)}
                    onKeyDown={(e) => handleKeyDown(idx, e)}
                    className="h-full w-full bg-transparent text-center font-sans text-lg font-semibold tabular-nums text-white outline-none caret-neutral-400 sm:text-xl"
                  />
                </motion.div>
              );
            })}
          </div>

          <AnimatePresence>
            {error && (
              <motion.p
                initial={{ opacity: 0, y: -6, height: 0 }}
                animate={{ opacity: 1, y: 0, height: "auto" }}
                exit={{ opacity: 0, y: -6, height: 0 }}
                transition={{ duration: 0.2 }}
                className="mt-4 text-center text-xs font-medium text-rose-500"
              >
                {error}
              </motion.p>
            )}
            {resendNotice && !error && (
              <motion.p
                initial={{ opacity: 0, y: -6, height: 0 }}
                animate={{ opacity: 1, y: 0, height: "auto" }}
                exit={{ opacity: 0, y: -6, height: 0 }}
                transition={{ duration: 0.2 }}
                className="mt-4 text-center text-xs font-medium text-emerald-400"
              >
                {resendNotice}
              </motion.p>
            )}
          </AnimatePresence>

          {/* Switch Delivery Channel */}
          <motion.button
            type="button"
            disabled={isSubmitting}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.35, delay: 0.3 }}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={handleResend}
            className="mt-8 text-sm font-semibold text-neutral-300 underline underline-offset-4 transition-colors hover:text-white disabled:opacity-50"
          >
            Resend code
          </motion.button>
          <button
            type="button"
            onClick={() => navigate("/onboarding/step-4")}
            className="mt-3 text-xs text-neutral-500 underline-offset-4 transition-colors hover:text-neutral-300 hover:underline"
          >
            Wrong email? Change it
          </button>
        </form>
      </section>

      {/* Continue Action */}
      <motion.footer
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.25 }}
        className="pt-6 pb-2 lg:pt-0 lg:pb-0"
      >
        <OnboardingContinueButton
          type="button"
          onClick={handleContinue}
          disabled={!isComplete}
          loading={isSubmitting}
        />
      </motion.footer>
    </motion.div>
  );
};

export default OtpVerificationStepPage;
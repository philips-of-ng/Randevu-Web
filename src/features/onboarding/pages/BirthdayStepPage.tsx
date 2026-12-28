import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { OnboardingContinueButton } from "../components/ContinueBtn";
import { useOnboarding } from "@/context/OnboardingContext";
import BirthdayInput from "@/components/BirthdayInput";
import { parseStoredBirthday, validateBirthday, type BirthdayParts } from "@/lib/dates";

export const BirthdayStepPage: React.FC = () => {
  const navigate = useNavigate();
  const { data, updateData } = useOnboarding();

  const [parts, setParts] = useState<BirthdayParts>(
    () => parseStoredBirthday(typeof data.birthday === "string" ? data.birthday : null) || { month: "", day: "", year: "" },
  );
  const [error, setError] = useState<string | null>(null);

  const handleContinue = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const result = validateBirthday(parts);
    if ("error" in result) {
      setError(result.error);
      return;
    }
    setError(null);
    updateData({
      birthday: result.value,
      birthDay: parts.day,
      birthMonth: parts.month,
      birthYear: parts.year,
    });
    navigate("/onboarding/step-4");
  };

  const isComplete = parts.day.length >= 1 && parts.month.length >= 1 && parts.year.length === 4;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -16 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="flex flex-1 flex-col justify-between lg:flex-initial lg:gap-8"
    >
      {/* Title & Date Inputs */}
      <section className="flex flex-col pt-6 lg:pt-0">
        <motion.h1
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.05 }}
          className="font-serif text-3xl font-normal leading-[1.15] tracking-tight text-white sm:text-4xl"
        >
          When is your birthday?
        </motion.h1>
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.1 }}
          className="mt-3 text-sm text-neutral-400"
        >
          We only need this to suggest appropriate parties for you.
        </motion.p>

        <form onSubmit={handleContinue} className="mt-8 space-y-3">
          <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.35, delay: 0.15 }}>
            <BirthdayInput
              value={parts}
              onChange={(next) => {
                setParts(next);
                if (error) setError(null);
              }}
              invalid={Boolean(error)}
              autoFocus
            />
            <p className="mt-2 text-center text-[11px] text-neutral-500">Month / Day / Year</p>
          </motion.div>

          {/* Smooth error pop */}
          <AnimatePresence>
            {error && (
              <motion.p
                initial={{ opacity: 0, y: -6, height: 0 }}
                animate={{ opacity: 1, y: 0, height: "auto" }}
                exit={{ opacity: 0, y: -6, height: 0 }}
                transition={{ duration: 0.2 }}
                className="text-center text-xs font-medium text-rose-500"
              >
                {error}
              </motion.p>
            )}
          </AnimatePresence>
        </form>
      </section>

      {/* Continue Action */}
      <motion.footer
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.2 }}
        className="pt-6 pb-2 lg:pt-0 lg:pb-0"
      >
        <OnboardingContinueButton
          type="button"
          onClick={handleContinue}
          disabled={!isComplete}
        />
      </motion.footer>
    </motion.div>
  );
};

export default BirthdayStepPage;
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Upload, FileCheck2, ShieldCheck, AlertCircle } from "lucide-react";
import { apiClient } from "@/lib/api-client";
import { OnboardingContinueButton } from "../components/ContinueBtn";
import { useOnboarding } from "@/context/OnboardingContext";

const ID_TYPES = [
  { value: "NIN", label: "National Identification Number (NIN)" },
  { value: "PASSPORT", label: "International Passport" },
  { value: "DRIVERS_LICENSE", label: "Driver's License" },
  { value: "VOTERS_CARD", label: "Voter's Card" },
];

export const OrganizerKycStepPage: React.FC = () => {
  const navigate = useNavigate();
  const { resetData } = useOnboarding();

  const [idType, setIdType] = useState("NIN");
  const [idNumber, setIdNumber] = useState("");
  const [documentFile, setDocumentFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!idNumber.trim()) {
      setError("Please enter your ID number.");
      return;
    }

    if (!documentFile) {
      setError("Please upload a clear photo or scan of your ID.");
      return;
    }

    try {
      setIsSubmitting(true);

      const formData = new FormData();
      formData.append("idType", idType);
      formData.append("idNumber", idNumber.trim());
      formData.append("document", documentFile);

      await apiClient.post("/organizer/kyc", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      resetData();
      navigate("/onboarding/verification-pending", { replace: true });
    } catch (err: any) {
      setError(
        err?.response?.data?.message ||
          "Could not submit your ID for verification. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <motion.form
      onSubmit={handleSubmit}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -16 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="flex flex-1 flex-col justify-between lg:flex-initial lg:gap-8"
    >
      <section className="flex flex-col pt-4 lg:pt-0 space-y-5">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-[11px] font-semibold text-amber-400">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Organizer Identity Verification</span>
          </div>
          <h1 className="font-serif text-3xl font-normal leading-[1.15] tracking-tight text-white sm:text-4xl">
            Verify your identity
          </h1>
          <p className="text-xs sm:text-sm text-neutral-400">
            Upload a valid government-issued ID so we can verify your organizer
            account before you host events.
          </p>
        </div>

        {/* ID Type */}
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-neutral-300">
            ID Document Type
          </label>
          <select
            value={idType}
            onChange={(e) => setIdType(e.target.value)}
            className="w-full rounded-2xl border border-neutral-800 bg-neutral-900/80 px-4 py-3.5 text-xs font-medium text-white outline-none focus:border-neutral-600 cursor-pointer"
          >
            {ID_TYPES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </div>

        {/* ID Number */}
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-neutral-300">
            ID Number
          </label>
          <input
            type="text"
            value={idNumber}
            onChange={(e) => setIdNumber(e.target.value)}
            placeholder="Enter your ID number"
            className="w-full rounded-2xl border border-neutral-800 bg-neutral-900/80 px-4 py-3.5 text-xs font-medium text-white placeholder-neutral-500 outline-none focus:border-neutral-600"
          />
        </div>

        {/* File Upload */}
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-neutral-300">
            Upload ID Photo / Scan
          </label>
          <label className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-neutral-700 bg-neutral-900/40 px-4 py-6 text-center hover:border-neutral-500 transition-colors cursor-pointer">
            {documentFile ? (
              <>
                <FileCheck2 className="h-6 w-6 text-emerald-400" />
                <span className="text-xs font-semibold text-white truncate max-w-full">
                  {documentFile.name}
                </span>
                <span className="text-[11px] text-neutral-400">
                  Click to replace file
                </span>
              </>
            ) : (
              <>
                <Upload className="h-6 w-6 text-neutral-400" />
                <span className="text-xs font-semibold text-neutral-200">
                  Tap to upload ID image or PDF
                </span>
                <span className="text-[11px] text-neutral-500">
                  JPG, PNG, or PDF (max 10MB)
                </span>
              </>
            )}
            <input
              type="file"
              accept="image/*,.pdf"
              onChange={(e) => setDocumentFile(e.target.files?.[0] || null)}
              className="hidden"
            />
          </label>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}
      </section>

      <footer className="pt-6 pb-2 lg:pt-0 lg:pb-0">
        <OnboardingContinueButton
          type="submit"
          disabled={isSubmitting || !idNumber.trim() || !documentFile}
        />
      </footer>
    </motion.form>
  );
};

export default OrganizerKycStepPage;
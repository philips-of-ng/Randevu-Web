import React from "react";

interface OnboardingContinueButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label?: string;
  loading?: boolean;
}

export const OnboardingContinueButton: React.FC<OnboardingContinueButtonProps> = ({
  label = "Continue",
  disabled = false,
  loading = false,
  className = "",
  ...props
}) => {
  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={`group relative flex w-full items-center justify-center gap-2 overflow-hidden rounded-full bg-gradient-to-r from-[#E8202A] via-[#f04a2a] to-[#f59a3a] px-6 py-4 text-base font-semibold text-white shadow-[0_12px_30px_rgba(232,32,42,0.25)] transition-all hover:brightness-110 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none ${className}`}
    >
      <span>{loading ? "Please wait..." : label}</span>
      {!loading && (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth={2}
          stroke="currentColor"
          className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" />
        </svg>
      )}
    </button>
  );
};
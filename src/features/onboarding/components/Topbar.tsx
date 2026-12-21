import React from "react";

interface OnboardingHeaderProps {
  currentStep: number;
  totalSteps?: number;
  onBack?: () => void;
}

export const OnboardingHeader: React.FC<OnboardingHeaderProps> = ({
  currentStep,
  totalSteps = 8,
  onBack,
}) => {
  const progress = Math.max(0, Math.min(100, (currentStep / totalSteps) * 100));

  return (
    <header className="flex w-full items-center justify-between gap-4 py-4">
      <button
        type="button"
        onClick={onBack}
        className="rounded-full border border-neutral-800 bg-neutral-900/60 px-4 py-1.5 text-xs font-medium text-neutral-300 transition-colors hover:border-red-500/40 hover:text-white active:scale-95"
      >
        Back
      </button>

      <div className="flex min-w-0 flex-1 flex-col items-end gap-2">
        <span className="font-sans text-sm font-semibold tracking-wider tabular-nums text-amber-400">
          {currentStep}/{totalSteps}
        </span>
        <div className="h-1.5 w-full max-w-[180px] overflow-hidden rounded-full bg-neutral-900">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#E8202A] to-amber-400 transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </header>
  );
};
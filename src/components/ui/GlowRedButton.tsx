import React from 'react';

interface GlowRedButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
}

export const GlowRedButton: React.FC<GlowRedButtonProps> = ({
  label,
  className = '',
  ...props
}) => {
  return (
    <div className="relative inline-block group">
      <div className="absolute -inset-0.5 rounded-xl bg-gradient-to-r from-[#E8202A] via-[#ff4d2e] to-[#ff8a3d] opacity-55 blur-md transition duration-300 group-hover:opacity-100" />
      <button
        className={`relative inline-flex items-center justify-center rounded-xl bg-gradient-to-b from-[#ff3a2f] via-[#E8202A] to-[#a90f18] px-4 py-2 text-xs font-semibold tracking-wide text-white shadow-[0_10px_30px_rgba(232,32,42,0.28)] transition-all duration-200 hover:brightness-110 active:scale-95 disabled:opacity-60 ${className}`}
        {...props}
      >
        {label}
      </button>
    </div>
  );
};

export default GlowRedButton;
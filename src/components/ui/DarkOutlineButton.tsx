import React from 'react';

interface DarkOutlineButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  icon?: React.ReactNode;
}

export const DarkOutlineButton: React.FC<DarkOutlineButtonProps> = ({
  label,
  icon,
  className = '',
  ...props
}) => {
  return (
    <button
      className={`inline-flex items-center gap-2 rounded-xl border border-red-600/50 bg-black/50 px-3.5 py-2 text-xs font-medium text-white backdrop-blur-sm transition-all duration-200 hover:border-red-400 hover:bg-red-950/25 hover:text-white active:scale-95 ${className}`}
      {...props}
    >
      <span>{label}</span>
      {icon && <span className="text-neutral-300">{icon}</span>}
    </button>
  );
};

export default DarkOutlineButton;
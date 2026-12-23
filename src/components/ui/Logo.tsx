import React from "react";
import { Link } from "react-router-dom";

const SIZES = {
  sm: "text-xl",
  md: "text-[26px]",
  lg: "text-4xl",
} as const;

/**
 * The Randevu wordmark: "Randévu" in the serif face with a red full stop.
 * `mark` renders the compact "R." used where space is tight (collapsed sidebar).
 */
export const Logo: React.FC<{
  size?: keyof typeof SIZES;
  to?: string;
  mark?: boolean;
  className?: string;
}> = ({ size = "md", to, mark = false, className = "" }) => {
  const content = (
    <span className={`select-none font-serif leading-none tracking-tight text-white ${SIZES[size]} ${className}`}>
      {mark ? "R" : "Randévu"}
      <span className="text-[#E8202A]">.</span>
    </span>
  );
  return to ? (
    <Link to={to} aria-label="Randevu home" className="inline-flex items-center">
      {content}
    </Link>
  ) : (
    <span role="img" aria-label="Randevu" className="inline-flex items-center">
      {content}
    </span>
  );
};

export default Logo;

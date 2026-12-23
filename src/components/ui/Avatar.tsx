import React from "react";

/** Profile photo, or initials on the cream brand tone when there is none. */
export const Avatar: React.FC<{ name?: string; src?: string | null; size?: number; className?: string }> = ({
  name,
  src,
  size = 36,
  className = "",
}) => {
  const initials =
    (name || "")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join("") || "R";
  return src ? (
    <img
      src={src}
      alt=""
      style={{ width: size, height: size }}
      className={`shrink-0 rounded-full object-cover ring-1 ring-white/10 ${className}`}
    />
  ) : (
    <span
      aria-hidden="true"
      style={{ width: size, height: size, fontSize: size * 0.38 }}
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-[#f4efe6] font-serif text-black ${className}`}
    >
      {initials}
    </span>
  );
};

export default Avatar;

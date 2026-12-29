import React from "react";
import { Link, NavLink } from "react-router-dom";
import Logo from "./Logo";

const LINKS = [
  { label: "Discover", to: "/events" },
  { label: "My tickets", to: "/tickets/find" },
  { label: "Help", to: "/help" },
  { label: "Host an event", to: "/onboarding" },
];

/** Landing page header. Matches the signed-out header on Discover. Only signed-out visitors see the landing page. */
export const Navbar: React.FC = () => (
  <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-[#0b0b0c]/85 backdrop-blur-xl">
    <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
      <Logo to="/" />

      <nav aria-label="Main" className="hidden items-center gap-8 md:flex">
        {LINKS.map((item) => (
          <NavLink key={item.label} to={item.to} className="py-1 text-[13px] font-semibold tracking-wide text-neutral-400 transition-colors hover:text-white">
            {item.label}
          </NavLink>
        ))}
      </nav>

      <div className="flex items-center gap-2">
        <Link to="/login" className="px-3 py-2 text-[13px] font-semibold text-neutral-300 transition hover:text-white">
          Log in
        </Link>
        <Link to="/onboarding" className="bg-white px-4 py-2 text-[13px] font-bold text-black transition hover:bg-[#E8202A] hover:text-white">
          Sign up
        </Link>
      </div>
    </div>
  </header>
);

export default Navbar;

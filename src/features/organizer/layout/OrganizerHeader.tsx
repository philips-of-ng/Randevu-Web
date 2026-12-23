import React, { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, Menu, Plus } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import Logo from "@/components/ui/Logo";
import Avatar from "@/components/ui/Avatar";

interface Props {
  onOpenMobileSidebar: () => void;
}

export const OrganizerHeader: React.FC<Props> = ({ onOpenMobileSidebar }) => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const displayName = user?.fullName?.trim() || user?.username || "Organizer";

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const go = (path: string) => {
    setMenuOpen(false);
    navigate(path);
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 w-full shrink-0 items-center justify-between gap-4 border-b border-white/[0.06] bg-[#0b0b0c]/90 px-4 backdrop-blur-xl sm:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          aria-label="Open menu"
          className="-ml-2 cursor-pointer p-2 text-neutral-300 hover:text-white lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>
        <span className="lg:hidden">
          <Logo size="sm" to="/organizer/dashboard" />
        </span>
        <p className="hidden truncate text-[14px] text-neutral-400 lg:block">
          Hosting as <span className="font-semibold text-white">{displayName}</span>
        </p>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        <Link
          to="/organizer/events/create"
          className="hidden items-center gap-2 bg-[#E8202A] px-4 py-2.5 text-[13px] font-bold text-white transition hover:bg-[#ff2f39] sm:inline-flex"
        >
          <Plus className="h-4 w-4" /> New event
        </Link>

        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-label="Account menu"
            className="flex cursor-pointer items-center gap-2 rounded-full p-1 pr-1 transition hover:bg-white/5 sm:pr-2"
          >
            <Avatar name={displayName} src={user?.avatarUrl} size={32} />
            <ChevronDown className="hidden h-4 w-4 text-neutral-500 sm:block" />
          </button>

          <AnimatePresence>
            {menuOpen && (
              <motion.div
                role="menu"
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.12 }}
                className="absolute right-0 top-full z-40 mt-2 w-56 border border-white/10 bg-[#121213] py-2 shadow-2xl"
              >
                <div className="border-b border-white/10 px-4 pb-3 pt-1">
                  <p className="truncate text-[14px] font-semibold text-white">{displayName}</p>
                  <p className="truncate text-[12px] text-neutral-500">{user?.email}</p>
                </div>
                {[
                  ["New event", "/organizer/events/create"],
                  ["Payouts", "/organizer/payouts"],
                  ["Settings", "/organizer/settings"],
                ].map(([label, path]) => (
                  <button
                    key={path}
                    type="button"
                    role="menuitem"
                    onClick={() => go(path)}
                    className="block w-full cursor-pointer px-4 py-2 text-left text-[13px] text-neutral-300 hover:bg-white/5 hover:text-white"
                  >
                    {label}
                  </button>
                ))}
                <button
                  type="button"
                  role="menuitem"
                  onClick={logout}
                  className="mt-1 block w-full cursor-pointer border-t border-white/10 px-4 pb-1 pt-3 text-left text-[13px] text-neutral-400 hover:text-[#ff4d55]"
                >
                  Sign out
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  );
};

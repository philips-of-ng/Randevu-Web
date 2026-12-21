import React from "react";
import { createPortal } from "react-dom";
import { Outlet, useNavigate, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { Compass, Ticket, User, Bell } from "lucide-react";
import { useAuth } from "../../../context/AuthContext";

export const AttendeeLayout: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();

  const navItems = [
    { label: "Explore", path: "/events", icon: Compass },
    { label: "My Tickets", path: "/tickets", icon: Ticket },
    { label: "Profile", path: "/profile", icon: User },
  ];

  // Hide the bottom tab bar on single event details pages (/events/123) and checkout
  const isEventDetailView =
    (location.pathname.startsWith("/events/") &&
      location.pathname !== "/events") ||
    location.pathname.startsWith("/checkout");

  const floatingNav =
    !isEventDetailView && typeof document !== "undefined"
      ? createPortal(
          <div
            style={{ bottom: "calc(1.25rem + env(safe-area-inset-bottom, 0px))" }}
            className="fixed left-1/2 -translate-x-1/2 z-[9999] w-[92%] max-w-md pointer-events-auto"
          >
            <nav className="flex items-center justify-around rounded-full border border-neutral-800/90 bg-[#121214]/95 p-1.5 backdrop-blur-xl shadow-2xl shadow-black/90">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.path;

                return (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => navigate(item.path)}
                    className={`relative flex flex-1 items-center justify-center gap-2 rounded-full py-2.5 text-xs font-semibold transition-all cursor-pointer ${
                      isActive ? "text-white" : "text-neutral-400 hover:text-white"
                    }`}
                  >
                    {isActive && (
                      <motion.div
                        layoutId="attendeeTabIndicator"
                        className="absolute inset-0 rounded-full bg-gradient-to-r from-[#E8202A] to-[#c9151f] shadow-[0_8px_20px_rgba(232,32,42,0.35)]"
                        transition={{ type: "spring", stiffness: 450, damping: 35 }}
                      />
                    )}
                    <Icon className={`relative z-10 h-4 w-4 ${isActive ? "text-white" : "text-neutral-400"}`} />
                    <span className="relative z-10 text-[11px] sm:text-xs">{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>,
          document.body,
        )
      : null;

  return (
    <div className="min-h-[100dvh] bg-[#050506] text-white flex flex-col selection:bg-[#E8202A] selection:text-white">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_top,rgba(232,32,42,0.10),transparent_28%),radial-gradient(circle_at_80%_20%,rgba(245,158,11,0.06),transparent_20%)]" />
      <header className="sticky top-0 z-40 border-b border-neutral-900/80 bg-black/80 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div
            onClick={() => navigate("/events")}
            className="flex items-center gap-2 cursor-pointer font-serif font-medium tracking-tight text-lg"
          >
            <div className="h-9 w-9 rounded-xl bg-gradient-to-tr from-[#E8202A] via-[#f05a2a] to-amber-500 flex items-center justify-center text-white shadow-lg shadow-red-500/20">
              R
            </div>
            <span className="bg-gradient-to-r from-white via-neutral-200 to-neutral-400 bg-clip-text text-transparent">
              Randevu
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-neutral-800 bg-neutral-900/80 text-neutral-400 hover:text-white hover:border-red-500/30 transition-colors cursor-pointer"
            >
              <Bell className="h-4 w-4" />
            </button>

            <div
              onClick={() => navigate("/profile")}
              className="flex items-center gap-2.5 pl-2 border-l border-neutral-800 cursor-pointer"
            >
              <div className="h-9 w-9 rounded-full bg-neutral-900 border border-neutral-700 overflow-hidden flex items-center justify-center text-xs font-bold text-white ring-1 ring-white/5">
                {user?.email?.[0].toUpperCase() || "U"}
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="relative flex-1 pb-28">
        <Outlet />
      </main>

      {floatingNav}
    </div>
  );
};

export default AttendeeLayout;
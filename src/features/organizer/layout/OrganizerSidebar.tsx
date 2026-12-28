import React, { useEffect } from "react";
import { NavLink } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { CalendarDays, LayoutDashboard, LifeBuoy, LogOut, MessageCircle, PanelLeft, PanelLeftClose, QrCode, Settings, Wallet, X } from "lucide-react";
import { useUnreadMessages } from "@/features/messages/api";
import { useAuth } from "@/context/AuthContext";
import Logo from "@/components/ui/Logo";

interface Props {
  collapsed: boolean;
  setCollapsed: React.Dispatch<React.SetStateAction<boolean>>;
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
}

const NAV_ITEMS = [
  { label: "Dashboard", path: "/organizer/dashboard", icon: LayoutDashboard },
  { label: "Events", path: "/organizer/events", icon: CalendarDays },
  { label: "Messages", path: "/organizer/messages", icon: MessageCircle },
  { label: "Scanner", path: "/organizer/scanner", icon: QrCode },
  { label: "Payouts", path: "/organizer/payouts", icon: Wallet },
  { label: "Settings", path: "/organizer/settings", icon: Settings },
];

export const OrganizerSidebar: React.FC<Props> = ({ collapsed, setCollapsed, mobileOpen, setMobileOpen }) => {
  const { logout } = useAuth();
  const unread = useUnreadMessages();

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMobileOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [mobileOpen, setMobileOpen]);

  const content = (isMobile: boolean) => {
    const compact = collapsed && !isMobile;
    return (
      <div className="flex h-full flex-col justify-between px-3 py-5">
        <div>
          <div className={`mb-10 flex items-center px-2 ${compact ? "flex-col gap-4" : "justify-between"}`}>
            <Logo mark={compact} to="/organizer/dashboard" />
            {isMobile ? (
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close menu"
                className="cursor-pointer p-2 text-neutral-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setCollapsed((v) => !v)}
                aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                className="cursor-pointer p-1.5 text-neutral-500 transition hover:text-white"
              >
                {collapsed ? <PanelLeft className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
              </button>
            )}
          </div>

          {!compact && <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.22em] text-neutral-600">Host</p>}
          <nav aria-label="Organizer" className="space-y-0.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  title={compact ? item.label : undefined}
                  onClick={() => isMobile && setMobileOpen(false)}
                  className={({ isActive }) =>
                    `relative flex items-center gap-3 px-3 py-2.5 text-[14px] font-semibold transition-colors ${
                      compact ? "justify-center" : ""
                    } ${isActive ? "bg-white/[0.06] text-white" : "text-neutral-400 hover:bg-white/[0.03] hover:text-white"}`
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && <span aria-hidden="true" className="absolute inset-y-1.5 left-0 w-[2px] bg-[#E8202A]" />}
                      <span className="relative">
                        <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />
                        {compact && item.path === "/organizer/messages" && unread > 0 && (
                          <span aria-hidden="true" className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-[#E8202A]" />
                        )}
                      </span>
                      {!compact && <span className="flex-1">{item.label}</span>}
                      {!compact && item.path === "/organizer/messages" && unread > 0 && (
                        <span aria-label={`${unread} unread`} className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#E8202A] px-1.5 text-[10px] font-bold text-white">
                          {unread > 99 ? "99+" : unread}
                        </span>
                      )}
                    </>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div>
        <NavLink
          to="/help"
          title={compact ? "Help & support" : undefined}
          className={`flex items-center gap-3 px-3 py-2.5 text-[14px] font-semibold text-neutral-500 transition hover:text-white ${compact ? "justify-center" : ""}`}
        >
          <LifeBuoy className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />
          {!compact && <span>Help & support</span>}
        </NavLink>
        <button
          type="button"
          onClick={logout}
          title={compact ? "Sign out" : undefined}
          className={`flex cursor-pointer items-center gap-3 px-3 py-2.5 text-[14px] font-semibold text-neutral-500 transition hover:text-[#ff4d55] ${compact ? "justify-center" : ""}`}
        >
          <LogOut className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />
          {!compact && <span>Sign out</span>}
        </button>
        </div>
      </div>
    );
  };

  return (
    <>
      <aside
        className={`relative z-20 hidden shrink-0 border-r border-white/[0.06] bg-[#0b0b0c] transition-[width] duration-200 lg:block ${
          collapsed ? "w-[76px]" : "w-60"
        }`}
      >
        {content(false)}
      </aside>

      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            />
            <motion.div
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 380, damping: 38 }}
              className="absolute inset-y-0 left-0 w-72 border-r border-white/10 bg-[#0b0b0c]"
            >
              {content(true)}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};

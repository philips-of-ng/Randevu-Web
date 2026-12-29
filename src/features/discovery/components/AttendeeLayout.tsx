import React, { useEffect } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { Bell, Compass, LayoutDashboard, LifeBuoy, LogIn, MessageCircle, Ticket, User, type LucideIcon } from "lucide-react";
import { useAuth } from "../../../context/AuthContext";
import Logo from "@/components/ui/Logo";
import Avatar from "@/components/ui/Avatar";
import { getDefaultRouteForUser, normalizeRole } from "@/lib/auth-routing";
import { useUnreadMessages } from "@/features/messages/api";
import { useUnreadNotifications } from "@/features/notifications/api";

export { Avatar };

interface NavItem {
  label: string;
  path: string;
  icon: LucideIcon;
  end?: boolean;
  badge?: number;
}

const Badge: React.FC<{ n?: number; className?: string }> = ({ n, className = "" }) =>
  n ? (
    <span
      aria-label={`${n} unread`}
      className={`flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#E8202A] px-1 text-[10px] font-bold leading-none text-white ${className}`}
    >
      {n > 99 ? "99+" : n}
    </span>
  ) : null;

/**
 * Shell for everything attendees and visitors see. Signed-out visitors can browse,
 * buy and find their tickets; signing in adds tickets, messages and the profile.
 */
export const AttendeeLayout: React.FC = () => {
  const location = useLocation();
  const reduceMotion = useReducedMotion();
  const { user } = useAuth();
  const unread = useUnreadMessages();
  const unreadNotifications = useUnreadNotifications();
  const role = user ? normalizeRole(user.role) : null;
  const isAttendee = role === "ATTENDEE";
  const displayName = user?.fullName || user?.username || user?.email || "";

  const nav: NavItem[] = isAttendee
    ? [
        { label: "Discover", path: "/events", icon: Compass, end: true },
        { label: "Tickets", path: "/tickets", icon: Ticket },
        { label: "Inbox", path: "/messages", icon: MessageCircle, badge: unread },
        { label: "Profile", path: "/profile", icon: User },
      ]
    : user
      ? [
          { label: "Discover", path: "/events", icon: Compass, end: true },
          { label: "Help", path: "/help", icon: LifeBuoy },
          { label: "Dashboard", path: getDefaultRouteForUser(user), icon: LayoutDashboard },
        ]
      : [
          { label: "Discover", path: "/events", icon: Compass, end: true },
          { label: "My tickets", path: "/tickets/find", icon: Ticket },
          { label: "Help", path: "/help", icon: LifeBuoy },
          { label: "Log in", path: "/login", icon: LogIn },
        ];

  // Single event, checkout and conversation pages carry their own bottom bar.
  const hideTabBar =
    (location.pathname.startsWith("/events/") && location.pathname !== "/events") ||
    location.pathname.startsWith("/checkout") ||
    /^\/messages\/.+/.test(location.pathname);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [location.pathname]);

  const loginState = { from: location };
  // The last item (profile, dashboard or log in) sits on the right of the header on desktop.
  const desktopNav = isAttendee ? nav.slice(0, 3) : nav.slice(0, user ? 2 : 3);

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[#0b0b0c] text-white selection:bg-[#E8202A] selection:text-white">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:bg-white focus:px-3 focus:py-2 focus:text-black"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-[#0b0b0c]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <Logo to={user ? "/events" : "/"} />

          <nav aria-label="Main" className="hidden items-center gap-8 md:flex">
            {desktopNav.map((item) => (
              <NavLink
                key={item.label}
                to={item.path}
                end={item.end}
                className={({ isActive }) =>
                  `relative flex items-center gap-2 py-1 text-[13px] font-semibold tracking-wide transition-colors ${
                    isActive
                      ? "text-white after:absolute after:inset-x-0 after:-bottom-[21px] after:h-[2px] after:bg-[#E8202A]"
                      : "text-neutral-400 hover:text-white"
                  }`
                }
              >
                {item.label}
                <Badge n={item.badge} />
              </NavLink>
            ))}
          </nav>

          {isAttendee ? (
            <div className="flex items-center gap-1.5 sm:gap-3">
            <NavLink
              to="/notifications"
              aria-label={unreadNotifications ? `Notifications, ${unreadNotifications} unread` : "Notifications"}
              className={({ isActive }) =>
                `relative flex h-9 w-9 items-center justify-center rounded-full transition ${isActive ? "bg-white/10 text-white" : "text-neutral-300 hover:bg-white/5 hover:text-white"}`
              }
            >
              <Bell className="h-[18px] w-[18px]" />
              <Badge n={unreadNotifications} className="absolute -right-1 -top-1" />
            </NavLink>
            <NavLink
              to="/profile"
              className={({ isActive }) =>
                `flex items-center gap-2.5 rounded-full py-1 pl-1 pr-1 transition sm:pr-3 ${isActive ? "bg-white/10" : "hover:bg-white/5"}`
              }
              aria-label="Your profile"
            >
              <Avatar name={displayName} src={user?.avatarUrl} size={32} />
              <span className="hidden max-w-[120px] truncate text-[13px] font-semibold text-neutral-200 sm:block">
                {user?.fullName?.split(" ")[0] || "Profile"}
              </span>
            </NavLink>
            </div>
          ) : user ? (
            <Link
              to={getDefaultRouteForUser(user)}
              className="inline-flex items-center gap-2 border border-white/15 px-4 py-2 text-[12px] font-bold text-white transition hover:border-white"
            >
              <LayoutDashboard className="h-3.5 w-3.5" /> Dashboard
            </Link>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                to="/login"
                state={loginState}
                className="px-3 py-2 text-[13px] font-semibold text-neutral-300 transition hover:text-white"
              >
                Log in
              </Link>
              <Link
                to="/onboarding"
                className="bg-white px-4 py-2 text-[13px] font-bold text-black transition hover:bg-[#E8202A] hover:text-white"
              >
                Sign up
              </Link>
            </div>
          )}
        </div>
      </header>

      <main id="main" className={`relative flex-1 ${hideTabBar ? "" : "pb-24 md:pb-0"}`}>
        <motion.div
          key={location.pathname}
          initial={reduceMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        >
          <Outlet />
        </motion.div>
      </main>

      {!hideTabBar && (
        <footer className="hidden border-t border-white/[0.06] md:block">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-6 text-[12px] text-neutral-500">
            <span>© {new Date().getFullYear()} Randévu</span>
            <nav aria-label="Footer" className="flex flex-wrap gap-6">
              <Link to="/help" className="hover:text-white">
                Help Center
              </Link>
              <Link to="/help/contact" className="hover:text-white">
                Contact support
              </Link>
              <Link to="/tickets/find" className="hover:text-white">
                Find my tickets
              </Link>
            </nav>
          </div>
        </footer>
      )}

      {!hideTabBar && (
        <nav
          aria-label="Main"
          style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
          className="fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.08] bg-[#0b0b0c]/95 backdrop-blur-xl md:hidden"
        >
          <div className="mx-auto grid max-w-md" style={{ gridTemplateColumns: `repeat(${nav.length}, minmax(0, 1fr))` }}>
            {nav.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.label}
                  to={item.path}
                  end={item.end}
                  state={item.path === "/login" ? loginState : undefined}
                  className={({ isActive }) =>
                    `relative flex flex-col items-center gap-1 py-2.5 text-[10px] font-bold uppercase tracking-[0.14em] transition-colors ${
                      isActive
                        ? "text-white before:absolute before:top-0 before:h-[2px] before:w-8 before:bg-[#E8202A]"
                        : "text-neutral-500"
                    }`
                  }
                >
                  <span className="relative">
                    <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
                    <Badge n={item.badge} className="absolute -right-3 -top-2" />
                  </span>
                  {item.label}
                </NavLink>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
};

export default AttendeeLayout;

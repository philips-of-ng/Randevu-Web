import React, { useEffect } from "react";
import { NavLink, Outlet, useLocation, Link } from "react-router-dom";
import { Compass, Ticket, User } from "lucide-react";
import { useAuth } from "../../../context/AuthContext";

const NAV = [
  { label: "Discover", path: "/events", icon: Compass, end: true },
  { label: "Tickets", path: "/tickets", icon: Ticket, end: false },
  { label: "Profile", path: "/profile", icon: User, end: false },
];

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

export const AttendeeLayout: React.FC = () => {
  const location = useLocation();
  const { user } = useAuth();
  const displayName = user?.fullName || user?.username || user?.email || "";

  // Single event and checkout pages carry their own bottom action bar.
  const hideTabBar =
    (location.pathname.startsWith("/events/") && location.pathname !== "/events") ||
    location.pathname.startsWith("/checkout");

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [location.pathname]);

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[#0b0b0c] text-white selection:bg-[#E8202A] selection:text-white">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:bg-white focus:px-3 focus:py-2 focus:text-black"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-[#0b0b0c]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Link to="/events" className="font-serif text-[26px] leading-none tracking-tight text-white">
            Randévu<span className="text-[#E8202A]">.</span>
          </Link>

          <nav aria-label="Main" className="hidden items-center gap-8 md:flex">
            {NAV.slice(0, 2).map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.end}
                className={({ isActive }) =>
                  `relative py-1 text-[13px] font-semibold tracking-wide transition-colors ${
                    isActive
                      ? "text-white after:absolute after:inset-x-0 after:-bottom-[21px] after:h-[2px] after:bg-[#E8202A]"
                      : "text-neutral-400 hover:text-white"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <NavLink
            to="/profile"
            className={({ isActive }) =>
              `flex items-center gap-2.5 rounded-full py-1 pl-1 pr-1 transition sm:pr-3 ${
                isActive ? "bg-white/10" : "hover:bg-white/5"
              }`
            }
            aria-label="Your profile"
          >
            <Avatar name={displayName} src={user?.avatarUrl} size={32} />
            <span className="hidden max-w-[120px] truncate text-[13px] font-semibold text-neutral-200 sm:block">
              {user?.fullName?.split(" ")[0] || "Profile"}
            </span>
          </NavLink>
        </div>
      </header>

      <main id="main" className={`relative flex-1 ${hideTabBar ? "" : "pb-24 md:pb-0"}`}>
        <Outlet />
      </main>

      {!hideTabBar && (
        <nav
          aria-label="Main"
          style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
          className="fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.08] bg-[#0b0b0c]/95 backdrop-blur-xl md:hidden"
        >
          <div className="mx-auto grid max-w-md grid-cols-3">
            {NAV.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={item.end}
                  className={({ isActive }) =>
                    `relative flex flex-col items-center gap-1 py-2.5 text-[10px] font-bold uppercase tracking-[0.14em] transition-colors ${
                      isActive
                        ? "text-white before:absolute before:top-0 before:h-[2px] before:w-8 before:bg-[#E8202A]"
                        : "text-neutral-500"
                    }`
                  }
                >
                  <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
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

import React from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { BadgeCheck, BarChart3, CalendarDays, LayoutDashboard, LogOut, Menu, QrCode, Shield, Users, X, LifeBuoy } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { adminPath, ADMIN_LOGIN_PATH } from "../routes/adminPaths";
import Logo from "@/components/ui/Logo";

const items = [
  { label: "Overview", to: adminPath("overview"), icon: LayoutDashboard },
  { label: "Events", to: adminPath("events"), icon: CalendarDays },
  { label: "Orders", to: adminPath("orders"), icon: Shield },
  { label: "Tickets / Check-in", to: adminPath("tickets"), icon: QrCode },
  { label: "Organizers & KYC", to: adminPath("organizers"), icon: Users },
  { label: "Hosts & badges", to: adminPath("hosts"), icon: BadgeCheck },
  { label: "Analytics", to: adminPath("analytics"), icon: BarChart3 },
  { label: "Support", to: adminPath("support"), icon: LifeBuoy },
];

export const AdminLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const nav = (onClick?: () => void) => (
    <nav className="space-y-1.5">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink key={item.to} to={item.to} onClick={onClick} className={({ isActive }) =>
            `flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-semibold transition-colors ${isActive ? "bg-neutral-900 text-white" : "text-neutral-400 hover:bg-neutral-900/60 hover:text-white"}`
          }>
            <Icon className="h-4 w-4 text-rose-400" />
            <span>{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-black text-neutral-100">
      <aside className="hidden w-64 shrink-0 border-r border-neutral-900 bg-neutral-950/90 p-5 lg:flex lg:flex-col lg:justify-between">
        <div>
          <div className="mb-8 flex items-center gap-3">
            <div>
              <Logo />
              <p className="mt-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-neutral-500">Admin Control</p>
            </div>
          </div>
          {nav()}
        </div>
        <button type="button" onClick={logout} className="flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-semibold text-rose-400 hover:bg-rose-950/20 cursor-pointer">
          <LogOut className="h-4 w-4" /> Logout
        </button>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/70" onClick={() => setMobileOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-72 border-r border-neutral-800 bg-neutral-950 p-5">
            <div className="mb-6 flex items-center justify-between">
              <span className="font-serif text-lg text-white">Admin Control</span>
              <button type="button" onClick={() => setMobileOpen(false)} className="rounded-lg border border-neutral-800 p-2 text-neutral-400"><X className="h-4 w-4" /></button>
            </div>
            {nav(() => setMobileOpen(false))}
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-neutral-900/80 bg-neutral-950/80 px-4 backdrop-blur-xl sm:px-6">
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setMobileOpen(true)} className="flex h-9 w-9 items-center justify-center rounded-xl border border-neutral-800 bg-neutral-900 text-neutral-300 lg:hidden"><Menu className="h-4 w-4" /></button>
            <div>
              <p className="text-xs font-semibold text-white">Operations Console</p>
              <p className="text-[10px] text-neutral-500">ADMIN-only · sensitive routes</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden rounded-full border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[10px] font-semibold text-rose-300 sm:inline-flex">ROLE: ADMIN</span>
            <button type="button" onClick={() => navigate(adminPath("overview"))} className="hidden text-[11px] text-neutral-400 hover:text-white sm:block cursor-pointer">{user?.email}</button>
            <button type="button" onClick={() => { logout(); window.location.href = ADMIN_LOGIN_PATH; }} className="rounded-full border border-neutral-800 px-3 py-1.5 text-[11px] font-semibold text-neutral-300 hover:text-white cursor-pointer">Sign out</button>
          </div>
        </header>
        <main className="flex-1 overflow-y-auto px-4 py-6 sm:px-6 sm:py-8">
          <div className="mx-auto max-w-7xl space-y-6"><Outlet /></div>
        </main>
      </div>
    </div>
  );
};
export default AdminLayout;

import { useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../app/AuthProvider";
import {
  IconBell,
  IconCalendar,
  IconChart,
  IconChat,
  IconDashboard,
  IconGrid,
  IconLogout,
  IconMenu,
  IconShieldCheck,
  IconUsers,
  IconVault,
  IconWallet,
  IconX,
} from "../ui/Icons";

const navSections = [
  {
    heading: "Core Workspace",
    items: [
      { to: "/dashboard", label: "Dashboard", icon: IconDashboard },
      { to: "/catalog", label: "Service Catalog", icon: IconGrid },
      { to: "/bookings", label: "Bookings", icon: IconCalendar },
      { to: "/wallet", label: "Wallet & Escrow", icon: IconWallet },
    ],
  },
  {
    heading: "Community & Comms",
    items: [
      { to: "/profile/verification", label: "Profile & KYC", icon: IconShieldCheck },
      { to: "/network", label: "Alumni Network", icon: IconUsers },
      { to: "/chat", label: "Live Chat", icon: IconChat },
      { to: "/notifications", label: "Notifications", icon: IconBell },
    ],
  },
  {
    heading: "Files & Analytics",
    items: [
      { to: "/vault", label: "Media Vault", icon: IconVault },
      { to: "/reports", label: "Reports & SLA", icon: IconChart },
    ],
  },
];

const PAGE_TITLES: Record<string, string> = {
  "/dashboard": "Executive Overview",
  "/catalog": "Service & Mentorship Catalog",
  "/bookings": "Booking & Fulfillment Queue",
  "/wallet": "Wallet, Escrow & Ledger",
  "/profile/verification": "Profile & Verification",
  "/network": "Alumni Referral Network",
  "/chat": "Live Collaboration Chat",
  "/notifications": "Notifications & Push Settings",
  "/vault": "Secure Media Vault",
  "/reports": "Analytics, SLA & CSV Exports",
};

const ROLE_STYLES: Record<string, string> = {
  END_USER: "bg-sky-500/15 text-sky-300 border-sky-400/30",
  PROVIDER: "bg-emerald-500/15 text-emerald-300 border-emerald-400/30",
  MODERATOR: "bg-amber-500/15 text-amber-300 border-amber-400/30",
  SUPER_ADMIN: "bg-indigo-500/15 text-indigo-300 border-indigo-400/30",
};

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  const pageTitle = PAGE_TITLES[location.pathname] || "DANMP Workspace";

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0B1220] text-slate-300">
      {/* Brand */}
      <div className="px-5 h-16 border-b border-slate-800/80 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-blue-600 flex items-center justify-center shadow-md shadow-indigo-950/50">
            <span className="text-white font-display font-extrabold text-base">D</span>
          </div>
          <div>
            <h1 className="font-display text-base font-extrabold text-white leading-none">DANMP</h1>
            <p className="text-[11px] text-slate-400 mt-1">Alumni Mentorship</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden text-slate-400 hover:text-white p-1"
          aria-label="Close navigation"
        >
          <IconX className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
        {navSections.map((section) => (
          <div key={section.heading}>
            <p className="px-3 mb-2 text-[10px] font-bold uppercase tracking-widest text-slate-500">
              {section.heading}
            </p>
            <div className="space-y-1">
              {section.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                        isActive
                          ? "bg-indigo-600 text-white shadow-sm shadow-indigo-950/40"
                          : "text-slate-300 hover:bg-slate-800/70 hover:text-white"
                      }`
                    }
                  >
                    <Icon className="w-4 h-4 shrink-0 opacity-90" />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* User Card */}
      <div className="p-4 border-t border-slate-800/80 bg-[#080E1A]">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500/30 to-sky-500/30 border border-indigo-400/30 flex items-center justify-center text-white font-display font-bold text-sm shrink-0">
            {user?.name?.[0]?.toUpperCase() || "U"}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-white truncate">{user?.name}</p>
            <span
              className={`inline-block mt-0.5 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md border ${
                ROLE_STYLES[user?.role || ""] || "bg-slate-800 text-slate-300 border-slate-700"
              }`}
            >
              {user?.role?.replace("_", " ")}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 text-xs font-semibold text-rose-300 hover:text-white hover:bg-rose-500/20 border border-rose-500/20 py-2 rounded-xl transition-colors"
        >
          <IconLogout className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen bg-[#F6F7FB] overflow-hidden">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-68 shrink-0 border-r border-slate-800">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-72 max-w-[85vw] h-full z-10 shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Shell */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Header */}
        <header className="h-16 shrink-0 bg-white/85 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Open navigation"
            >
              <IconMenu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 truncate">
                {pageTitle}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate("/catalog")}
              className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 px-3 py-1.5 rounded-lg transition-colors"
            >
              <IconGrid className="w-3.5 h-3.5" />
              Explore Catalog
            </button>
            <button
              type="button"
              onClick={() => navigate("/notifications")}
              className="p-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:text-indigo-600 hover:border-indigo-200 transition-colors"
              aria-label="Notifications"
            >
              <IconBell className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Scrollable Page Content */}
        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

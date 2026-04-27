import React, { useState } from "react";
import { Outlet, NavLink, useNavigate, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  TrendingUp,
  Building2,
  DoorOpen,
  Users,
  Receipt,
  Wrench,
  Shield,
  TrendingUp as TrendingIcon,
  Droplets,
  Wallet,
  FileText,
  CalendarRange,
  Palette,
  Sun,
  Moon,
  LogOut,
  Folder,
  UserCog,
  Menu,
  X,
  Settings as SettingsIcon,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useBrand } from "@/contexts/BrandContext";
import NotificationBell from "@/components/NotificationBell";
import WorkspaceSwitcher from "@/components/WorkspaceSwitcher";

const NAV = [
  { to: "/app", icon: LayoutDashboard, label: "Dashboard", end: true },
  { to: "/app/analytics", icon: TrendingUp, label: "Analytics" },
  { to: "/app/properties", icon: Building2, label: "Properties" },
  { to: "/app/units", icon: DoorOpen, label: "Rental Units" },
  { to: "/app/tenants", icon: Users, label: "Tenants" },
  { to: "/app/rental-register", icon: Receipt, label: "Rental Register" },
  { to: "/app/maintenance", icon: Wrench, label: "Maintenance" },
  { to: "/app/insurance", icon: Shield, label: "Insurance" },
  { to: "/app/valuation", icon: TrendingIcon, label: "Valuation" },
  { to: "/app/utilities", icon: Droplets, label: "Utilities" },
  { to: "/app/expenses", icon: Wallet, label: "Expenses" },
  { to: "/app/invoices", icon: FileText, label: "Invoices" },
  { to: "/app/documents", icon: Folder, label: "Documents" },
  { to: "/app/summary", icon: CalendarRange, label: "Monthly Summary" },
  { to: "/app/settings", icon: SettingsIcon, label: "Settings", adminOnly: true },
  { to: "/app/members", icon: UserCog, label: "Members", ownerOnly: true },
  { to: "/app/brand-studio", icon: Palette, label: "Brand Studio", adminOnly: true },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const { brand, setTheme } = useBrand();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);

  const visibleNav = NAV.filter((n) => {
    if (n.ownerOnly && user?.role !== "owner") return false;
    if (n.adminOnly && !["owner", "admin"].includes(user?.role)) return false;
    return true;
  });

  const pageTitle =
    visibleNav.find((n) => (n.end ? location.pathname === n.to : location.pathname.startsWith(n.to)))?.label || "Dashboard";

  const onLogout = async () => {
    await logout();
    navigate("/login");
  };

  const initials = (user?.name || user?.email || "U")
    .split(/\s+/)
    .map((s) => s[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const Sidebar = ({ mobile = false }) => (
    <aside
      className={`w-64 border-r border-[var(--border)] bg-[var(--bg)] flex-shrink-0 flex flex-col ${
        mobile ? "fixed inset-y-0 left-0 z-50 shadow-2xl" : "hidden md:flex sticky top-0 h-screen"
      }`}
      data-testid="sidebar"
    >
      <div className="px-5 py-5 border-b border-[var(--border)] flex items-center gap-3">
        <div
          className="w-9 h-9 rounded-lg grid place-items-center text-white font-display font-semibold text-sm overflow-hidden"
          style={{ background: "var(--brand-primary)" }}
        >
          {brand?.logo_url ? (
            <img src={brand.logo_url} alt="logo" className="w-full h-full object-cover" />
          ) : (
            <Building2 size={18} />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="font-display font-semibold text-sm truncate" data-testid="sidebar-brand-name">
            {brand?.short_name || brand?.company_name || "My Properties"}
          </div>
          <div className="text-[11px] text-[var(--text-muted)] truncate">{brand?.legal_suffix || "Landlord workspace"}</div>
        </div>
        {mobile ? (
          <button onClick={() => setOpen(false)} className="p-1.5 rounded-md hover:bg-[var(--surface-2)]" data-testid="sidebar-close">
            <X size={16} />
          </button>
        ) : null}
      </div>
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
        {visibleNav.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.end}
            onClick={() => setOpen(false)}
            className={({ isActive }) => `sidebar-link ${isActive ? "active" : ""}`}
            data-testid={`nav-${n.label.toLowerCase().replace(/\s+/g, "-")}`}
          >
            <n.icon size={16} />
            <span>{n.label}</span>
          </NavLink>
        ))}
      </nav>
      <div className="px-4 py-4 border-t border-[var(--border)] flex items-center gap-3">
        <div className="w-8 h-8 rounded-full grid place-items-center text-xs font-semibold text-white" style={{ background: "var(--brand-accent)" }}>
          {initials}
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-sm font-medium truncate">{user?.name || "User"}</div>
          <div className="text-[11px] text-[var(--text-muted)] truncate">{user?.email}</div>
          {user?.role ? <div className="text-[10px] uppercase tracking-widest brand-text font-semibold mt-0.5">{user.role}</div> : null}
        </div>
        <button onClick={onLogout} className="p-1.5 rounded-md hover:bg-[var(--surface-2)] text-[var(--text-muted)]" data-testid="logout-btn" title="Logout">
          <LogOut size={15} />
        </button>
      </div>
    </aside>
  );

  return (
    <div className="min-h-screen flex" data-testid="app-shell">
      <Sidebar />
      {open ? (
        <>
          <div onClick={() => setOpen(false)} className="fixed inset-0 bg-black/40 z-40 md:hidden" />
          <Sidebar mobile />
        </>
      ) : null}

      <main className="flex-1 min-w-0">
        <header className="sticky top-0 z-10 bg-[var(--bg)] border-b border-[var(--border)]" data-testid="topbar">
          <div className="px-4 md:px-8 py-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button onClick={() => setOpen(true)} className="md:hidden p-2 rounded-md border border-[var(--border)]" data-testid="sidebar-open">
                <Menu size={16} />
              </button>
              <div>
                <div className="text-[11px] uppercase tracking-widest text-[var(--text-muted)]">Workspace</div>
                <div className="font-display text-lg md:text-xl font-semibold" data-testid="page-title">{pageTitle}</div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <WorkspaceSwitcher />
              <NotificationBell />
              <button
                onClick={() => setTheme(brand?.theme === "night" ? "day" : "night")}
                className="px-3 py-2 text-sm border border-[var(--border)] rounded-lg flex items-center gap-2 hover:bg-[var(--surface)]"
                data-testid="theme-toggle"
              >
                {brand?.theme === "night" ? <Sun size={14} /> : <Moon size={14} />}
                <span className="hidden sm:inline">{brand?.theme === "night" ? "Day" : "Night"}</span>
              </button>
            </div>
          </div>
        </header>
        <div className="p-4 md:p-8 fade-in" data-testid="page-content">
          <Outlet />
        </div>
      </main>
    </div>
  );
}

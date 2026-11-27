"use client";

import Link from "next/link";
import {
  BarChart3,
  ChefHat,
  ClipboardList,
  LayoutDashboard,
  Settings,
  Tags,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import { ADMIN_FEATURES, type AdminFeature } from "../../lib/admin/features";

type AdminNavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  /** Shown only when this admin feature is enabled (see lib/admin/features.ts). */
  feature?: AdminFeature;
};

type AdminSidebarProps = {
  pathname: string;
  open: boolean;
  onClose: () => void;
  onLogout: () => void;
  isLoggingOut: boolean;
};

const allNavItems: AdminNavItem[] = [
  { href: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/orders", label: "Orders", icon: ClipboardList },
  { href: "/admin/kitchen", label: "Kitchen", icon: ChefHat, feature: "kitchen" },
  { href: "/admin/menu", label: "Menu", icon: UtensilsCrossed },
  { href: "/admin/coupons", label: "Coupons", icon: Tags },
  { href: "/admin/customers", label: "Customers", icon: Users },
  { href: "/admin/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

const navItems = allNavItems.filter((item) => !item.feature || ADMIN_FEATURES[item.feature]);

function isActiveRoute(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export default function AdminSidebar({
  pathname,
  open,
  onClose,
  onLogout,
  isLoggingOut,
}: AdminSidebarProps) {
  return (
    <aside
      className={`fixed inset-y-0 left-0 z-40 w-72 border-r border-white/10 bg-[#111111]/95 px-5 py-6 backdrop-blur transition-transform duration-300 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 lg:overflow-y-auto ${
        open ? "translate-x-0" : "-translate-x-full"
      }`}
    >
      <div className="mb-8">
        <p className="text-xs uppercase tracking-[0.22em] text-white/50">ChaapWale</p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-white">Admin Panel</h1>
      </div>

      <nav className="space-y-2">
        {navItems.map((item) => {
          const active = isActiveRoute(pathname, item.href);
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onClose}
              className={`flex items-center gap-2.5 rounded-xl px-4 py-3 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC107] ${
                active
                  ? "bg-gradient-to-r from-[#FF6B00] to-[#E53935] text-white shadow-[0_10px_24px_rgba(255,107,0,0.28)]"
                  : "text-white/75 hover:bg-white/10 hover:text-white"
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden={true} />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <button
        type="button"
        onClick={onLogout}
        disabled={isLoggingOut}
        className="mt-8 inline-flex w-full items-center justify-center rounded-xl border border-white/20 px-4 py-3 text-sm font-semibold text-white transition hover:border-[#FF6B00] hover:text-[#FFB07A] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isLoggingOut ? "Logging out..." : "Logout"}
      </button>
    </aside>
  );
}

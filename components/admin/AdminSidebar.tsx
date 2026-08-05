"use client";

import Link from "next/link";

type AdminNavItem = {
  href: string;
  label: string;
};

type AdminSidebarProps = {
  pathname: string;
  open: boolean;
  onClose: () => void;
  onLogout: () => void;
  isLoggingOut: boolean;
};

const navItems: AdminNavItem[] = [
  { href: "/admin/dashboard", label: "Dashboard" },
  { href: "/admin/orders", label: "Orders" },
  { href: "/admin/kitchen", label: "Kitchen" },
  { href: "/admin/menu", label: "Menu" },
  { href: "/admin/coupons", label: "Coupons" },
  { href: "/admin/customers", label: "Customers" },
  { href: "/admin/analytics", label: "Analytics" },
  { href: "/admin/settings", label: "Settings" },
];

function isActiveRoute(pathname: string, href: string): boolean {
  return pathname === href;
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
      className={`fixed inset-y-0 left-0 z-40 w-72 border-r border-white/10 bg-[#111111]/95 px-5 py-6 backdrop-blur transition-transform duration-300 lg:static lg:translate-x-0 ${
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

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onClose}
              className={`block rounded-xl px-4 py-3 text-sm font-medium transition ${
                active
                  ? "bg-gradient-to-r from-[#FF6B00] to-[#E53935] text-white shadow-[0_10px_24px_rgba(255,107,0,0.28)]"
                  : "text-white/75 hover:bg-white/10 hover:text-white"
              }`}
            >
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

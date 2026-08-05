"use client";

import { usePathname, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useAdminAuth } from "../../hooks/use-admin-auth";
import AdminHeader from "./AdminHeader";
import AdminSidebar from "./AdminSidebar";

type AdminShellProps = {
  children: React.ReactNode;
};

export default function AdminShell({ children }: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { logout, user, adminProfile } = useAdminAuth();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const activeLabel = useMemo(() => {
    if (pathname === "/admin/dashboard") {
      return "Dashboard";
    }

    if (pathname === "/admin/orders") {
      return "Orders";
    }

    if (pathname === "/admin/kitchen") {
      return "Kitchen";
    }

    if (pathname === "/admin/menu") {
      return "Menu";
    }

    if (pathname === "/admin/customers") {
      return "Customers";
    }

    if (pathname === "/admin/analytics") {
      return "Analytics";
    }

    if (pathname === "/admin/settings") {
      return "Settings";
    }

    return "Admin";
  }, [pathname]);

  const handleLogout = async () => {
    try {
      setIsLoggingOut(true);
      await logout();
      router.replace("/admin/login");
    } finally {
      setIsLoggingOut(false);
    }
  };

  const closeSidebar = () => setIsSidebarOpen(false);

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_10%_10%,rgba(255,107,0,0.16),transparent_35%),radial-gradient(circle_at_90%_80%,rgba(229,57,53,0.14),transparent_40%),#0b0b0b] text-white">
      <div className="mx-auto flex min-h-screen w-full max-w-[1600px]">
        <AdminSidebar
          pathname={pathname}
          open={isSidebarOpen}
          onClose={closeSidebar}
          onLogout={handleLogout}
          isLoggingOut={isLoggingOut}
        />

        <div className="flex min-h-screen flex-1 flex-col">
          <AdminHeader
            restaurantName="ChaapWale"
            adminName={adminProfile?.name || user?.email || "Admin"}
            title={activeLabel}
            onToggleSidebar={() => setIsSidebarOpen((prev) => !prev)}
          />

          <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
        </div>
      </div>

      {isSidebarOpen ? (
        <button
          type="button"
          className="fixed inset-0 z-20 bg-black/50 lg:hidden"
          onClick={closeSidebar}
          aria-label="Close admin sidebar overlay"
        />
      ) : null}
    </div>
  );
}

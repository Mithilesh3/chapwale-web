"use client";

import { formatDashboardDate } from "../../lib/admin/dashboard";

type AdminHeaderProps = {
  restaurantName: string;
  adminName: string;
  title: string;
  onToggleSidebar: () => void;
};

export default function AdminHeader({
  restaurantName,
  adminName,
  title,
  onToggleSidebar,
}: AdminHeaderProps) {
  const currentDate = formatDashboardDate(new Date());

  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0f0f0f]/92 px-4 py-3 backdrop-blur sm:px-6 lg:px-8">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/20 text-white lg:hidden"
            onClick={onToggleSidebar}
            aria-label="Toggle admin sidebar"
          >
            ≡
          </button>
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-white/50">{restaurantName}</p>
            <p className="text-base font-semibold text-white">{title}</p>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-white/75 sm:text-sm">
          <span>{adminName}</span>
          <span className="text-white/40">|</span>
          <span>{currentDate}</span>
          <button
            type="button"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/20 text-white/85"
            aria-label="Notifications"
            title="Notifications"
          >
            🔔
          </button>
        </div>
      </div>
    </header>
  );
}

"use client";

import Link from "next/link";
import { CheckCircle2, Clock3, IndianRupee, PackageX, ShoppingBag } from "lucide-react";
import LoadingSkeleton from "./LoadingSkeleton";
import RecentOrdersTable from "./RecentOrdersTable";
import { formatDashboardCurrency } from "../../lib/admin/dashboard";
import { useDashboard } from "../../hooks/use-dashboard";
import { useAdminMenu } from "../../hooks/use-admin-menu";

function formatCount(value: number): string {
  return new Intl.NumberFormat("en-IN").format(value);
}

type SummaryCardProps = {
  title: string;
  value: string;
  href: string;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  highlight?: boolean;
  hint?: string;
};

function SummaryCard({ title, value, href, icon: Icon, highlight = false, hint }: SummaryCardProps) {
  return (
    <Link
      href={href}
      className={`group rounded-2xl border p-4 transition hover:border-[#FF6B00]/60 sm:p-5 ${
        highlight ? "border-[#FF6B00]/55 bg-[#FF6B00]/12" : "border-white/10 bg-[#141414]/92"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/55">{title}</p>
        <Icon className="h-4 w-4 text-[#FFB07A]" aria-hidden />
      </div>
      <p className="mt-2 text-3xl font-semibold text-white">{value}</p>
      {hint ? <p className="mt-1 text-xs text-white/45 group-hover:text-white/65">{hint}</p> : null}
    </Link>
  );
}

export default function AdminDashboard() {
  const { stats, recentOrders, loading, error, isConfigured, hasOrdersToday } = useDashboard();
  const { dishes, loading: menuLoading } = useAdminMenu();
  const outOfStock = dishes.filter((dish) => !dish.isAvailable).length;

  if (!isConfigured) {
    return (
      <section className="rounded-2xl border border-red-500/40 bg-red-500/10 p-6 text-red-100">
        <h2 className="text-xl font-semibold">Firestore not configured</h2>
        <p className="mt-2 text-sm text-red-100/80">Dashboard requires NEXT_PUBLIC_FIREBASE_* environment variables.</p>
      </section>
    );
  }

  if (loading) {
    return <LoadingSkeleton />;
  }

  return (
    <section className="space-y-5">
      {error ? <div className="rounded-2xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-100">{error}</div> : null}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        <SummaryCard title="Today's Orders" value={formatCount(stats.todaysOrders)} href="/admin/orders" icon={ShoppingBag} hint="View all orders" />
        <SummaryCard
          title="Pending Orders"
          value={formatCount(stats.activeOrders)}
          href="/admin/orders"
          icon={Clock3}
          highlight={stats.activeOrders > 0}
          hint="Not yet delivered"
        />
        <SummaryCard
          title="Completed Today"
          value={formatCount(stats.completedToday)}
          href="/admin/orders?status=Delivered"
          icon={CheckCircle2}
          hint="Delivered / picked up"
        />
        <SummaryCard
          title="Today's Sales"
          value={formatDashboardCurrency(stats.todaysSales)}
          href="/admin/analytics"
          icon={IndianRupee}
          hint="Excludes cancelled orders"
        />
        <SummaryCard
          title="Out of Stock"
          value={menuLoading ? "–" : formatCount(outOfStock)}
          href="/admin/menu"
          icon={PackageX}
          highlight={outOfStock > 0}
          hint="Manage menu"
        />
      </div>

      <RecentOrdersTable orders={recentOrders} showEmptyState={!hasOrdersToday} />
    </section>
  );
}

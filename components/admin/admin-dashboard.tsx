"use client";

import { useMemo } from "react";
import DashboardCard from "./DashboardCard";
import LoadingSkeleton from "./LoadingSkeleton";
import RecentOrdersTable from "./RecentOrdersTable";
import { formatDashboardCurrency } from "../../lib/admin/dashboard";
import { useDashboard } from "../../hooks/use-dashboard";

function formatCount(value: number): string {
  return new Intl.NumberFormat("en-IN").format(value);
}

export default function AdminDashboard() {
  const { stats, recentOrders, loading, error, isConfigured, hasOrdersToday } = useDashboard();

  const cards = useMemo(
    () => [
      { title: "Today's Orders", value: formatCount(stats.todaysOrders) },
      { title: "Pending Orders", value: formatCount(stats.pendingOrders) },
      { title: "Preparing Orders", value: formatCount(stats.preparingOrders) },
      { title: "Delivered Orders", value: formatCount(stats.deliveredOrders) },
      { title: "Cancelled Orders", value: formatCount(stats.cancelledOrders) },
      { title: "Today's Revenue", value: formatDashboardCurrency(stats.todaysRevenue) },
      { title: "Online Payments", value: formatCount(stats.onlinePayments) },
      { title: "Cash On Delivery", value: formatCount(stats.cashOnDelivery) },
    ],
    [stats]
  );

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
      {error ? (
        <div className="rounded-2xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-100">
          {error}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <DashboardCard key={card.title} title={card.title} value={card.value} />
        ))}
      </div>

      <RecentOrdersTable orders={recentOrders} showEmptyState={!hasOrdersToday} />
    </section>
  );
}

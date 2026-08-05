"use client";

import { useMemo } from "react";
import * as XLSX from "xlsx";
import { useAnalytics, type AnalyticsTimeFilter } from "../../../hooks/use-analytics";
import AnalyticsCards from "./AnalyticsCards";
import CategoryTable from "./CategoryTable";
import OrdersChart from "./OrdersChart";
import PaymentChart from "./PaymentChart";
import RecentOrdersTable from "./RecentOrdersTable";
import RevenueChart from "./RevenueChart";
import TopItemsTable from "./TopItemsTable";

const FILTER_OPTIONS: Array<{ value: AnalyticsTimeFilter; label: string }> = [
  { value: "today", label: "Today" },
  { value: "yesterday", label: "Yesterday" },
  { value: "last7Days", label: "Last 7 Days" },
  { value: "last30Days", label: "Last 30 Days" },
  { value: "thisMonth", label: "This Month" },
  { value: "custom", label: "Custom Date Range" },
];

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatDate(value: Date | null): string {
  if (!value) {
    return "-";
  }

  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(value);
}

function downloadCsv(filename: string, rows: string[][]) {
  const csv = rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

function AnalyticsSkeleton() {
  return (
    <div className="space-y-4">
      <div className="h-24 animate-pulse rounded-2xl border border-white/10 bg-white/10" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, index) => (
          <div key={`analytics-card-skeleton-${index}`} className="h-24 animate-pulse rounded-2xl border border-white/10 bg-white/10" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <div className="h-72 animate-pulse rounded-2xl border border-white/10 bg-white/10" />
        <div className="h-72 animate-pulse rounded-2xl border border-white/10 bg-white/10" />
      </div>
      <div className="h-72 animate-pulse rounded-2xl border border-white/10 bg-white/10" />
    </div>
  );
}

export default function AnalyticsManagement() {
  const {
    loading,
    error,
    isConfigured,
    timeFilter,
    customRange,
    setTimeFilter,
    setCustomRange,
    summary,
    revenueSeries,
    ordersSeries,
    paymentBreakdown,
    topItems,
    categorySales,
    recentCompletedOrders,
    filteredOrders,
  } = useAnalytics();

  const exportRows = useMemo(
    () =>
      filteredOrders.map((order) => [
        order.orderNumber,
        order.customerName,
        order.phone || "-",
        String(order.grandTotal),
        order.orderStatus,
        order.paymentMethod,
        formatDate(order.createdAt),
      ]),
    [filteredOrders]
  );

  const handleExportCsv = () => {
    downloadCsv(`chaapwale-analytics-${Date.now()}.csv`, [
      ["Order Number", "Customer", "Phone", "Amount", "Order Status", "Payment Method", "Created At"],
      ...exportRows,
    ]);
  };

  const handleExportExcel = () => {
    const workbook = XLSX.utils.book_new();

    const summaryRows = [
      ["Today's Revenue", formatCurrency(summary.totalRevenue)],
      ["Today's Orders", String(summary.totalOrders)],
      ["Completed Orders", String(summary.completedOrders)],
      ["Pending Orders", String(summary.pendingOrders)],
      ["Cancelled Orders", String(summary.cancelledOrders)],
      ["Average Order Value", formatCurrency(summary.averageOrderValue)],
      ["Online Payments", String(summary.onlinePayments)],
      ["Cash On Delivery", String(summary.cashOnDelivery)],
    ];

    const summarySheet = XLSX.utils.aoa_to_sheet([["Metric", "Value"], ...summaryRows]);
    XLSX.utils.book_append_sheet(workbook, summarySheet, "Summary");

    const ordersSheet = XLSX.utils.aoa_to_sheet([
      ["Order Number", "Customer", "Phone", "Amount", "Order Status", "Payment Method", "Created At"],
      ...exportRows,
    ]);
    XLSX.utils.book_append_sheet(workbook, ordersSheet, "Orders");

    const topItemsSheet = XLSX.utils.aoa_to_sheet([
      ["Item Name", "Orders Sold", "Revenue Generated"],
      ...topItems.map((item) => [item.name, String(item.ordersSold), String(item.revenueGenerated)]),
    ]);
    XLSX.utils.book_append_sheet(workbook, topItemsSheet, "Top Items");

    const categorySheet = XLSX.utils.aoa_to_sheet([
      ["Category", "Orders", "Revenue"],
      ...categorySales.map((row) => [row.category, String(row.orders), String(row.revenue)]),
    ]);
    XLSX.utils.book_append_sheet(workbook, categorySheet, "Category Sales");

    XLSX.writeFile(workbook, `chaapwale-analytics-${Date.now()}.xlsx`);
  };

  if (!isConfigured) {
    return (
      <section className="rounded-2xl border border-red-500/40 bg-red-500/10 p-6 text-red-100">
        <h2 className="text-xl font-semibold">Firestore not configured</h2>
        <p className="mt-2 text-sm text-red-100/80">
          Analytics requires NEXT_PUBLIC_FIREBASE_* environment variables.
        </p>
      </section>
    );
  }

  if (loading) {
    return <AnalyticsSkeleton />;
  }

  return (
    <section className="space-y-4">
      {error ? (
        <div className="rounded-2xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-100">
          {error}
        </div>
      ) : null}

      <div className="rounded-2xl border border-white/10 bg-[#141414]/92 p-4 shadow-[0_14px_38px_rgba(0,0,0,0.35)]">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-end xl:justify-between">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3 xl:grid-cols-6">
            <label className="space-y-2 md:col-span-3 xl:col-span-2">
              <span className="text-xs uppercase tracking-[0.12em] text-white/55">Time Filter</span>
              <select
                value={timeFilter}
                onChange={(event) => setTimeFilter(event.target.value as AnalyticsTimeFilter)}
                className="h-10 w-full rounded-xl border border-white/15 bg-[#101010] px-3 text-sm text-white outline-none focus:border-[#FF6B00]"
              >
                {FILTER_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            {timeFilter === "custom" ? (
              <>
                <label className="space-y-2">
                  <span className="text-xs uppercase tracking-[0.12em] text-white/55">Start Date</span>
                  <input
                    type="date"
                    value={customRange.startDate}
                    onChange={(event) =>
                      setCustomRange({
                        startDate: event.target.value,
                        endDate: customRange.endDate,
                      })
                    }
                    className="h-10 w-full rounded-xl border border-white/15 bg-[#101010] px-3 text-sm text-white outline-none focus:border-[#FF6B00]"
                  />
                </label>
                <label className="space-y-2">
                  <span className="text-xs uppercase tracking-[0.12em] text-white/55">End Date</span>
                  <input
                    type="date"
                    value={customRange.endDate}
                    onChange={(event) =>
                      setCustomRange({
                        startDate: customRange.startDate,
                        endDate: event.target.value,
                      })
                    }
                    className="h-10 w-full rounded-xl border border-white/15 bg-[#101010] px-3 text-sm text-white outline-none focus:border-[#FF6B00]"
                  />
                </label>
              </>
            ) : null}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-white/20 px-4 text-sm font-semibold text-white transition hover:border-[#FF6B00]"
            >
              Export CSV
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-white/20 px-4 text-sm font-semibold text-white transition hover:border-[#FF6B00]"
            >
              Export Excel
            </button>
          </div>
        </div>
      </div>

      <AnalyticsCards summary={summary} />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <RevenueChart data={revenueSeries} />
        <OrdersChart data={ordersSeries} />
      </div>

      <PaymentChart data={paymentBreakdown} />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <TopItemsTable rows={topItems} />
        <CategoryTable rows={categorySales} />
      </div>

      <RecentOrdersTable rows={recentCompletedOrders} />
    </section>
  );
}

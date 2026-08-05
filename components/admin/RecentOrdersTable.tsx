"use client";

import { useState } from "react";
import {
  formatDashboardCurrency,
  formatOrderTime,
  type DashboardOrder,
  type DashboardOrderStatus,
  type DashboardPaymentStatus,
} from "../../lib/admin/dashboard";
import EmptyState from "./EmptyState";

type RecentOrdersTableProps = {
  orders: DashboardOrder[];
  showEmptyState: boolean;
};

function getStatusBadgeClass(status: DashboardOrderStatus): string {
  if (status === "Pending") {
    return "border-amber-300/40 bg-amber-300/15 text-amber-100";
  }

  if (status === "Preparing") {
    return "border-sky-300/40 bg-sky-300/15 text-sky-100";
  }

  if (status === "Delivered") {
    return "border-emerald-300/40 bg-emerald-300/15 text-emerald-100";
  }

  if (status === "Cancelled") {
    return "border-rose-300/40 bg-rose-300/15 text-rose-100";
  }

  return "border-white/20 bg-white/5 text-white/80";
}

function getPaymentBadgeClass(status: DashboardPaymentStatus): string {
  if (status === "PAID") {
    return "border-emerald-300/40 bg-emerald-300/15 text-emerald-100";
  }

  if (status === "PENDING") {
    return "border-amber-300/40 bg-amber-300/15 text-amber-100";
  }

  if (status === "FAILED") {
    return "border-rose-300/40 bg-rose-300/15 text-rose-100";
  }

  return "border-white/20 bg-white/5 text-white/80";
}

export default function RecentOrdersTable({ orders, showEmptyState }: RecentOrdersTableProps) {
  const [selectedOrder, setSelectedOrder] = useState<DashboardOrder | null>(null);

  if (showEmptyState) {
    return <EmptyState title="No orders today" description="Latest orders will appear here automatically." />;
  }

  return (
    <>
      <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#141414]/92 shadow-[0_14px_38px_rgba(0,0,0,0.35)]">
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-4 sm:px-6">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-white/50">Realtime</p>
            <h2 className="mt-1 text-lg font-semibold text-white sm:text-xl">Latest 10 Orders</h2>
          </div>
        </div>

        <div className="hidden overflow-x-auto lg:block">
          <table className="min-w-full divide-y divide-white/10">
            <thead className="bg-white/[0.03]">
              <tr className="text-left text-xs uppercase tracking-[0.12em] text-white/55">
                <th className="px-4 py-3 font-medium">Order Number</th>
                <th className="px-4 py-3 font-medium">Customer Name</th>
                <th className="px-4 py-3 font-medium">Phone</th>
                <th className="px-4 py-3 font-medium">Amount</th>
                <th className="px-4 py-3 font-medium">Payment</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Time</th>
                <th className="px-4 py-3 font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10 text-sm text-white/80">
              {orders.map((order) => (
                <tr key={order.id} className="transition hover:bg-white/[0.04]">
                  <td className="px-4 py-3 font-semibold text-white">{order.orderNumber}</td>
                  <td className="px-4 py-3">{order.customerName}</td>
                  <td className="px-4 py-3">{order.phone || "-"}</td>
                  <td className="px-4 py-3 font-medium">{formatDashboardCurrency(order.amount)}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${getPaymentBadgeClass(order.paymentStatus)}`}>
                      {order.paymentMethod} / {order.paymentStatus}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${getStatusBadgeClass(order.orderStatus)}`}>
                      {order.orderStatus}
                    </span>
                  </td>
                  <td className="px-4 py-3">{formatOrderTime(order.createdAt)}</td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => setSelectedOrder(order)}
                      className="rounded-lg border border-white/20 px-3 py-1.5 text-xs font-semibold text-white transition hover:border-[#FF6B00]"
                    >
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="space-y-3 p-4 lg:hidden">
          {orders.map((order) => (
            <div key={`mobile-${order.id}`} className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-white">{order.orderNumber}</p>
                  <p className="mt-1 text-xs text-white/60">{formatOrderTime(order.createdAt)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedOrder(order)}
                  className="rounded-lg border border-white/20 px-3 py-1 text-[11px] font-semibold text-white transition hover:border-[#FF6B00]"
                >
                  View
                </button>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-white/75">
                <p>{order.customerName}</p>
                <p className="text-right">{order.phone || "-"}</p>
                <p>{formatDashboardCurrency(order.amount)}</p>
                <p className="text-right">{order.paymentMethod}</p>
              </div>

              <div className="mt-3 flex items-center justify-between">
                <span className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-semibold ${getPaymentBadgeClass(order.paymentStatus)}`}>
                  {order.paymentStatus}
                </span>
                <span className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-semibold ${getStatusBadgeClass(order.orderStatus)}`}>
                  {order.orderStatus}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {selectedOrder ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 sm:items-center" role="dialog" aria-modal="true">
          <div className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#101010] p-5 shadow-[0_20px_60px_rgba(0,0,0,0.5)]">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-white">Order {selectedOrder.orderNumber}</h3>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="rounded-lg border border-white/20 px-3 py-1.5 text-sm text-white transition hover:border-[#FF6B00]"
              >
                Close
              </button>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-2 text-sm text-white/80 sm:grid-cols-2">
              <p><span className="text-white/55">Customer:</span> {selectedOrder.customerName}</p>
              <p><span className="text-white/55">Phone:</span> {selectedOrder.phone || "-"}</p>
              <p><span className="text-white/55">Amount:</span> {formatDashboardCurrency(selectedOrder.amount)}</p>
              <p><span className="text-white/55">Payment:</span> {selectedOrder.paymentMethod}</p>
              <p><span className="text-white/55">Payment Status:</span> {selectedOrder.paymentStatus}</p>
              <p><span className="text-white/55">Order Status:</span> {selectedOrder.orderStatus}</p>
              <p><span className="text-white/55">Time:</span> {formatOrderTime(selectedOrder.createdAt)}</p>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

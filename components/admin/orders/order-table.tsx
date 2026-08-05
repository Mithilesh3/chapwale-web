"use client";

import StatusBadge from "./status-badge";
import { type AdminOrderRecord } from "../../../hooks/use-orders";

type OrderTableProps = {
  orders: AdminOrderRecord[];
  onSelectOrder: (order: AdminOrderRecord) => void;
};

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatCreatedTime(value: Date | null): string {
  if (!value) {
    return "Pending sync";
  }

  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(value);
}

export default function OrderTable({ orders, onSelectOrder }: OrderTableProps) {
  return (
    <>
      <div className="hidden overflow-x-auto lg:block">
        <table className="min-w-full divide-y divide-white/10">
          <thead className="bg-white/[0.03]">
            <tr className="text-left text-xs uppercase tracking-[0.12em] text-white/55">
              <th className="px-4 py-3 font-medium">Order Number</th>
              <th className="px-4 py-3 font-medium">Customer Name</th>
              <th className="px-4 py-3 font-medium">Phone</th>
              <th className="px-4 py-3 font-medium">Order Type</th>
              <th className="px-4 py-3 font-medium">Payment Method</th>
              <th className="px-4 py-3 font-medium">Payment Status</th>
              <th className="px-4 py-3 font-medium">Order Status</th>
              <th className="px-4 py-3 font-medium">Items Count</th>
              <th className="px-4 py-3 font-medium">Grand Total</th>
              <th className="px-4 py-3 font-medium">Created Time</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10 text-sm text-white/80">
            {orders.map((order) => (
              <tr
                key={order.id}
                onClick={() => onSelectOrder(order)}
                className="cursor-pointer transition hover:bg-white/[0.04]"
              >
                <td className="px-4 py-3 font-semibold text-white">{order.orderNumber}</td>
                <td className="px-4 py-3">{order.customerName}</td>
                <td className="px-4 py-3">{order.phone || "-"}</td>
                <td className="px-4 py-3">{order.orderType}</td>
                <td className="px-4 py-3 uppercase">{order.paymentMethod || "-"}</td>
                <td className="px-4 py-3">
                  <StatusBadge type="payment" status={order.paymentStatus} />
                </td>
                <td className="px-4 py-3">
                  <StatusBadge type="order" status={order.orderStatus} />
                </td>
                <td className="px-4 py-3">{order.itemsCount}</td>
                <td className="px-4 py-3 font-medium">{formatCurrency(order.grandTotal)}</td>
                <td className="px-4 py-3">{formatCreatedTime(order.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="space-y-3 p-4 lg:hidden">
        {orders.map((order) => (
          <button
            key={`mobile-${order.id}`}
            type="button"
            onClick={() => onSelectOrder(order)}
            className="w-full rounded-xl border border-white/10 bg-white/[0.03] p-4 text-left transition hover:border-white/20"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-white">{order.orderNumber}</p>
                <p className="mt-1 text-xs text-white/60">{formatCreatedTime(order.createdAt)}</p>
              </div>
              <StatusBadge type="order" status={order.orderStatus} />
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-white/70">
              <p>{order.customerName}</p>
              <p className="text-right">{formatCurrency(order.grandTotal)}</p>
              <p>{order.orderType}</p>
              <p className="text-right">Items: {order.itemsCount}</p>
              <p>{order.phone || "-"}</p>
              <p className="text-right uppercase">{order.paymentMethod || "-"}</p>
            </div>

            <div className="mt-3 flex items-center justify-between gap-2">
              <StatusBadge type="payment" status={order.paymentStatus} />
            </div>
          </button>
        ))}
      </div>
    </>
  );
}

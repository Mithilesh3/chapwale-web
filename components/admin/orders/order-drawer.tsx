"use client";

import { useMemo, useState } from "react";
import { type AdminOrderRecord } from "../../../hooks/use-orders";
import {
  canTransitionOrderStatus,
  type OrderStatus,
} from "../../../lib/order-status";
import StatusBadge from "./status-badge";
import StatusSelector from "./status-selector";
import { getSafeErrorMessage } from "../../../lib/auth-errors";

type OrderDrawerProps = {
  order: AdminOrderRecord | null;
  isUpdating: boolean;
  onClose: () => void;
  onUpdateStatus: (nextStatus: OrderStatus) => Promise<void>;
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

export default function OrderDrawer({
  order,
  isUpdating,
  onClose,
  onUpdateStatus,
}: OrderDrawerProps) {
  const [nextStatus, setNextStatus] = useState<OrderStatus>(order?.orderStatus ?? "Pending");
  const [updateError, setUpdateError] = useState<string | null>(null);

  const canSubmit = useMemo(() => {
    if (!order) {
      return false;
    }

    return canTransitionOrderStatus(order.orderStatus, nextStatus);
  }, [nextStatus, order]);

  const submitStatusUpdate = async () => {
    if (!order || !canSubmit || isUpdating) {
      return;
    }

    if (nextStatus === "Cancelled" && order.orderStatus !== "Cancelled") {
      const confirmed = window.confirm("Are you sure you want to cancel this order?");
      if (!confirmed) {
        return;
      }
    }

    try {
      setUpdateError(null);
      await onUpdateStatus(nextStatus);
    } catch (error) {
      setUpdateError(getSafeErrorMessage(error, "Unable to update order status."));
    }
  };

  return (
    <>
      <aside
        className={`fixed inset-y-0 right-0 z-50 w-full max-w-md transform border-l border-white/10 bg-[#101010] p-5 shadow-[-24px_0_50px_rgba(0,0,0,0.48)] transition duration-300 sm:max-w-lg ${
          order ? "translate-x-0" : "translate-x-full"
        }`}
        aria-hidden={!order}
      >
        {order ? (
          <div className="flex h-full flex-col">
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <p className="text-xs uppercase tracking-[0.18em] text-white/50">Order Details</p>
                <h3 className="mt-2 text-xl font-semibold text-white">{order.orderNumber}</h3>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-white/20 px-3 py-1.5 text-sm text-white/85 transition hover:border-[#FF6B00]"
              >
                Close
              </button>
            </div>

            <div className="mt-5 space-y-4 overflow-y-auto pr-1">
              <div className="rounded-xl border border-white/10 bg-white/5 p-4 text-sm text-white/80">
                <p className="font-semibold text-white">Customer Details</p>
                <p className="mt-2"><span className="text-white/55">Name:</span> {order.customerName}</p>
                <p className="mt-1"><span className="text-white/55">Phone:</span> {order.phone || "-"}</p>
                <p className="mt-1"><span className="text-white/55">Order Type:</span> {order.orderType}</p>
                <p className="mt-1"><span className="text-white/55">Created Time:</span> {formatCreatedTime(order.createdAt)}</p>
              </div>

              <div className="rounded-xl border border-white/10 bg-white/5 p-4 text-sm text-white/80">
                <p className="font-semibold text-white">Delivery Details</p>
                <p className="mt-2"><span className="text-white/55">Address:</span> {order.deliveryAddress || "-"}</p>
                <p className="mt-1"><span className="text-white/55">Landmark:</span> {order.landmark || "-"}</p>
                <p className="mt-1"><span className="text-white/55">Instructions:</span> {order.deliveryInstructions || "-"}</p>
              </div>

              <div className="rounded-xl border border-white/10 bg-white/5 p-4 text-sm text-white/80">
                <p className="font-semibold text-white">Payment</p>
                <p className="mt-2"><span className="text-white/55">Method:</span> {order.paymentMethod || "-"}</p>
                <div className="mt-2 flex items-center gap-2">
                  <span className="text-white/55">Payment Status:</span>
                  <StatusBadge type="payment" status={order.paymentStatus} />
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <span className="text-white/55">Order Status:</span>
                  <StatusBadge type="order" status={order.orderStatus} />
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                <p className="text-sm font-semibold text-white">Ordered Items</p>
                {order.items.length === 0 ? (
                  <p className="mt-2 text-sm text-white/60">No items found for this order.</p>
                ) : (
                  <ul className="mt-3 space-y-2">
                    {order.items.map((item) => (
                      <li
                        key={`${order.id}-${item.id}`}
                        className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white/80"
                      >
                        <div className="flex items-center justify-between">
                          <span>
                            {item.name}
                            {item.variantLabel ? ` (${item.variantLabel})` : ""}
                          </span>
                          <span>Qty: {item.quantity}</span>
                        </div>
                        <p className="mt-1 text-xs text-white/60">Unit: {formatCurrency(item.unitPrice ?? item.price)}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-xl border border-white/10 bg-[#171717] p-4">
                <p className="text-sm text-white/70">Subtotal: {formatCurrency(order.subtotal)}</p>
                <p className="mt-1 text-sm text-white/70">GST: {formatCurrency(order.gst)}</p>
                <p className="mt-3 text-lg font-semibold text-white">Grand Total: {formatCurrency(order.grandTotal)}</p>
              </div>
            </div>

            <div className="mt-4 space-y-3 border-t border-white/10 pt-4">
              <StatusSelector
                currentStatus={order.orderStatus}
                selectedStatus={nextStatus}
                disabled={isUpdating}
                onChange={setNextStatus}
              />

              {updateError ? (
                <p className="rounded-lg border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs text-red-100">
                  {updateError}
                </p>
              ) : null}

              {!canSubmit ? (
                <p className="text-xs text-white/60">
                  This status transition is not allowed from the current state.
                </p>
              ) : null}

              <button
                type="button"
                onClick={submitStatusUpdate}
                disabled={!canSubmit || isUpdating || nextStatus === order.orderStatus}
                className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-gradient-to-r from-[#FF6B00] to-[#E53935] text-sm font-semibold text-white shadow-[0_10px_24px_rgba(255,107,0,0.28)] transition duration-300 hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isUpdating ? "Updating..." : "Update Status"}
              </button>
            </div>
          </div>
        ) : null}
      </aside>

      {order ? (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-black/55"
          onClick={onClose}
          aria-label="Close order details"
        />
      ) : null}
    </>
  );
}

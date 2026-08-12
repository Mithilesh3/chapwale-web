"use client";

import { useState } from "react";
import { type OrderStatus } from "../../lib/order-status";
import { type LiveOrder, formatOrderCurrency, formatOrderDateTime } from "../../lib/admin/orders";
import OrderStatusButtons from "./OrderStatusButtons";
import StatusBadge from "./StatusBadge";
import { getSafeErrorMessage } from "../../lib/auth-errors";

type OrderDetailsDrawerProps = {
  order: LiveOrder | null;
  updating: boolean;
  onClose: () => void;
  onStatusChange: (nextStatus: OrderStatus) => Promise<void>;
};

export default function OrderDetailsDrawer({
  order,
  updating,
  onClose,
  onStatusChange,
}: OrderDetailsDrawerProps) {
  const [actionError, setActionError] = useState<string | null>(null);

  const handleStatusAction = async (nextStatus: OrderStatus) => {
    if (!order) {
      return;
    }

    if (nextStatus === "Cancelled" && order.orderStatus !== "Cancelled") {
      const confirmed = window.confirm("Are you sure you want to cancel this order?");
      if (!confirmed) {
        return;
      }
    }

    try {
      setActionError(null);
      await onStatusChange(nextStatus);
    } catch (error) {
      setActionError(getSafeErrorMessage(error, "Unable to update status right now."));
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
                <p className="font-semibold text-white">Customer</p>
                <p className="mt-2"><span className="text-white/55">Name:</span> {order.customerName}</p>
                <p className="mt-1"><span className="text-white/55">Phone:</span> {order.phone || "-"}</p>
                <p className="mt-1"><span className="text-white/55">Order Time:</span> {formatOrderDateTime(order.createdAt)}</p>
                <p className="mt-1"><span className="text-white/55">Order Type:</span> {order.orderType}</p>
              </div>

              <div className="rounded-xl border border-white/10 bg-white/5 p-4 text-sm text-white/80">
                <p className="font-semibold text-white">Delivery</p>
                <p className="mt-2"><span className="text-white/55">Address:</span> {order.deliveryAddress || "-"}</p>
                <p className="mt-1"><span className="text-white/55">Landmark:</span> {order.landmark || "-"}</p>
                <p className="mt-1"><span className="text-white/55">Instructions:</span> {order.deliveryInstructions || "-"}</p>
              </div>

              <div className="rounded-xl border border-white/10 bg-white/5 p-4 text-sm text-white/80">
                <p className="font-semibold text-white">Payment</p>
                <p className="mt-2"><span className="text-white/55">Method:</span> {order.paymentMethod}</p>
                <div className="mt-2 flex items-center gap-2">
                  <span className="text-white/55">Payment Status:</span>
                  <StatusBadge type="payment" status={order.paymentStatus} />
                </div>
                <p className="mt-2"><span className="text-white/55">Transaction ID:</span> {order.transactionId ?? "-"}</p>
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
                          <span>{item.name}</span>
                          <span>Qty: {item.quantity}</span>
                        </div>
                        <p className="mt-1 text-xs text-white/60">Price: {formatOrderCurrency(item.price)}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-xl border border-white/10 bg-[#171717] p-4">
                <p className="text-sm text-white/70">Subtotal: {formatOrderCurrency(order.subtotal)}</p>
                <p className="mt-1 text-sm text-white/70">GST: {formatOrderCurrency(order.gst)}</p>
                <p className="mt-1 text-sm text-white/70">Delivery Charge: {formatOrderCurrency(order.deliveryCharge)}</p>
                <p className="mt-1 text-sm text-white/70">Discount: {formatOrderCurrency(order.discount)}</p>
                <p className="mt-3 text-lg font-semibold text-white">Grand Total: {formatOrderCurrency(order.grandTotal)}</p>
              </div>
            </div>

            <div className="mt-4 space-y-3 border-t border-white/10 pt-4">
              <div className="flex items-center gap-2">
                <span className="text-xs uppercase tracking-[0.12em] text-white/60">Current Status</span>
                <StatusBadge type="order" status={order.orderStatus} />
              </div>

              <OrderStatusButtons
                currentStatus={order.orderStatus}
                disabled={updating}
                onAction={handleStatusAction}
              />

              {actionError ? (
                <p className="rounded-lg border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs text-red-100">
                  {actionError}
                </p>
              ) : null}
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

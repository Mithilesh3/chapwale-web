"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { useAdminAuth } from "../../hooks/use-admin-auth";
import { useAdminOrderDetails } from "../../hooks/use-admin-order-details";
import {
  getNextActions,
  statusActionClass,
  statusActionLabel,
} from "../../lib/admin/order-details";
import { formatOrderCurrency, formatOrderDateTime } from "../../lib/admin/orders";
import { getSafeErrorMessage } from "../../lib/auth-errors";
import { type OrderStatus } from "../../lib/order-status";
import StatusBadge from "./StatusBadge";

function PaymentMethodBadge({ value }: { value: string }) {
  const normalized = value.trim().toUpperCase();

  if (normalized === "ONLINE") {
    return <span className="inline-flex rounded-full border border-sky-300/45 bg-sky-300/12 px-2.5 py-1 text-xs font-semibold text-sky-100">ONLINE</span>;
  }

  if (normalized === "COD") {
    return <span className="inline-flex rounded-full border border-amber-300/45 bg-amber-300/12 px-2.5 py-1 text-xs font-semibold text-amber-100">COD</span>;
  }

  return <span className="inline-flex rounded-full border border-white/20 bg-white/5 px-2.5 py-1 text-xs font-semibold text-white/80">{normalized || "UNKNOWN"}</span>;
}

type OrderDetailsManagementProps = {
  orderId: string;
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-white/10 bg-[#141414]/92 p-5">
      <h3 className="text-lg font-semibold text-white">{title}</h3>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function DetailsRow({ label, value }: { label: string; value: string }) {
  return (
    <p className="text-sm text-white/80">
      <span className="text-white/55">{label}:</span> {value || "-"}
    </p>
  );
}

function Skeleton() {
  return (
    <div className="space-y-4">
      <div className="h-24 animate-pulse rounded-2xl border border-white/10 bg-[#141414]/92" />
      <div className="h-64 animate-pulse rounded-2xl border border-white/10 bg-[#141414]/92" />
      <div className="h-64 animate-pulse rounded-2xl border border-white/10 bg-[#141414]/92" />
    </div>
  );
}

export default function OrderDetailsManagement({ orderId }: OrderDetailsManagementProps) {
  const { user } = useAdminAuth();
  const { order, loading, error, isConfigured, updating, updateStatus } = useAdminOrderDetails(orderId);
  const [actionError, setActionError] = useState<string | null>(null);

  if (!isConfigured) {
    return (
      <section className="rounded-2xl border border-red-500/40 bg-red-500/10 p-6 text-red-100">
        <h2 className="text-xl font-semibold">Firestore not configured</h2>
        <p className="mt-2 text-sm text-red-100/80">
          Orders requires NEXT_PUBLIC_FIREBASE_* environment variables.
        </p>
      </section>
    );
  }

  if (loading) {
    return <Skeleton />;
  }

  if (error || !order) {
    return (
      <section className="rounded-2xl border border-red-500/40 bg-red-500/10 p-6 text-red-100">
        <h2 className="text-xl font-semibold">Unable to load order</h2>
        <p className="mt-2 text-sm text-red-100/80">{error ?? "Order not found."}</p>
        <Link
          href="/admin/orders"
          className="mt-4 inline-flex rounded-lg border border-red-300/50 px-3 py-2 text-sm font-semibold text-red-100"
        >
          Back To Orders
        </Link>
      </section>
    );
  }

  const actions = getNextActions(order.orderStatus);

  const handleStatusAction = async (nextStatus: OrderStatus) => {
    if (nextStatus === "Cancelled" && order.orderStatus !== "Cancelled") {
      const confirmed = window.confirm("Are you sure you want to cancel this order?");
      if (!confirmed) {
        return;
      }
    }

    try {
      setActionError(null);
      await updateStatus(nextStatus, user?.uid ?? "");
    } catch (nextError) {
      setActionError(getSafeErrorMessage(nextError, "Unable to update order status."));
    }
  };

  return (
    <section className="space-y-4">
      <header className="rounded-2xl border border-white/10 bg-[#141414]/92 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-white/50">Order Details</p>
            <h2 className="mt-2 text-2xl font-semibold text-white">{order.orderNumber}</h2>
          </div>

          <Link
            href="/admin/orders"
            className="inline-flex rounded-lg border border-white/20 px-3 py-2 text-sm font-semibold text-white transition hover:border-[#FF6B00]"
          >
            Back To Orders
          </Link>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Section title="Order Information">
          <div className="space-y-2">
            <DetailsRow label="Order Number" value={order.orderNumber} />
            <DetailsRow label="Date & Time" value={formatOrderDateTime(order.createdAt)} />
            <DetailsRow label="Customer Name" value={order.customerName} />
            <DetailsRow label="Phone Number" value={order.phone} />
            <DetailsRow label="Delivery Address" value={order.deliveryAddress} />
            <DetailsRow label="Landmark" value={order.landmark} />
            <DetailsRow label="Delivery Instructions" value={order.deliveryInstructions} />
            <DetailsRow label="Order Type" value={order.orderType} />
            <div className="flex items-center gap-2 text-sm text-white/80">
              <span className="text-white/55">Payment Method:</span>
              <PaymentMethodBadge value={order.paymentMethod} />
            </div>
            <DetailsRow label="Razorpay Transaction ID" value={order.transactionId ?? "-"} />
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="text-sm text-white/70">Payment Status:</span>
            <StatusBadge type="payment" status={order.paymentStatus} />
          </div>

          <p className="mt-4 text-base font-semibold text-white">
            Grand Total: {formatOrderCurrency(order.grandTotal)}
          </p>
        </Section>

        <Section title="Live Status Management">
          <div className="flex items-center gap-2">
            <span className="text-sm text-white/70">Current Status:</span>
            <StatusBadge type="order" status={order.orderStatus} />
          </div>

          {actions.length > 0 ? (
            <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {actions.map((status) => (
                <button
                  key={status}
                  type="button"
                  disabled={updating}
                  onClick={() => {
                    void handleStatusAction(status);
                  }}
                  className={`inline-flex h-11 items-center justify-center rounded-xl border px-3 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${statusActionClass(status)}`}
                >
                  {updating ? "Updating..." : statusActionLabel(status)}
                </button>
              ))}
            </div>
          ) : (
            <p className="mt-4 text-sm text-white/70">No actions available for this status.</p>
          )}

          {actionError ? (
            <p className="mt-3 rounded-lg border border-red-500/35 bg-red-500/10 px-3 py-2 text-sm text-red-100">
              {actionError}
            </p>
          ) : null}

          {order.statusHistory.length > 0 ? (
            <div className="mt-5 rounded-xl border border-white/10 bg-white/[0.03] p-3">
              <p className="text-sm font-semibold text-white">Status History</p>
              <ul className="mt-2 space-y-1 text-sm text-white/80">
                {order.statusHistory.map((entry, index) => (
                  <li key={`${entry.status}-${entry.time?.getTime() ?? index}`}>
                    {entry.status} - {formatOrderDateTime(entry.time)}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </Section>
      </div>

      <Section title="Order Items">
        {order.items.length === 0 ? (
          <p className="text-sm text-white/70">No items found for this order.</p>
        ) : (
          <div className="space-y-3">
            {order.items.map((item) => (
              <div
                key={`${order.id}-${item.id}`}
                className="grid grid-cols-[56px_1fr_auto] items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3"
              >
                <div className="relative h-14 w-14 overflow-hidden rounded-lg border border-white/10 bg-[#1a1a1a]">
                  {item.image ? (
                    <Image src={item.image} alt={item.name} fill className="object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[10px] text-white/50">No Image</div>
                  )}
                </div>

                <div>
                  <p className="text-sm font-semibold text-white">{item.name}</p>
                  <p className="text-xs text-white/65">Qty: {item.quantity}</p>
                </div>

                <div className="text-right">
                  <p className="text-sm text-white/80">{formatOrderCurrency(item.price)}</p>
                  <p className="text-sm font-semibold text-white">
                    {formatOrderCurrency(item.price * item.quantity)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="mt-4 rounded-xl border border-white/10 bg-[#171717] p-4 text-sm text-white/80">
          <p>Subtotal: {formatOrderCurrency(order.subtotal)}</p>
          <p className="mt-1">GST: {formatOrderCurrency(order.gst)}</p>
          <p className="mt-1">Discount: {formatOrderCurrency(order.discount)}</p>
          <p className="mt-1">Delivery Charge: {formatOrderCurrency(order.deliveryCharge)}</p>
          <p className="mt-3 text-base font-semibold text-white">
            Grand Total: {formatOrderCurrency(order.grandTotal)}
          </p>
        </div>
      </Section>
    </section>
  );
}

import Image from "next/image";
import Link from "next/link";
import { useMemo } from "react";
import {
  formatCurrency,
  formatOrderDate,
} from "../../lib/my-orders";
import { type OrderStatus } from "../../lib/order-status";
import { type CustomerOrder } from "../../types/my-order";
import OrderStatusBadge from "./order-status-badge";

type OrderCardProps = {
  order: CustomerOrder;
  reordering: boolean;
  onReorder: () => Promise<void>;
};

const ACTIVE_TRACKABLE_STATUSES: ReadonlyArray<OrderStatus> = [
  "Pending",
  "Accepted",
  "Preparing",
  "Ready",
  "Out for Delivery",
];

function shortAddress(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) {
    return "Address unavailable";
  }

  if (trimmed.length <= 64) {
    return trimmed;
  }

  return `${trimmed.slice(0, 61)}...`;
}

function formatPaymentStatus(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) {
    return "Pending";
  }

  return trimmed.toUpperCase();
}

function formatPaymentMethod(value: string): string {
  const next = value.trim();
  if (!next) {
    return "-";
  }

  return next.toUpperCase();
}

export default function OrderCard({ order, reordering, onReorder }: OrderCardProps) {
  const totalQuantity = useMemo(
    () => order.items.reduce((total, item) => total + item.quantity, 0),
    [order.items]
  );
  const firstItem = useMemo(() => order.items[0] ?? null, [order.items]);
  const orderDetailsHref = useMemo(
    () => `/my-orders/${encodeURIComponent(order.orderNumber)}`,
    [order.orderNumber]
  );
  const trackHref = useMemo(
    () => `/checkout/status?order=${encodeURIComponent(order.orderNumber)}`,
    [order.orderNumber]
  );

  const shouldShowTrack = useMemo(
    () => ACTIVE_TRACKABLE_STATUSES.includes(order.orderStatus),
    [order.orderStatus]
  );
  const shouldShowOrderAgain = order.orderStatus === "Delivered";
  const shouldShowViewOrder = order.orderStatus === "Delivered" || order.orderStatus === "Cancelled";

  return (
    <article className="rounded-2xl border border-white/10 bg-[#121212] p-4 shadow-[0_14px_32px_rgba(0,0,0,0.28)] sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-white/15 bg-white/5">
            {firstItem ? (
              <Image
                src={firstItem.image || "/images/branding/image.png"}
                alt={firstItem.name}
                fill
                sizes="64px"
                className="object-cover"
              />
            ) : null}
          </div>

          <div className="min-w-0">
            <p className="text-xs uppercase tracking-[0.14em] text-white/50">Order Number</p>
            <p className="mt-1 truncate text-base font-semibold text-white">{order.orderNumber}</p>
            <p className="mt-1 text-xs text-white/60">{formatOrderDate(order.createdAt)}</p>
            <p className="mt-2 text-sm text-white/70">{shortAddress(order.deliveryAddress)}</p>
          </div>
        </div>

        <OrderStatusBadge status={order.orderStatus} />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-2 text-sm text-white/75 sm:grid-cols-2 lg:grid-cols-4">
        <p className="rounded-lg border border-white/10 bg-white/5 px-3 py-2">Items: {order.items.length}</p>
        <p className="rounded-lg border border-white/10 bg-white/5 px-3 py-2">Quantity: {totalQuantity}</p>
        <p className="rounded-lg border border-white/10 bg-white/5 px-3 py-2">Payment: {formatPaymentStatus(order.paymentStatus)}</p>
        <p className="rounded-lg border border-white/10 bg-white/5 px-3 py-2">Total: {formatCurrency(order.grandTotal)}</p>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-2 text-sm text-white/75 sm:grid-cols-2">
        <p>Payment Method: {formatPaymentMethod(order.paymentMethod)}</p>
        <p>First Item: {firstItem?.name ?? "-"}</p>
      </div>

      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
        {shouldShowTrack ? (
          <Link
            href={trackHref}
            className="inline-flex h-10 w-full items-center justify-center rounded-xl border border-white/20 px-4 text-sm font-semibold text-white transition hover:border-[#FF6B00] sm:w-auto"
          >
            Track Order
          </Link>
        ) : null}

        {shouldShowOrderAgain ? (
          <button
            type="button"
            onClick={() => {
              void onReorder();
            }}
            disabled={reordering}
            className="inline-flex h-10 w-full items-center justify-center rounded-xl bg-gradient-to-r from-[#FF6B00] to-[#E53935] px-4 text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-60 sm:w-auto"
          >
            {reordering ? "Adding..." : "Order Again"}
          </button>
        ) : null}

        {shouldShowViewOrder ? (
          <Link
            href={orderDetailsHref}
            className="inline-flex h-10 w-full items-center justify-center rounded-xl border border-white/20 px-4 text-sm font-semibold text-white transition hover:border-[#FF6B00] sm:w-auto"
          >
            View Order
          </Link>
        ) : null}
      </div>
    </article>
  );
}

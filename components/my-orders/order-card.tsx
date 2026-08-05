import Link from "next/link";
import {
  formatCurrency,
  formatOrderDate,
  isPendingOrder,
} from "../../lib/my-orders";
import { type CustomerOrder } from "../../types/my-order";
import OrderStatusBadge from "./order-status-badge";

type OrderCardProps = {
  order: CustomerOrder;
  cancelling: boolean;
  reordering: boolean;
  onCancel: () => Promise<void>;
  onReorder: () => Promise<void>;
};

function formatPaymentMethod(value: string): string {
  const next = value.trim();
  if (!next) {
    return "-";
  }

  return next.toUpperCase();
}

export default function OrderCard({ order, cancelling, reordering, onCancel, onReorder }: OrderCardProps) {
  const totalQuantity = order.items.reduce((total, item) => total + item.quantity, 0);

  return (
    <article className="rounded-2xl border border-white/10 bg-[#121212] p-4 shadow-[0_14px_32px_rgba(0,0,0,0.28)]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.14em] text-white/50">Order Number</p>
          <p className="mt-1 text-base font-semibold text-white">{order.orderNumber}</p>
          <p className="mt-1 text-xs text-white/60">{formatOrderDate(order.createdAt)}</p>
        </div>
        <OrderStatusBadge status={order.orderStatus} />
      </div>

      <div className="mt-3 grid grid-cols-1 gap-2 text-sm text-white/75 sm:grid-cols-2">
        <p>Items: {order.items.length}</p>
        <p>Quantity: {totalQuantity}</p>
        <p>Payment Method: {formatPaymentMethod(order.paymentMethod)}</p>
        <p>Payment Status: {order.paymentStatus}</p>
      </div>

      <p className="mt-2 text-sm text-white/75">Delivery Address: {order.deliveryAddress || "Not provided"}</p>

      <div className="mt-3 rounded-xl border border-white/10 bg-white/5 p-3">
        <ul className="space-y-1 text-sm text-white/80">
          {order.items.slice(0, 3).map((item) => (
            <li key={`${order.id}-${item.id}`} className="flex items-center justify-between gap-2">
              <span className="truncate">{item.name}</span>
              <span className="shrink-0">x{item.quantity}</span>
            </li>
          ))}
        </ul>
        {order.items.length > 3 ? <p className="mt-1 text-xs text-white/60">+{order.items.length - 3} more item(s)</p> : null}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-base font-semibold text-white">Grand Total: {formatCurrency(order.grandTotal)}</p>
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/my-orders/${encodeURIComponent(order.orderNumber)}`}
            className="inline-flex h-9 items-center justify-center rounded-lg border border-white/20 px-3 text-xs font-semibold text-white transition hover:border-[#FF6B00]"
          >
            View Details
          </Link>
          {isPendingOrder(order.orderStatus) ? (
            <button
              type="button"
              onClick={() => {
                void onCancel();
              }}
              disabled={cancelling || reordering}
              className="inline-flex h-9 items-center justify-center rounded-lg border border-rose-300/45 px-3 text-xs font-semibold text-rose-100 transition hover:border-rose-200 disabled:opacity-60"
            >
              {cancelling ? "Cancelling..." : "Cancel Order"}
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => {
              void onReorder();
            }}
            disabled={reordering || cancelling}
            className="inline-flex h-9 items-center justify-center rounded-lg border border-white/20 px-3 text-xs font-semibold text-white transition hover:border-[#FF6B00] disabled:opacity-60"
          >
            {reordering ? "Adding..." : "Reorder"}
          </button>
        </div>
      </div>
    </article>
  );
}

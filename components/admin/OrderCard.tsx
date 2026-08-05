import { type LiveOrder, formatOrderCurrency, formatOrderDateTime } from "../../lib/admin/orders";
import StatusBadge from "./StatusBadge";

type OrderCardProps = {
  order: LiveOrder;
  onView: (order: LiveOrder) => void;
};

export default function OrderCard({ order, onView }: OrderCardProps) {
  return (
    <article className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-white">{order.orderNumber}</p>
          <p className="mt-1 text-xs text-white/60">{formatOrderDateTime(order.createdAt)}</p>
        </div>
        <button
          type="button"
          onClick={() => onView(order)}
          className="rounded-lg border border-white/20 px-3 py-1 text-[11px] font-semibold text-white transition hover:border-[#FF6B00]"
        >
          View
        </button>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-white/75">
        <p>{order.customerName}</p>
        <p className="text-right">{order.phone || "-"}</p>
        <p>{formatOrderCurrency(order.grandTotal)}</p>
        <p className="text-right">{order.orderType}</p>
        <p>{order.paymentMethod}</p>
        <p className="text-right">{order.paymentStatus}</p>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2">
        <StatusBadge type="order" status={order.orderStatus} />
        <StatusBadge type="payment" status={order.paymentStatus} />
      </div>
    </article>
  );
}

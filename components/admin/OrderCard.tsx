import { type LiveOrder, formatOrderCurrency, formatOrderDateTime } from "../../lib/admin/orders";
import { QuickActionButton, RiderLine, summarizeItems } from "./OrdersTable";
import StatusBadge, { PaymentBadge } from "./StatusBadge";

type OrderCardProps = {
  order: LiveOrder;
  onView: (order: LiveOrder) => void;
  onAdvance: (order: LiveOrder) => void;
  updating: boolean;
};

export default function OrderCard({ order, onView, onAdvance, updating }: OrderCardProps) {
  return (
    <article
      className={`rounded-xl border p-4 ${
        order.orderStatus === "Pending" ? "border-[#FF6B00]/45 bg-[#FF6B00]/[0.06]" : "border-white/10 bg-white/[0.03]"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-white">{order.orderNumber}</p>
          <p className="mt-0.5 text-xs text-white/55">
            {formatOrderDateTime(order.createdAt)} · {order.fulfilment === "pickup" ? "Pickup" : "Delivery"}
          </p>
        </div>
        <StatusBadge type="order" status={order.orderStatus} fulfilment={order.fulfilment} rejected={order.cancellationType === "rejected"} />
      </div>

      <p className="mt-3 text-sm text-white">
        {order.customerName}
        {order.phone ? <span className="text-white/55"> · {order.phone}</span> : null}
      </p>
      <p className="mt-1 text-xs leading-relaxed text-white/65">{summarizeItems(order)}</p>
      {order.fulfilment === "delivery" && order.deliveryAddress ? (
        <p className="mt-1 line-clamp-1 text-xs text-white/45">{order.deliveryAddress}</p>
      ) : null}
      {order.fulfilment === "delivery" ? <RiderLine order={order} /> : null}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <span className="text-base font-semibold text-white">{formatOrderCurrency(order.grandTotal)}</span>
        <PaymentBadge method={order.paymentMethod} status={order.paymentStatus} orderCancelled={order.orderStatus === "Cancelled"} />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => onView(order)}
          className="rounded-lg border border-white/20 px-3 py-2 text-xs font-semibold text-white transition hover:border-[#FF6B00]"
        >
          View
        </button>
        <QuickActionButton order={order} onAdvance={onAdvance} onView={onView} updating={updating} className="py-2" />
      </div>
    </article>
  );
}

import {
  formatKitchenCurrency,
  formatKitchenTime,
  type KitchenOrder,
} from "../../../lib/admin/kitchen";
import KitchenStatusButton from "./KitchenStatusButton";
import KitchenTimer from "./KitchenTimer";

type KitchenOrderCardProps = {
  order: KitchenOrder;
  updating: boolean;
  onMoveNext: (order: KitchenOrder) => Promise<void>;
};

function statusBadgeClass(status: KitchenOrder["orderStatus"]): string {
  if (status === "Accepted") {
    return "border-emerald-300/45 bg-emerald-500/15 text-emerald-100";
  }

  if (status === "Preparing") {
    return "border-orange-300/45 bg-orange-500/15 text-orange-100";
  }

  return "border-blue-300/45 bg-blue-500/15 text-blue-100";
}

export default function KitchenOrderCard({
  order,
  updating,
  onMoveNext,
}: KitchenOrderCardProps) {
  const quantity = order.items.reduce((total, item) => total + item.quantity, 0);

  return (
    <article className="rounded-2xl border border-white/10 bg-[#161616] p-4 shadow-[0_10px_26px_rgba(0,0,0,0.32)]">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs uppercase tracking-[0.16em] text-white/50">Order</p>
          <p className="mt-1 text-base font-semibold text-white">{order.orderNumber}</p>
          <p className="mt-1 text-xs text-white/60">{formatKitchenTime(order.createdAt)}</p>
        </div>

        <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${statusBadgeClass(order.orderStatus)}`}>
          {order.orderStatus}
        </span>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-1 text-sm text-white/80">
        <p>
          <span className="text-white/55">Customer:</span> {order.customerName}
        </p>
        <p>
          <span className="text-white/55">Order Type:</span> {order.fulfilment === "pickup" ? "Pickup" : "Delivery"}
        </p>
        <p>
          <span className="text-white/55">Items:</span> {order.items.length}
          <span className="text-white/55"> | Qty:</span> {quantity}
        </p>
        <p>
          <span className="text-white/55">Payment:</span> {order.paymentMethod}
        </p>
        <p>
          <span className="text-white/55">Grand Total:</span> {formatKitchenCurrency(order.grandTotal)}
        </p>
      </div>

      <div className="mt-3 rounded-xl border border-white/10 bg-white/[0.03] p-3">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/55">Items</p>
        {order.items.length === 0 ? (
          <p className="mt-1 text-sm text-white/70">No items listed.</p>
        ) : (
          <ul className="mt-2 space-y-1 text-sm text-white/85">
            {order.items.map((item) => (
              <li key={`${order.id}-${item.id}`} className="flex items-center justify-between gap-2">
                <span className="truncate">
                  {item.name}
                  {item.variantLabel ? ` (${item.variantLabel})` : ""}
                </span>
                <span className="shrink-0 text-white/65">x{item.quantity}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-3">
        <p className="text-xs text-white/55">Special Instructions</p>
        <p className="mt-1 text-sm text-white/80">
          {order.specialInstructions.trim() ? order.specialInstructions : "None"}
        </p>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <div>
          <p className="text-xs text-white/55">Cooking Timer</p>
          <div className="mt-1">
            <KitchenTimer acceptedAt={order.acceptedAt ?? order.createdAt} />
          </div>
        </div>
      </div>

      <div className="mt-4">
        <KitchenStatusButton
          status={order.orderStatus}
          disabled={updating}
          onClick={() => onMoveNext(order)}
        />
      </div>
    </article>
  );
}

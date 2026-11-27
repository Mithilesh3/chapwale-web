import { type LiveOrder, formatOrderCurrency, formatOrderDateTime } from "../../lib/admin/orders";
import { getNextActions } from "../../lib/admin/order-details";
import { adminActionLabel } from "../../lib/order-status";
import { riderAssignmentState } from "../../lib/order-workflow";
import { readStoredPaymentMethod } from "../../lib/payment";
import OrderCard from "./OrderCard";
import StatusBadge, { PaymentBadge } from "./StatusBadge";

type OrdersTableProps = {
  orders: LiveOrder[];
  onView: (order: LiveOrder) => void;
  onAdvance: (order: LiveOrder) => void;
  updatingOrderId: string | null;
};

/** Delivery partner and where the hand-off stands (waiting / accepted / rejected / on the way). */
export function RiderLine({ order }: { order: LiveOrder }) {
  const state = riderAssignmentState({ orderStatus: order.orderStatus, assignedRiderUid: order.assignedDeliveryBoy?.uid, deliveryStatus: order.deliveryStatus });

  if (order.assignedDeliveryBoy) {
    const suffix =
      state === "awaiting" ? " · waiting to accept" : state === "accepted" ? " · accepted" : state === "out" ? " · on the way" : state === "delivered" ? " · delivered" : "";
    return (
      <p className={`mt-1 text-xs font-semibold ${state === "awaiting" ? "text-sky-200/80" : "text-emerald-200/90"}`}>
        Rider: {order.assignedDeliveryBoy.name}
        {suffix}
      </p>
    );
  }

  if (state === "rejected" && ["Accepted", "Preparing", "Ready"].includes(order.orderStatus)) {
    return <p className="mt-1 text-xs font-semibold text-red-200">Rider rejected · assign another</p>;
  }

  return ["Accepted", "Preparing", "Ready", "Out for Delivery"].includes(order.orderStatus) ? (
    <p className="mt-1 text-xs text-amber-200/80">Rider not assigned</p>
  ) : null;
}

export function summarizeItems(order: LiveOrder): string {
  if (order.items.length === 0) {
    return "No items";
  }

  const first = order.items
    .slice(0, 2)
    .map((item) => `${item.quantity}× ${item.name}`)
    .join(", ");
  const more = order.items.length > 2 ? ` +${order.items.length - 2} more` : "";
  return first + more;
}

export type QuickAction = {
  label: string;
  /** advance: next single step · dispatch: server dispatch · assign: open the order to pick a rider */
  kind: "advance" | "dispatch" | "assign";
  disabledReason: string | null;
};

/**
 * The one action shown directly in the list, or null. Delivery orders between acceptance and
 * pick-up are driven by the rider (Accept -> Picked Up -> Delivered), so the list offers
 * "Assign Rider" when needed and otherwise only the optional kitchen step "Mark Ready".
 * Cancel/reject live on the detail page.
 */
export function getQuickAction(order: LiveOrder): QuickAction | null {
  if (order.fulfilment === "delivery" && ["Accepted", "Preparing", "Ready"].includes(order.orderStatus)) {
    if (!order.assignedDeliveryBoy) {
      return { label: "Assign Rider", kind: "assign", disabledReason: null };
    }
    return order.orderStatus === "Ready" ? null : { label: adminActionLabel("Ready", order.fulfilment), kind: "advance", disabledReason: null };
  }

  const next = getNextActions(order.orderStatus, order.fulfilment)[0];

  if (!next) {
    return null;
  }

  const unverifiedOnline =
    next === "Delivered" && readStoredPaymentMethod(order.paymentMethod) === "ONLINE" && order.paymentStatus !== "PAID";

  return {
    label: adminActionLabel(next, order.fulfilment),
    kind: "advance",
    disabledReason: unverifiedOnline ? "Online payment not verified" : null,
  };
}

export function QuickActionButton({
  order,
  onAdvance,
  onView,
  updating,
  className = "",
}: {
  order: LiveOrder;
  onAdvance: (order: LiveOrder) => void;
  onView: (order: LiveOrder) => void;
  updating: boolean;
  className?: string;
}) {
  const action = getQuickAction(order);

  if (!action) {
    return null;
  }

  return (
    <button
      type="button"
      disabled={updating || action.disabledReason !== null}
      title={action.disabledReason ?? undefined}
      onClick={() => (action.kind === "assign" ? onView(order) : onAdvance(order))}
      className={`inline-flex items-center justify-center whitespace-nowrap rounded-lg bg-gradient-to-r from-[#FF6B00] to-[#E53935] px-3 py-1.5 text-xs font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45 ${className}`}
    >
      {updating ? "Updating…" : action.label}
    </button>
  );
}

export default function OrdersTable({ orders, onView, onAdvance, updatingOrderId }: OrdersTableProps) {
  return (
    <>
      <div className="hidden overflow-x-auto lg:block">
        <table className="min-w-full divide-y divide-white/10">
          <thead className="bg-white/[0.03]">
            <tr className="text-left text-[11px] uppercase tracking-[0.12em] text-white/55">
              <th className="px-4 py-3 font-medium">Order</th>
              <th className="px-4 py-3 font-medium">Customer</th>
              <th className="px-4 py-3 font-medium">Items</th>
              <th className="px-4 py-3 font-medium">Type</th>
              <th className="px-4 py-3 font-medium">Total</th>
              <th className="px-4 py-3 font-medium">Payment</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10 text-sm text-white/80">
            {orders.map((order) => (
              <tr
                key={order.id}
                className={`align-top transition hover:bg-white/[0.04] ${order.orderStatus === "Pending" ? "bg-[#FF6B00]/[0.05]" : ""}`}
              >
                <td className="px-4 py-3">
                  <p className="font-semibold text-white">{order.orderNumber}</p>
                  <p className="mt-0.5 text-xs text-white/50">{formatOrderDateTime(order.createdAt)}</p>
                </td>
                <td className="px-4 py-3">
                  <p className="text-white">{order.customerName}</p>
                  <p className="mt-0.5 text-xs text-white/50">{order.phone || "-"}</p>
                </td>
                <td className="max-w-[220px] px-4 py-3 text-xs leading-relaxed text-white/75">{summarizeItems(order)}</td>
                <td className="max-w-[200px] px-4 py-3">
                  <p className="text-white">{order.fulfilment === "pickup" ? "Pickup" : "Delivery"}</p>
                  {order.fulfilment === "delivery" && order.deliveryAddress ? (
                    <p className="mt-0.5 line-clamp-2 text-xs text-white/50">{order.deliveryAddress}</p>
                  ) : null}
                  {order.fulfilment === "delivery" ? <RiderLine order={order} /> : null}
                </td>
                <td className="px-4 py-3 font-semibold text-white">{formatOrderCurrency(order.grandTotal)}</td>
                <td className="px-4 py-3">
                  <PaymentBadge method={order.paymentMethod} status={order.paymentStatus} orderCancelled={order.orderStatus === "Cancelled"} />
                </td>
                <td className="px-4 py-3">
                  <StatusBadge type="order" status={order.orderStatus} fulfilment={order.fulfilment} rejected={order.cancellationType === "rejected"} />
                </td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-2">
                    <QuickActionButton order={order} onAdvance={onAdvance} onView={onView} updating={updatingOrderId === order.id} />
                    <button
                      type="button"
                      onClick={() => onView(order)}
                      className="rounded-lg border border-white/20 px-3 py-1.5 text-xs font-semibold text-white transition hover:border-[#FF6B00]"
                    >
                      View
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="space-y-3 p-4 lg:hidden">
        {orders.map((order) => (
          <OrderCard
            key={order.id}
            order={order}
            onView={onView}
            onAdvance={onAdvance}
            updating={updatingOrderId === order.id}
          />
        ))}
      </div>
    </>
  );
}

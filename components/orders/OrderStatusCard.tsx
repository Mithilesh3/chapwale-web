import { Clock3, XCircle } from "lucide-react";
import { customerStatusHeadline } from "../../lib/order-status";
import { formatTime, getEstimatedTime, type CustomerTrackedOrder } from "../../lib/order-tracking";
import OrderProgress from "./OrderProgress";

type OrderStatusCardProps = {
  order: CustomerTrackedOrder;
  estimatedDeliveryMinutes: number;
  estimatedPreparationMinutes: number;
};

export default function OrderStatusCard({
  order,
  estimatedDeliveryMinutes,
  estimatedPreparationMinutes,
}: OrderStatusCardProps) {
  const isPickup = order.fulfilment === "pickup";
  const lastUpdated = order.updatedAt ?? order.createdAt;

  if (order.orderStatus === "Cancelled") {
    const paidOnline = order.paymentMethod === "ONLINE" && order.paymentStatus === "PAID";

    return (
      <section
        className="rounded-2xl border border-red-500/35 bg-red-500/[0.08] p-4 sm:p-5"
        aria-live="polite"
      >
        <div className="flex items-start gap-3">
          <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-300" aria-hidden="true" />
          <div>
            <p className="text-base font-semibold text-white sm:text-lg">
              {customerStatusHeadline(order.orderStatus, order.fulfilment, order.cancellationType)}
            </p>
            {order.cancellationReason ? (
              <p className="mt-1 text-sm text-white/75">Reason: {order.cancellationReason}</p>
            ) : null}
            <p className="mt-1 text-sm text-white/65">
              {paidOnline
                ? "You paid online for this order. Please contact the restaurant about your refund."
                : "No payment is due for this order."}
            </p>
            {lastUpdated ? <p className="mt-2 text-xs text-white/45">Updated {formatTime(lastUpdated)}</p> : null}
          </div>
        </div>
      </section>
    );
  }

  // While the rider is on the way the live map shows the real ETA, so the restaurant's general
  // estimate (order time + usual minutes) is hidden to avoid two different arrival times.
  const estimate =
    order.orderStatus === "Out for Delivery" && !isPickup
      ? null
      : getEstimatedTime(order, isPickup ? estimatedPreparationMinutes : estimatedDeliveryMinutes);

  return (
    <section className="rounded-2xl border border-white/10 bg-[#121212] p-4 sm:p-5" aria-live="polite">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/45">Current status</p>
          <p className="mt-1 text-lg font-semibold leading-snug text-white sm:text-xl">
            {customerStatusHeadline(order.orderStatus, order.fulfilment, order.cancellationType)}
          </p>
        </div>

        {estimate ? (
          <div className="rounded-xl border border-[#FF6B00]/35 bg-[#FF6B00]/10 px-3 py-2 sm:text-right">
            <p className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#FFB07A]">
              <Clock3 className="h-3 w-3" aria-hidden="true" />
              {isPickup ? "Ready by" : "Arriving by"}
            </p>
            <p className="text-lg font-bold leading-tight text-white">{formatTime(estimate)}</p>
          </div>
        ) : null}
      </div>

      <div className="mt-5">
        <OrderProgress status={order.orderStatus} fulfilment={order.fulfilment} statusTimes={order.statusTimes} />
      </div>

      {lastUpdated ? <p className="mt-4 text-xs text-white/45">Last updated {formatTime(lastUpdated)}</p> : null}
    </section>
  );
}

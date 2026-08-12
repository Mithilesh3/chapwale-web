import { customerStatusLabel, formatTime, type CustomerTrackedOrder } from "../../lib/order-tracking";
import { Clock3, TimerReset, Truck } from "lucide-react";

type EstimatedDeliveryProps = {
  order: CustomerTrackedOrder;
  estimatedDeliveryMinutes: number;
};

export default function EstimatedDelivery({ order, estimatedDeliveryMinutes }: EstimatedDeliveryProps) {
  const estimatedAt = order.createdAt
    ? new Date(order.createdAt.getTime() + estimatedDeliveryMinutes * 60 * 1000)
    : null;

  return (
    <div className="rounded-2xl border border-white/10 bg-[#111111] p-4 sm:p-5">
      <p className="text-xs uppercase tracking-[0.14em] text-white/50">Order ETA</p>
      <div className="mt-3 grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
          <p className="inline-flex items-center gap-2 text-white/60">
            <Clock3 className="h-4 w-4" aria-hidden="true" /> Estimated Delivery
          </p>
          <p className="mt-1 text-base font-semibold text-white">
            {estimatedAt ? formatTime(estimatedAt) : `${estimatedDeliveryMinutes} mins`}
          </p>
        </div>

        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
          <p className="inline-flex items-center gap-2 text-white/60">
            <Truck className="h-4 w-4" aria-hidden="true" /> Current Status
          </p>
          <p className="mt-1 text-base font-semibold text-white">{customerStatusLabel(order.orderStatus)}</p>
        </div>

        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
          <p className="inline-flex items-center gap-2 text-white/60">
            <TimerReset className="h-4 w-4" aria-hidden="true" /> Last Updated
          </p>
          <p className="mt-1 text-base font-semibold text-white">{formatTime(order.updatedAt ?? order.createdAt)}</p>
        </div>
      </div>
    </div>
  );
}

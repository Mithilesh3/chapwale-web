import { customerStatusLabel, formatTime, type CustomerTrackedOrder } from "../../lib/order-tracking";

type EstimatedDeliveryProps = {
  order: CustomerTrackedOrder;
  estimatedDeliveryMinutes: number;
};

export default function EstimatedDelivery({ order, estimatedDeliveryMinutes }: EstimatedDeliveryProps) {
  const estimatedAt = order.createdAt
    ? new Date(order.createdAt.getTime() + estimatedDeliveryMinutes * 60 * 1000)
    : null;

  return (
    <div className="rounded-2xl border border-white/10 bg-[#111111] p-4">
      <p className="text-xs uppercase tracking-[0.14em] text-white/50">Tracking Header</p>
      <div className="mt-2 grid grid-cols-1 gap-2 text-sm text-white/85 sm:grid-cols-3">
        <p>
          <span className="text-white/55">Estimated Delivery Time:</span>{" "}
          {estimatedAt ? formatTime(estimatedAt) : `${estimatedDeliveryMinutes} mins`}
        </p>
        <p>
          <span className="text-white/55">Current Status:</span> {customerStatusLabel(order.orderStatus)}
        </p>
        <p>
          <span className="text-white/55">Last Updated:</span> {formatTime(order.updatedAt ?? order.createdAt)}
        </p>
      </div>
    </div>
  );
}

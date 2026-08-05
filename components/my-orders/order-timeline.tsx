import { type OrderStatus } from "../../lib/order-status";
import OrderStatusBadge from "./order-status-badge";

const timelineStatuses: ReadonlyArray<OrderStatus> = [
  "Pending",
  "Accepted",
  "Preparing",
  "Ready",
  "Out for Delivery",
  "Delivered",
  "Cancelled",
];

type OrderTimelineProps = {
  currentStatus: OrderStatus;
};

function getStepClass(stepStatus: OrderStatus, currentStatus: OrderStatus): string {
  if (currentStatus === "Cancelled") {
    if (stepStatus === "Cancelled") {
      return "border-rose-300/45 bg-rose-300/15 text-rose-100";
    }

    return "border-white/15 bg-white/5 text-white/55";
  }

  const currentIndex = timelineStatuses.indexOf(currentStatus);
  const stepIndex = timelineStatuses.indexOf(stepStatus);

  if (stepStatus === "Cancelled") {
    return "border-white/15 bg-white/5 text-white/55";
  }

  if (stepIndex <= currentIndex) {
    return "border-emerald-300/40 bg-emerald-300/15 text-emerald-100";
  }

  return "border-white/15 bg-white/5 text-white/55";
}

export default function OrderTimeline({ currentStatus }: OrderTimelineProps) {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#121212] p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-white">Order Timeline</h2>
        <OrderStatusBadge status={currentStatus} />
      </div>

      <ol className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {timelineStatuses.map((status) => (
          <li key={status} className={`rounded-xl border px-3 py-2 text-sm ${getStepClass(status, currentStatus)}`}>
            {status}
          </li>
        ))}
      </ol>
    </div>
  );
}

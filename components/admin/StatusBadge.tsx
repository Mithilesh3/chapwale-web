import { type OrderStatus } from "../../lib/order-status";
import { type LivePaymentStatus } from "../../lib/admin/orders";

type StatusBadgeProps =
  | {
      type: "order";
      status: OrderStatus;
    }
  | {
      type: "payment";
      status: LivePaymentStatus;
    };

function getOrderStatusClass(status: OrderStatus): string {
  if (status === "Pending") {
    return "border-orange-300/45 bg-orange-300/15 text-orange-100";
  }

  if (status === "Accepted") {
    return "border-blue-300/45 bg-blue-300/15 text-blue-100";
  }

  if (status === "Preparing") {
    return "border-purple-300/45 bg-purple-300/15 text-purple-100";
  }

  if (status === "Ready") {
    return "border-cyan-300/45 bg-cyan-300/15 text-cyan-100";
  }

  if (status === "Out for Delivery") {
    return "border-indigo-300/45 bg-indigo-300/15 text-indigo-100";
  }

  if (status === "Delivered") {
    return "border-emerald-300/45 bg-emerald-300/15 text-emerald-100";
  }

  if (status === "Cancelled") {
    return "border-red-300/45 bg-red-300/15 text-red-100";
  }

  return "border-white/20 bg-white/5 text-white/80";
}

function getPaymentStatusClass(status: LivePaymentStatus): string {
  if (status === "PAID") {
    return "border-emerald-300/45 bg-emerald-300/15 text-emerald-100";
  }

  if (status === "PENDING") {
    return "border-amber-300/45 bg-amber-300/15 text-amber-100";
  }

  if (status === "FAILED") {
    return "border-red-300/45 bg-red-300/15 text-red-100";
  }

  return "border-white/20 bg-white/5 text-white/80";
}

export default function StatusBadge(props: StatusBadgeProps) {
  if (props.type === "order") {
    return (
      <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${getOrderStatusClass(props.status)}`}>
        {props.status}
      </span>
    );
  }

  return (
    <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${getPaymentStatusClass(props.status)}`}>
      {props.status}
    </span>
  );
}

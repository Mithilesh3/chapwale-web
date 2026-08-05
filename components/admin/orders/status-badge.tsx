import { type OrderStatus } from "../../../lib/order-status";
import { type PaymentStatus } from "../../../hooks/use-orders";

type StatusBadgeProps =
  | {
      type: "order";
      status: OrderStatus;
    }
  | {
      type: "payment";
      status: PaymentStatus;
    };

function getOrderStatusClass(status: OrderStatus): string {
  if (status === "Pending") {
    return "border-yellow-300/40 bg-yellow-300/15 text-yellow-100";
  }

  if (status === "Accepted") {
    return "border-blue-300/40 bg-blue-300/15 text-blue-100";
  }

  if (status === "Preparing") {
    return "border-orange-300/40 bg-orange-300/15 text-orange-100";
  }

  if (status === "Ready") {
    return "border-purple-300/40 bg-purple-300/15 text-purple-100";
  }

  if (status === "Out for Delivery") {
    return "border-cyan-300/40 bg-cyan-300/15 text-cyan-100";
  }

  if (status === "Delivered") {
    return "border-emerald-300/40 bg-emerald-300/15 text-emerald-100";
  }

  if (status === "Cancelled") {
    return "border-red-300/40 bg-red-300/15 text-red-100";
  }

  return "border-white/25 bg-white/10 text-white/85";
}

function getPaymentStatusClass(status: PaymentStatus): string {
  if (status === "Pending") {
    return "border-yellow-300/40 bg-yellow-300/15 text-yellow-100";
  }

  if (status === "Paid") {
    return "border-emerald-300/40 bg-emerald-300/15 text-emerald-100";
  }

  if (status === "Failed") {
    return "border-red-300/40 bg-red-300/15 text-red-100";
  }

  return "border-white/25 bg-white/10 text-white/85";
}

export default function StatusBadge(props: StatusBadgeProps) {
  const className = props.type === "order" ? getOrderStatusClass(props.status) : getPaymentStatusClass(props.status);

  return (
    <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${className}`}>
      {props.status}
    </span>
  );
}

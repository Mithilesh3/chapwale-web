import { getStatusClass } from "../../lib/my-orders";
import { type OrderStatus } from "../../lib/order-status";

type OrderStatusBadgeProps = {
  status: OrderStatus;
};

export default function OrderStatusBadge({ status }: OrderStatusBadgeProps) {
  const label = status === "Out for Delivery" ? "Out For Delivery" : status;

  return (
    <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${getStatusClass(status)}`}>
      {label}
    </span>
  );
}

import { getStatusClass } from "../../lib/my-orders";
import { customerStatusLabel, type OrderStatus } from "../../lib/order-status";

type OrderStatusBadgeProps = {
  status: OrderStatus;
};

export default function OrderStatusBadge({ status }: OrderStatusBadgeProps) {
  // Same three customer stages as the tracker (internal kitchen steps read "Order Accepted").
  const label = customerStatusLabel(status);

  return (
    <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${getStatusClass(status)}`}>
      {label}
    </span>
  );
}

import { type CustomerTrackedOrder } from "../../lib/order-tracking";
import OrderStatusBadge from "./OrderStatusBadge";

type PaymentSummaryProps = {
  order: CustomerTrackedOrder;
};

export default function PaymentSummary({ order }: PaymentSummaryProps) {
  const isPaid = order.paymentStatus === "PAID";

  return (
    <div className="rounded-2xl border border-white/10 bg-[#111111] p-4">
      <p className="text-xs uppercase tracking-[0.14em] text-white/50">Payment</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <OrderStatusBadge
          label={isPaid ? "Payment Successful" : "Cash On Delivery"}
          variant={isPaid ? "success" : "warning"}
        />
        <span className="text-sm text-white/75">Method: {order.paymentMethod}</span>
      </div>
      <p className="mt-2 text-sm text-white/75">Payment Status: {order.paymentStatus}</p>
      <p className="mt-1 text-sm text-white/75">Order Status: {order.orderStatus === "Pending" ? "Order Placed" : order.orderStatus}</p>
    </div>
  );
}

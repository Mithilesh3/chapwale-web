import { type CustomerTrackedOrder } from "../../lib/order-tracking";
import OrderStatusBadge from "./OrderStatusBadge";
import { BanknoteArrowDown, CircleCheckBig, SmartphoneNfc } from "lucide-react";

type PaymentSummaryProps = {
  order: CustomerTrackedOrder;
};

export default function PaymentSummary({ order }: PaymentSummaryProps) {
  const isPaid = order.paymentStatus === "PAID";
  const isOnline = order.paymentMethod === "ONLINE";

  return (
    <div className="rounded-2xl border border-white/10 bg-[#111111] p-4">
      <p className="text-xs uppercase tracking-[0.14em] text-white/50">Payment</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <OrderStatusBadge
          label={isPaid ? "Payment Successful" : "Payment Pending"}
          variant={isPaid ? "success" : "warning"}
        />
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${
            isOnline
              ? "border-sky-300/45 bg-sky-300/12 text-sky-100"
              : "border-amber-300/45 bg-amber-300/12 text-amber-100"
          }`}
        >
          {isOnline ? <SmartphoneNfc className="h-3.5 w-3.5" aria-hidden="true" /> : <BanknoteArrowDown className="h-3.5 w-3.5" aria-hidden="true" />}
          {isOnline ? "ONLINE" : "COD"}
        </span>
      </div>
      <p className="mt-3 inline-flex items-center gap-1.5 text-sm text-white/75">
        <CircleCheckBig className="h-4 w-4" aria-hidden="true" /> Payment Status: {order.paymentStatus}
      </p>
      <p className="mt-1 text-sm text-white/75">Order Status: {order.orderStatus === "Pending" ? "Order Placed" : order.orderStatus}</p>
    </div>
  );
}

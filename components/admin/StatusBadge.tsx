import { adminStatusLabel, type FulfilmentType, type OrderStatus } from "../../lib/order-status";
import { type LivePaymentStatus } from "../../lib/admin/orders";
import { describePayment, readStoredPaymentMethod } from "../../lib/payment";

type StatusBadgeProps =
  | {
      type: "order";
      status: OrderStatus;
      fulfilment?: FulfilmentType;
      rejected?: boolean;
    }
  | {
      type: "payment";
      status: LivePaymentStatus;
    };

const BASE = "inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold";

export function getOrderStatusClass(status: OrderStatus): string {
  switch (status) {
    case "Pending":
      return "border-orange-300/50 bg-orange-400/20 text-orange-50";
    case "Accepted":
      return "border-blue-300/45 bg-blue-400/15 text-blue-100";
    case "Preparing":
      return "border-purple-300/45 bg-purple-400/15 text-purple-100";
    case "Ready":
      return "border-cyan-300/45 bg-cyan-400/15 text-cyan-100";
    case "Out for Delivery":
      return "border-indigo-300/45 bg-indigo-400/15 text-indigo-100";
    case "Delivered":
      return "border-emerald-300/45 bg-emerald-400/15 text-emerald-100";
    case "Cancelled":
      return "border-red-300/45 bg-red-400/15 text-red-100";
    default:
      return "border-white/20 bg-white/5 text-white/80";
  }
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
    const label = props.status === "Cancelled" && props.rejected ? "Rejected" : adminStatusLabel(props.status, props.fulfilment);
    return <span className={`${BASE} ${getOrderStatusClass(props.status)}`}>{label}</span>;
  }

  return <span className={`${BASE} ${getPaymentStatusClass(props.status)}`}>{props.status}</span>;
}

const PAYMENT_TONE_CLASS = {
  success: "border-emerald-300/45 bg-emerald-400/15 text-emerald-100",
  warning: "border-amber-300/45 bg-amber-400/15 text-amber-100",
  danger: "border-red-300/45 bg-red-400/15 text-red-100",
  neutral: "border-white/20 bg-white/5 text-white/80",
} as const;

/** Method and payment state together, so "COD, cash due" is never confused with "paid online". */
export function PaymentBadge({
  method,
  status,
  orderCancelled = false,
}: {
  method: string;
  status: LivePaymentStatus;
  orderCancelled?: boolean;
}) {
  const payment = describePayment(readStoredPaymentMethod(method), status, { orderCancelled });

  return (
    <span className={`${BASE} gap-1 ${PAYMENT_TONE_CLASS[payment.tone]}`}>
      <span className="opacity-75">{payment.methodLabel === "Cash" ? "COD" : payment.methodLabel}</span>
      <span aria-hidden="true">·</span>
      {payment.statusLabel}
    </span>
  );
}

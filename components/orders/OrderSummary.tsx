import { describePayment } from "../../lib/payment";
import { formatCurrency, type CustomerTrackedOrder } from "../../lib/order-tracking";

type OrderSummaryProps = {
  order: CustomerTrackedOrder;
  /** Render without the outer card, e.g. inside "View Order Details". */
  bare?: boolean;
};

const PAYMENT_TONE_CLASS = {
  success: "border-emerald-300/40 bg-emerald-400/12 text-emerald-100",
  warning: "border-amber-300/40 bg-amber-400/12 text-amber-100",
  danger: "border-red-300/40 bg-red-400/12 text-red-100",
  neutral: "border-white/20 bg-white/5 text-white/80",
} as const;

function Row({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex items-center justify-between gap-3 ${strong ? "text-base font-semibold text-white" : "text-sm text-white/70"}`}>
      <span>{label}</span>
      <span className={strong ? "" : "text-white/85"}>{value}</span>
    </div>
  );
}

/** Items, price breakdown and payment. Shown once per page. */
export default function OrderSummary({ order, bare = false }: OrderSummaryProps) {
  const payment = describePayment(order.paymentMethod, order.paymentStatus, {
    orderCancelled: order.orderStatus === "Cancelled",
  });
  const itemsTotal = order.items.reduce((total, item) => total + (item.unitPrice ?? item.price) * item.quantity, 0);
  const subtotal = order.subtotal > 0 ? order.subtotal : itemsTotal;

  const content = (
    <>
      {order.items.length > 0 ? (
        <ul className="space-y-2">
          {order.items.map((item) => (
            <li key={`${order.id}-${item.id}`} className="flex items-start justify-between gap-3 text-sm">
              <span className="min-w-0 text-white/85">
                <span className="font-medium text-white">{item.name}</span>
                {item.variantLabel && item.variantLabel !== "Single" ? (
                  <span className="text-white/55"> ({item.variantLabel})</span>
                ) : null}
                <span className="text-white/55"> × {item.quantity}</span>
              </span>
              <span className="shrink-0 text-white/85">{formatCurrency((item.unitPrice ?? item.price) * item.quantity)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-white/60">Item details are not available for this order.</p>
      )}

      <div className="my-3 h-px bg-white/10" aria-hidden="true" />

      <div className="space-y-1.5">
        <Row label="Subtotal" value={formatCurrency(subtotal)} />
        {order.discount > 0 ? <Row label="Discount" value={`− ${formatCurrency(order.discount)}`} /> : null}
        <Row label="GST" value={formatCurrency(order.gst)} />
        <Row
          label={order.fulfilment === "pickup" ? "Pickup" : "Delivery"}
          value={order.deliveryCharge > 0 ? formatCurrency(order.deliveryCharge) : "Free"}
        />
        <div className="pt-1.5">
          <Row label="Total" value={formatCurrency(order.grandTotal)} strong />
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
        <span className="text-sm text-white/70">
          Payment: <span className="font-medium text-white">{payment.methodLabel === "Cash" ? "Cash on " + (order.fulfilment === "pickup" ? "pickup" : "delivery") : payment.methodLabel}</span>
        </span>
        <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${PAYMENT_TONE_CLASS[payment.tone]}`}>
          {payment.statusLabel}
        </span>
      </div>
    </>
  );

  if (bare) {
    return <div>{content}</div>;
  }

  return (
    <section className="rounded-2xl border border-white/10 bg-[#121212] p-4 sm:p-5">
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-[0.14em] text-white/55">Order Summary</h2>
      {content}
    </section>
  );
}

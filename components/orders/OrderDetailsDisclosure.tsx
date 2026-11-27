import { ChevronDown } from "lucide-react";
import { formatDateTime, type CustomerTrackedOrder } from "../../lib/order-tracking";
import OrderSummary from "./OrderSummary";

type OrderDetailsDisclosureProps = {
  order: CustomerTrackedOrder;
  /** Include items, price breakdown and payment (skip when the page already shows them). */
  includeSummary?: boolean;
};

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/45">{label}</dt>
      <dd className="mt-0.5 break-words text-sm text-white/85">{value}</dd>
    </div>
  );
}

/** Secondary order information, collapsed by default. */
export default function OrderDetailsDisclosure({ order, includeSummary = true }: OrderDetailsDisclosureProps) {
  const address =
    order.fulfilment === "pickup"
      ? "Pickup from the restaurant"
      : [order.deliveryAddress, order.landmark ? `Landmark: ${order.landmark}` : ""].filter(Boolean).join(" · ") || "-";

  return (
    <details className="group rounded-2xl border border-white/10 bg-[#121212]">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-2xl px-4 py-3.5 text-sm font-semibold text-white transition hover:bg-white/[0.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC107] sm:px-5 [&::-webkit-details-marker]:hidden">
        View Order Details
        <ChevronDown className="h-4 w-4 text-white/60 transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>

      <div className="space-y-4 border-t border-white/10 px-4 pb-4 pt-4 sm:px-5">
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Name" value={order.customerName || "-"} />
          <Field label="Phone" value={order.phone || "-"} />
          <Field label={order.fulfilment === "pickup" ? "Order type" : "Delivery address"} value={address} />
          <Field label="Placed on" value={formatDateTime(order.createdAt)} />
          {order.transactionId ? <Field label="Transaction ID" value={order.transactionId} /> : null}
        </dl>

        {includeSummary ? <OrderSummary order={order} bare /> : null}
      </div>
    </details>
  );
}

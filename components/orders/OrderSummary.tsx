import { formatCurrency, formatDateTime, type CustomerTrackedOrder } from "../../lib/order-tracking";

type OrderSummaryProps = {
  order: CustomerTrackedOrder;
};

export default function OrderSummary({ order }: OrderSummaryProps) {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#111111] p-4">
      <p className="text-xs uppercase tracking-[0.14em] text-white/50">Order Details</p>

      <div className="mt-3 grid grid-cols-1 gap-2 text-sm text-white/85 sm:grid-cols-2">
        <p><span className="text-white/55">Order Number:</span> {order.orderNumber}</p>
        <p><span className="text-white/55">Order Date:</span> {formatDateTime(order.createdAt)}</p>
        <p><span className="text-white/55">Customer Name:</span> {order.customerName}</p>
        <p><span className="text-white/55">Phone:</span> {order.phone || "-"}</p>
        <p className="sm:col-span-2"><span className="text-white/55">Delivery Address:</span> {order.deliveryAddress || "-"}</p>
      </div>

      <div className="mt-4 rounded-xl border border-white/10 bg-[#151515] p-3">
        <p className="text-sm font-semibold text-white">Items</p>
        {order.items.length === 0 ? (
          <p className="mt-2 text-sm text-white/65">No items found.</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {order.items.map((item) => (
              <li key={`${order.id}-${item.id}`} className="flex items-center justify-between text-sm text-white/80">
                <span>
                  {item.name}
                  {item.variantLabel ? ` (${item.variantLabel})` : ""} x {item.quantity}
                </span>
                <span>{formatCurrency((item.unitPrice ?? item.price) * item.quantity)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-1 text-sm text-white/80 sm:grid-cols-2">
        <p><span className="text-white/55">Subtotal:</span> {formatCurrency(order.subtotal)}</p>
        <p><span className="text-white/55">GST:</span> {formatCurrency(order.gst)}</p>
        <p><span className="text-white/55">Delivery Charge:</span> {formatCurrency(order.deliveryCharge)}</p>
        <p><span className="text-white/55">Discount:</span> {formatCurrency(order.discount)}</p>
        <p className="sm:col-span-2 text-base font-semibold text-white"><span className="text-white/70">Grand Total:</span> {formatCurrency(order.grandTotal)}</p>
      </div>
    </div>
  );
}

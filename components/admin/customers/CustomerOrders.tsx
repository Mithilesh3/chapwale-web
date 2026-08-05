import Link from "next/link";
import { type CustomerOrderSummary } from "../../../lib/admin/customers";

type CustomerOrdersProps = {
  orders: CustomerOrderSummary[];
};

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatDate(value: Date | null): string {
  if (!value) {
    return "-";
  }

  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(value);
}

export default function CustomerOrders({ orders }: CustomerOrdersProps) {
  return (
    <section className="rounded-2xl border border-white/10 bg-[#141414]/92 p-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-white/50">Order History</p>
          <h3 className="mt-1 text-lg font-semibold text-white">Orders</h3>
        </div>
        <span className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs text-white/70">
          {orders.length} total
        </span>
      </div>

      {orders.length === 0 ? (
        <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.03] p-5 text-sm text-white/65">
          No orders found for this customer.
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-xl border border-white/10">
          <table className="min-w-full divide-y divide-white/10 text-sm">
            <thead className="bg-white/[0.03] text-left text-xs uppercase tracking-[0.12em] text-white/55">
              <tr>
                <th className="px-3 py-2 font-medium">Order</th>
                <th className="px-3 py-2 font-medium">Amount</th>
                <th className="px-3 py-2 font-medium">Order Status</th>
                <th className="px-3 py-2 font-medium">Payment Status</th>
                <th className="px-3 py-2 font-medium">Date</th>
                <th className="px-3 py-2 font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10 text-white/80">
              {orders.map((order) => (
                <tr key={order.orderId}>
                  <td className="px-3 py-2 font-medium text-white">{order.orderNumber}</td>
                  <td className="px-3 py-2">{formatCurrency(order.grandTotal)}</td>
                  <td className="px-3 py-2">{order.orderStatus}</td>
                  <td className="px-3 py-2">{order.paymentStatus}</td>
                  <td className="px-3 py-2">{formatDate(order.createdAt)}</td>
                  <td className="px-3 py-2">
                    <Link
                      href={`/admin/orders/${encodeURIComponent(order.orderId)}`}
                      className="inline-flex h-8 items-center justify-center rounded-lg border border-white/20 px-3 text-xs font-semibold text-white transition hover:border-[#FF6B00]"
                    >
                      Open
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

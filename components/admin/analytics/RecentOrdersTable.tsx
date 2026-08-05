import { type AnalyticsOrder } from "../../../hooks/use-analytics";

type RecentOrdersTableProps = {
  rows: AnalyticsOrder[];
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

export default function RecentOrdersTable({ rows }: RecentOrdersTableProps) {
  return (
    <section className="rounded-2xl border border-white/10 bg-[#141414]/92">
      <div className="border-b border-white/10 px-4 py-4 sm:px-6">
        <h3 className="text-lg font-semibold text-white">Recent Completed Orders</h3>
      </div>

      {rows.length === 0 ? (
        <div className="px-6 py-12 text-center text-sm text-white/60">No completed orders in selected range.</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-white/10 text-sm">
            <thead className="bg-white/[0.03] text-left text-xs uppercase tracking-[0.12em] text-white/55">
              <tr>
                <th className="px-4 py-3 font-medium">Order</th>
                <th className="px-4 py-3 font-medium">Customer</th>
                <th className="px-4 py-3 font-medium">Phone</th>
                <th className="px-4 py-3 font-medium">Amount</th>
                <th className="px-4 py-3 font-medium">Payment</th>
                <th className="px-4 py-3 font-medium">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10 text-white/80">
              {rows.map((order) => (
                <tr key={order.id}>
                  <td className="px-4 py-3 font-medium text-white">{order.orderNumber}</td>
                  <td className="px-4 py-3">{order.customerName}</td>
                  <td className="px-4 py-3">{order.phone || "-"}</td>
                  <td className="px-4 py-3">{formatCurrency(order.grandTotal)}</td>
                  <td className="px-4 py-3">{order.paymentMethod}</td>
                  <td className="px-4 py-3">{formatDate(order.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

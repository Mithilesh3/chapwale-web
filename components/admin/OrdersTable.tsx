import { type LiveOrder, formatOrderCurrency, formatOrderDateTime } from "../../lib/admin/orders";
import OrderCard from "./OrderCard";
import StatusBadge from "./StatusBadge";

type OrdersTableProps = {
  orders: LiveOrder[];
  onView: (order: LiveOrder) => void;
};

export default function OrdersTable({ orders, onView }: OrdersTableProps) {
  return (
    <>
      <div className="hidden overflow-x-auto lg:block">
        <table className="min-w-full divide-y divide-white/10">
          <thead className="bg-white/[0.03]">
            <tr className="text-left text-xs uppercase tracking-[0.12em] text-white/55">
              <th className="px-4 py-3 font-medium">Order Number</th>
              <th className="px-4 py-3 font-medium">Customer Name</th>
              <th className="px-4 py-3 font-medium">Phone</th>
              <th className="px-4 py-3 font-medium">Order Time</th>
              <th className="px-4 py-3 font-medium">Grand Total</th>
              <th className="px-4 py-3 font-medium">Payment Method</th>
              <th className="px-4 py-3 font-medium">Payment Status</th>
              <th className="px-4 py-3 font-medium">Order Status</th>
              <th className="px-4 py-3 font-medium">Order Type</th>
              <th className="px-4 py-3 font-medium">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10 text-sm text-white/80">
            {orders.map((order) => (
              <tr key={order.id} className="transition hover:bg-white/[0.04]">
                <td className="px-4 py-3 font-semibold text-white">{order.orderNumber}</td>
                <td className="px-4 py-3">{order.customerName}</td>
                <td className="px-4 py-3">{order.phone || "-"}</td>
                <td className="px-4 py-3">{formatOrderDateTime(order.createdAt)}</td>
                <td className="px-4 py-3 font-medium">{formatOrderCurrency(order.grandTotal)}</td>
                <td className="px-4 py-3">{order.paymentMethod}</td>
                <td className="px-4 py-3">
                  <StatusBadge type="payment" status={order.paymentStatus} />
                </td>
                <td className="px-4 py-3">
                  <StatusBadge type="order" status={order.orderStatus} />
                </td>
                <td className="px-4 py-3">{order.orderType}</td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => onView(order)}
                    className="rounded-lg border border-white/20 px-3 py-1.5 text-xs font-semibold text-white transition hover:border-[#FF6B00]"
                  >
                    View
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="space-y-3 p-4 lg:hidden">
        {orders.map((order) => (
          <OrderCard key={order.id} order={order} onView={onView} />
        ))}
      </div>
    </>
  );
}

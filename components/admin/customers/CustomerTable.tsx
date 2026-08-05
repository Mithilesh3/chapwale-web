import Link from "next/link";
import { type CustomerSummary } from "../../../lib/admin/customers";
import CustomerStatusBadge from "./CustomerStatusBadge";

type CustomerTableProps = {
  customers: CustomerSummary[];
  vipThreshold: number;
  updatingCustomerId: string | null;
  onToggleBlock: (customer: CustomerSummary) => void;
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

export default function CustomerTable({
  customers,
  vipThreshold,
  updatingCustomerId,
  onToggleBlock,
}: CustomerTableProps) {
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-white/10 text-sm">
        <thead className="bg-white/[0.03] text-left text-xs uppercase tracking-[0.12em] text-white/55">
          <tr>
            <th className="px-4 py-3 font-medium">Customer Name</th>
            <th className="px-4 py-3 font-medium">Phone Number</th>
            <th className="px-4 py-3 font-medium">Total Orders</th>
            <th className="px-4 py-3 font-medium">Lifetime Spending</th>
            <th className="px-4 py-3 font-medium">Last Order Date</th>
            <th className="px-4 py-3 font-medium">Current Active Order</th>
            <th className="px-4 py-3 font-medium">Status</th>
            <th className="px-4 py-3 font-medium">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/10 text-white/80">
          {customers.map((customer) => (
            <tr key={customer.uid} className="transition hover:bg-white/[0.04]">
              <td className="px-4 py-3 font-semibold text-white">{customer.name}</td>
              <td className="px-4 py-3">{customer.phone || "-"}</td>
              <td className="px-4 py-3">{customer.lifetimeOrders}</td>
              <td className="px-4 py-3">{formatCurrency(customer.lifetimeSpent)}</td>
              <td className="px-4 py-3">{formatDate(customer.lastOrderDate)}</td>
              <td className="px-4 py-3">{customer.currentActiveOrder?.orderNumber ?? "No Active Order"}</td>
              <td className="px-4 py-3">
                <CustomerStatusBadge
                  blocked={customer.blocked}
                  isVip={customer.lifetimeSpent >= vipThreshold}
                />
              </td>
              <td className="px-4 py-3">
                <div className="flex items-center gap-2">
                  <Link
                    href={`/admin/customers/${encodeURIComponent(customer.uid)}`}
                    className="inline-flex h-8 items-center justify-center rounded-lg border border-white/20 px-3 text-xs font-semibold text-white transition hover:border-[#FF6B00]"
                  >
                    View Customer
                  </Link>
                  <button
                    type="button"
                    onClick={() => onToggleBlock(customer)}
                    disabled={updatingCustomerId === customer.uid}
                    className="inline-flex h-8 items-center justify-center rounded-lg border border-white/20 px-3 text-xs font-semibold text-white transition hover:border-[#FF6B00] disabled:opacity-60"
                  >
                    {updatingCustomerId === customer.uid
                      ? "Updating..."
                      : customer.blocked
                        ? "Unblock"
                        : "Block"}
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

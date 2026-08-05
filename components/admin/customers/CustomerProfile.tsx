import CustomerStatusBadge from "./CustomerStatusBadge";
import { type CustomerMetrics, type CustomerSummary } from "../../../lib/admin/customers";

type CustomerProfileProps = {
  customer: CustomerSummary;
  metrics: CustomerMetrics;
  vipThreshold: number;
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

export default function CustomerProfile({ customer, metrics, vipThreshold }: CustomerProfileProps) {
  return (
    <section className="space-y-4 rounded-2xl border border-white/10 bg-[#141414]/92 p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-white/50">Customer Profile</p>
          <h2 className="mt-1 text-2xl font-semibold text-white">{customer.name}</h2>
          <p className="mt-1 text-sm text-white/65">{customer.phone || "No phone"}</p>
          <p className="mt-1 text-sm text-white/65">{customer.email || "No email"}</p>
        </div>
        <CustomerStatusBadge blocked={customer.blocked} isVip={customer.lifetimeSpent >= vipThreshold} />
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
          <p className="text-xs uppercase tracking-[0.12em] text-white/55">Total Orders</p>
          <p className="mt-2 text-xl font-semibold text-white">{metrics.totalOrders}</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
          <p className="text-xs uppercase tracking-[0.12em] text-white/55">Lifetime Spend</p>
          <p className="mt-2 text-xl font-semibold text-white">{formatCurrency(metrics.totalSpent)}</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
          <p className="text-xs uppercase tracking-[0.12em] text-white/55">Avg. Order Value</p>
          <p className="mt-2 text-xl font-semibold text-white">{formatCurrency(metrics.averageOrderValue)}</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
          <p className="text-xs uppercase tracking-[0.12em] text-white/55">Active Orders</p>
          <p className="mt-2 text-xl font-semibold text-white">{metrics.activeOrders}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 text-sm text-white/70 sm:grid-cols-2">
        <p>
          <span className="text-white/50">Last Login:</span> {formatDate(customer.lastLogin)}
        </p>
        <p>
          <span className="text-white/50">Last Order:</span> {formatDate(customer.lastOrderDate)}
        </p>
        <p>
          <span className="text-white/50">Completed Orders:</span> {metrics.completedOrders}
        </p>
        <p>
          <span className="text-white/50">Cancelled Orders:</span> {metrics.cancelledOrders}
        </p>
      </div>

      {customer.blocked && customer.blockedReason ? (
        <div className="rounded-xl border border-rose-300/35 bg-rose-300/10 p-3 text-sm text-rose-100">
          <p className="font-semibold">Blocked Reason</p>
          <p className="mt-1 text-rose-100/90">{customer.blockedReason}</p>
        </div>
      ) : null}
    </section>
  );
}

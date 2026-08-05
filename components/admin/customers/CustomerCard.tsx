import Link from "next/link";
import { type CustomerSummary } from "../../../lib/admin/customers";
import CustomerStatusBadge from "./CustomerStatusBadge";

type CustomerCardProps = {
  customer: CustomerSummary;
  vipThreshold: number;
  updating: boolean;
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
  }).format(value);
}

export default function CustomerCard({ customer, vipThreshold, updating, onToggleBlock }: CustomerCardProps) {
  return (
    <article className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-white">{customer.name}</p>
          <p className="mt-1 text-xs text-white/60">{customer.phone || "No phone"}</p>
          <p className="mt-1 text-xs text-white/60">{customer.email || "No email"}</p>
        </div>
        <CustomerStatusBadge blocked={customer.blocked} isVip={customer.lifetimeSpent >= vipThreshold} />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-white/75">
        <p>Orders: {customer.lifetimeOrders}</p>
        <p className="text-right">{formatCurrency(customer.lifetimeSpent)}</p>
        <p>Last Order: {formatDate(customer.lastOrderDate)}</p>
        <p className="text-right">Active: {customer.activeOrdersCount}</p>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <Link
          href={`/admin/customers/${encodeURIComponent(customer.uid)}`}
          className="inline-flex h-8 items-center justify-center rounded-lg border border-white/20 px-3 text-xs font-semibold text-white transition hover:border-[#FF6B00]"
        >
          View Customer
        </Link>
        <button
          type="button"
          onClick={() => onToggleBlock(customer)}
          disabled={updating}
          className="inline-flex h-8 items-center justify-center rounded-lg border border-white/20 px-3 text-xs font-semibold text-white transition hover:border-[#FF6B00] disabled:opacity-60"
        >
          {updating ? "Updating..." : customer.blocked ? "Unblock" : "Block"}
        </button>
      </div>
    </article>
  );
}

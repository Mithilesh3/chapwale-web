import { useMemo } from "react";
import { type CouponUsage } from "../../../lib/coupon";

type CouponUsageTableProps = {
  usage: CouponUsage[];
  couponCode: string;
};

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

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

export default function CouponUsageTable({ usage, couponCode }: CouponUsageTableProps) {
  const rows = useMemo(
    () => usage.filter((entry) => entry.couponCode === couponCode),
    [couponCode, usage]
  );

  if (rows.length === 0) {
    return <p className="text-sm text-white/60">No usage data yet.</p>;
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-white/10">
      <table className="min-w-full divide-y divide-white/10 text-sm">
        <thead className="bg-white/[0.03] text-left text-xs uppercase tracking-[0.12em] text-white/55">
          <tr>
            <th className="px-3 py-2 font-medium">Customer</th>
            <th className="px-3 py-2 font-medium">Order</th>
            <th className="px-3 py-2 font-medium">Discount</th>
            <th className="px-3 py-2 font-medium">Used At</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/10 text-white/80">
          {rows.map((entry) => (
            <tr key={entry.id}>
              <td className="px-3 py-2">{entry.customerId || "guest"}</td>
              <td className="px-3 py-2">{entry.orderId || "-"}</td>
              <td className="px-3 py-2">{formatCurrency(entry.discountAmount)}</td>
              <td className="px-3 py-2">{formatDate(entry.usedAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

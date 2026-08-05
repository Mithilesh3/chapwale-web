"use client";

import { useMemo } from "react";
import CouponUsageTable from "./coupon-usage-table";
import { type Coupon, type CouponUsage } from "../../../lib/coupon";

type CouponDrawerProps = {
  coupon: Coupon | null;
  usage: CouponUsage[];
  onClose: () => void;
};

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

export default function CouponDrawer({ coupon, usage, onClose }: CouponDrawerProps) {
  const reports = useMemo(() => {
    if (!coupon) {
      return {
        totalUses: 0,
        uniqueCustomers: 0,
        revenueGenerated: 0,
        discountGiven: 0,
        conversionRate: 0,
        lastUsedAt: null as Date | null,
      };
    }

    const rows = usage.filter((entry) => entry.couponCode === coupon.codeNormalized);
    const revenueGenerated = rows.reduce((total, entry) => total + entry.orderAmount, 0);
    const discountGiven = rows.reduce((total, entry) => total + entry.discountAmount, 0);
    const conversionRate = coupon.maximumUses > 0 ? Math.min(100, (rows.length / coupon.maximumUses) * 100) : 0;
    const uniqueCustomers = new Set(rows.map((entry) => entry.customerUid || entry.customerId).filter(Boolean));
    const lastUsedAt = rows.reduce<Date | null>((latest, entry) => {
      if (!entry.usedAt) {
        return latest;
      }

      if (!latest || entry.usedAt.getTime() > latest.getTime()) {
        return entry.usedAt;
      }

      return latest;
    }, null);

    return {
      totalUses: rows.length,
      uniqueCustomers: uniqueCustomers.size,
      revenueGenerated,
      discountGiven,
      conversionRate,
      lastUsedAt,
    };
  }, [coupon, usage]);

  const lastUsedLabel =
    reports.lastUsedAt
      ? new Intl.DateTimeFormat("en-IN", {
          day: "2-digit",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        }).format(reports.lastUsedAt)
      : "-";

  return (
    <>
      <aside
        className={`fixed inset-y-0 right-0 z-50 w-full max-w-2xl transform border-l border-white/10 bg-[#101010] p-5 shadow-[-24px_0_50px_rgba(0,0,0,0.48)] transition duration-300 sm:p-6 ${
          coupon ? "translate-x-0" : "translate-x-full"
        }`}
        aria-hidden={!coupon}
      >
        {coupon ? (
          <div className="flex h-full flex-col">
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <p className="text-xs uppercase tracking-[0.18em] text-white/50">Coupon Details</p>
                <h3 className="mt-2 text-xl font-semibold text-white">{coupon.code}</h3>
                <p className="mt-1 text-sm text-white/65">{coupon.title}</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-white/20 px-3 py-1.5 text-sm text-white/85 transition hover:border-[#FF6B00]"
              >
                Close
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                <p className="text-white/60">Total Uses</p>
                <p className="mt-1 text-lg font-semibold text-white">{reports.totalUses}</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                <p className="text-white/60">Customer Usage</p>
                <p className="mt-1 text-lg font-semibold text-white">{reports.uniqueCustomers}</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                <p className="text-white/60">Revenue Generated</p>
                <p className="mt-1 text-lg font-semibold text-white">{formatCurrency(reports.revenueGenerated)}</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                <p className="text-white/60">Discount Given</p>
                <p className="mt-1 text-lg font-semibold text-white">{formatCurrency(reports.discountGiven)}</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                <p className="text-white/60">Conversion Rate</p>
                <p className="mt-1 text-lg font-semibold text-white">{reports.conversionRate.toFixed(1)}%</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                <p className="text-white/60">Last Used</p>
                <p className="mt-1 text-lg font-semibold text-white">{lastUsedLabel}</p>
              </div>
            </div>

            <div className="mt-4 overflow-y-auto pr-1">
              <CouponUsageTable usage={usage} couponCode={coupon.codeNormalized} />
            </div>
          </div>
        ) : null}
      </aside>

      {coupon ? (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-black/55"
          onClick={onClose}
          aria-label="Close coupon details"
        />
      ) : null}
    </>
  );
}

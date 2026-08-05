import { type CouponDashboardStats } from "../../../lib/coupon";

type CouponAnalyticsProps = {
  stats: CouponDashboardStats;
};

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <article className="rounded-2xl border border-white/10 bg-[#151515]/85 p-4 shadow-[0_14px_35px_rgba(0,0,0,0.34)] sm:p-5">
      <p className="text-xs uppercase tracking-[0.18em] text-white/50">{label}</p>
      <p className="mt-3 text-2xl font-bold text-white">{value}</p>
    </article>
  );
}

export default function CouponAnalytics({ stats }: CouponAnalyticsProps) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
      <StatCard label="Total Coupons" value={String(stats.totalCoupons)} />
      <StatCard label="Active Coupons" value={String(stats.activeCoupons)} />
      <StatCard label="Expired Coupons" value={String(stats.expiredCoupons)} />
      <StatCard label="Most Used Coupon" value={stats.mostUsedCoupon} />
      <StatCard label="Total Discount Given" value={formatCurrency(stats.totalDiscountGiven)} />
    </div>
  );
}

import { couponStatusLabel, couponStatus } from "../../../lib/admin/coupons";
import { type Coupon } from "../../../lib/coupon";

type CouponStatusBadgeProps = {
  coupon: Coupon;
};

export default function CouponStatusBadge({ coupon }: CouponStatusBadgeProps) {
  const status = couponStatus(coupon);

  const classes =
    status === "active"
      ? "border-emerald-300/40 bg-emerald-300/15 text-emerald-100"
      : status === "upcoming"
        ? "border-blue-300/40 bg-blue-300/15 text-blue-100"
        : status === "expired"
          ? "border-red-300/40 bg-red-300/15 text-red-100"
          : "border-white/25 bg-white/10 text-white/75";

  return (
    <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${classes}`}>
      {couponStatusLabel(coupon)}
    </span>
  );
}

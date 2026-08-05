import { isCouponExpired, type Coupon, type CouponDashboardStats, type CouponUsage } from "../coupon";

export type CouponFilter =
  | "all"
  | "active"
  | "inactive"
  | "expired"
  | "upcoming"
  | "percentage"
  | "fixed";

export type CouponSort = "newest" | "oldest" | "highest-discount" | "expiry" | "usage";

export function isCouponUpcoming(coupon: Coupon, now = new Date()): boolean {
  return Boolean(coupon.validFrom && coupon.validFrom.getTime() > now.getTime());
}

export function couponStatus(coupon: Coupon, now = new Date()): "active" | "inactive" | "expired" | "upcoming" {
  if (!coupon.isActive) {
    return "inactive";
  }

  if (isCouponUpcoming(coupon, now)) {
    return "upcoming";
  }

  if (isCouponExpired(coupon, now)) {
    return "expired";
  }

  return "active";
}

export function couponStatusLabel(coupon: Coupon, now = new Date()): string {
  const status = couponStatus(coupon, now);

  if (status === "active") {
    return "Active";
  }

  if (status === "inactive") {
    return "Inactive";
  }

  if (status === "upcoming") {
    return "Upcoming";
  }

  return "Expired";
}

export function filterCoupons(coupon: Coupon, filter: CouponFilter, now = new Date()): boolean {
  if (filter === "all") {
    return true;
  }

  if (filter === "percentage") {
    return coupon.discountType === "percentage";
  }

  if (filter === "fixed") {
    return coupon.discountType === "flat";
  }

  return couponStatus(coupon, now) === filter;
}

export function sortCoupons(coupons: Coupon[], sortBy: CouponSort): Coupon[] {
  const sorted = [...coupons];

  if (sortBy === "highest-discount") {
    sorted.sort((a, b) => b.discountValue - a.discountValue);
    return sorted;
  }

  if (sortBy === "expiry") {
    sorted.sort((a, b) => {
      const aTime = a.validUntil?.getTime() ?? Number.POSITIVE_INFINITY;
      const bTime = b.validUntil?.getTime() ?? Number.POSITIVE_INFINITY;
      return aTime - bTime;
    });
    return sorted;
  }

  if (sortBy === "usage") {
    sorted.sort((a, b) => b.usedCount - a.usedCount);
    return sorted;
  }

  sorted.sort((a, b) => {
    const aTime = a.createdAt?.getTime() ?? 0;
    const bTime = b.createdAt?.getTime() ?? 0;
    return bTime - aTime;
  });

  if (sortBy === "oldest") {
    sorted.reverse();
  }

  return sorted;
}

export function deriveCouponStats(coupons: Coupon[], usage: CouponUsage[]): CouponDashboardStats {
  const now = new Date();
  const activeCoupons = coupons.filter((coupon) => couponStatus(coupon, now) === "active").length;
  const expiredCoupons = coupons.filter((coupon) => couponStatus(coupon, now) === "expired").length;

  const mostUsed = coupons.reduce<Coupon | null>((winner, coupon) => {
    if (!winner) {
      return coupon;
    }

    return coupon.usedCount > winner.usedCount ? coupon : winner;
  }, null);

  const totalDiscountGiven = usage.reduce((sum, row) => sum + row.discountAmount, 0);

  return {
    totalCoupons: coupons.length,
    activeCoupons,
    expiredCoupons,
    mostUsedCoupon: mostUsed ? `${mostUsed.code} (${mostUsed.usedCount})` : "-",
    totalDiscountGiven: Number(totalDiscountGiven.toFixed(2)),
  };
}

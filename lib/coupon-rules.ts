// Coupon rules shared by the checkout (instant feedback) and the server (trusted check before
// an order is written). Database lookups are passed in, so this module has no Firebase
// dependency and runs on both client and server.

import { isCouponExpired, type Coupon } from "./coupon";

export type CartCouponItem = {
  id: string;
  category: string;
  price: number;
  quantity: number;
};

export type CouponValidationResult = {
  isValid: boolean;
  message: string;
  discountAmount: number;
  coupon: Coupon | null;
};

export type CouponLookups = {
  /** How many times this customer (phone number) has used the coupon. */
  getPerCustomerUsage: (couponCode: string, customerId: string) => Promise<number>;
  /** Whether the customer has a previous coupon use or a completed order. */
  hasPreviousOrders: (customerId: string, customerUid?: string) => Promise<boolean>;
};

export type CouponCheckInput = {
  subtotal: number;
  customerId: string;
  customerUid?: string;
  items: CartCouponItem[];
};

export function calculateDiscount(coupon: Coupon, subtotal: number): number {
  const rawDiscount = coupon.discountType === "percentage" ? (subtotal * coupon.discountValue) / 100 : coupon.discountValue;
  const cappedDiscount = coupon.maximumDiscount > 0 ? Math.min(rawDiscount, coupon.maximumDiscount) : rawDiscount;
  return Number(Math.max(0, Math.min(cappedDiscount, subtotal)).toFixed(2));
}

function categoriesMatch(coupon: Coupon, items: CartCouponItem[]): boolean {
  const categories = new Set(items.map((item) => item.category.toLowerCase()));

  if (coupon.excludeCategories.some((category) => categories.has(category.toLowerCase()))) {
    return false;
  }

  if (coupon.applicableCategories.length === 0) {
    return true;
  }

  return coupon.applicableCategories.some((category) => categories.has(category.toLowerCase()));
}

function itemsMatch(coupon: Coupon, items: CartCouponItem[]): boolean {
  const ids = new Set(items.map((item) => item.id));

  if (coupon.excludeMenuItems.some((id) => ids.has(id))) {
    return false;
  }

  if (coupon.applicableMenuItems.length === 0) {
    return true;
  }

  return coupon.applicableMenuItems.some((id) => ids.has(id));
}

const invalid = (message: string, coupon: Coupon): CouponValidationResult => ({
  isValid: false,
  message,
  discountAmount: 0,
  coupon,
});

/** Applies every coupon rule. Behaviour is unchanged from the original checkout validator. */
export async function evaluateCoupon(
  coupon: Coupon,
  input: CouponCheckInput,
  lookups: CouponLookups,
  now: Date = new Date()
): Promise<CouponValidationResult> {
  if (!coupon.isActive) {
    return invalid("Coupon is inactive.", coupon);
  }

  if (coupon.validFrom && coupon.validFrom.getTime() > now.getTime()) {
    return invalid("Coupon is not active yet.", coupon);
  }

  if (isCouponExpired(coupon, now)) {
    return invalid("Coupon has expired.", coupon);
  }

  if (input.subtotal < coupon.minimumOrderAmount) {
    return invalid(`Minimum order amount is Rs ${coupon.minimumOrderAmount}.`, coupon);
  }

  if (coupon.discountType === "flat" && coupon.discountValue > input.subtotal) {
    return invalid("Fixed discount cannot exceed order value.", coupon);
  }

  if (!categoriesMatch(coupon, input.items)) {
    return invalid("Coupon is not applicable to selected categories.", coupon);
  }

  if (!itemsMatch(coupon, input.items)) {
    return invalid("Coupon is not applicable to selected menu items.", coupon);
  }

  if (coupon.customerIdsAllowed.length > 0) {
    if (!input.customerId) {
      return invalid("Enter phone number to use this coupon.", coupon);
    }

    if (!coupon.customerIdsAllowed.includes(input.customerId)) {
      return invalid("Coupon is not allowed for this customer.", coupon);
    }
  }

  if (coupon.maximumUses > 0 && coupon.usedCount >= coupon.maximumUses) {
    return invalid("Coupon usage limit has been reached.", coupon);
  }

  if (coupon.perCustomerLimit > 0) {
    if (!input.customerId) {
      return invalid("Enter phone number to apply this coupon.", coupon);
    }

    const perCustomerUsage = await lookups.getPerCustomerUsage(coupon.codeNormalized, input.customerId);
    if (perCustomerUsage >= coupon.perCustomerLimit) {
      return invalid("Coupon usage per customer exceeded or already used.", coupon);
    }
  }

  if (coupon.firstOrderOnly || coupon.newCustomerOnly) {
    if (!input.customerId) {
      return invalid("Enter phone number to apply this coupon.", coupon);
    }

    if (await lookups.hasPreviousOrders(input.customerId, input.customerUid)) {
      return invalid("Coupon is valid only for new/first order customers.", coupon);
    }
  }

  const discountAmount = calculateDiscount(coupon, input.subtotal);

  if (discountAmount <= 0) {
    return invalid("Coupon does not provide a discount for this order.", coupon);
  }

  return { isValid: true, message: "Coupon applied successfully.", discountAmount, coupon };
}

import { collection, getDocs, limit, query, where, type Firestore } from "firebase/firestore";
import {
  COUPON_COLLECTION,
  COUPON_USAGE_COLLECTION,
  isCouponExpired,
  mapCoupon,
  normalizeCouponCode,
  type Coupon,
} from "./coupon";

export type CartCouponItem = {
  id: string;
  category: string;
  price: number;
  quantity: number;
};

export type CouponValidationInput = {
  firestore: Firestore;
  couponCode: string;
  subtotal: number;
  customerId: string;
  customerUid?: string;
  items: CartCouponItem[];
};

export type CouponValidationResult = {
  isValid: boolean;
  message: string;
  discountAmount: number;
  coupon: Coupon | null;
};

function calculateDiscount(coupon: Coupon, subtotal: number): number {
  const rawDiscount = coupon.discountType === "percentage"
    ? (subtotal * coupon.discountValue) / 100
    : coupon.discountValue;

  const cappedDiscount = coupon.maximumDiscount > 0
    ? Math.min(rawDiscount, coupon.maximumDiscount)
    : rawDiscount;

  return Number(Math.max(0, Math.min(cappedDiscount, subtotal)).toFixed(2));
}

function categoriesMatch(coupon: Coupon, items: CartCouponItem[]): boolean {
  const categories = new Set(items.map((item) => item.category.toLowerCase()));

  if (
    coupon.excludeCategories.some((category) => categories.has(category.toLowerCase()))
  ) {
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

async function getCustomerCouponUsageCount(
  firestore: Firestore,
  couponCode: string,
  customerId: string
): Promise<number> {
  const usageQuery = query(
    collection(firestore, COUPON_USAGE_COLLECTION),
    where("couponCode", "==", couponCode),
    where("customerId", "==", customerId)
  );

  const usageSnapshot = await getDocs(usageQuery);
  return usageSnapshot.size;
}

async function hasAnyCustomerOrderOrUsage(
  firestore: Firestore,
  customerId: string,
  customerUid?: string
): Promise<boolean> {
  const usageQuery = query(
    collection(firestore, COUPON_USAGE_COLLECTION),
    where("customerId", "==", customerId),
    limit(1)
  );

  const usageSnapshot = await getDocs(usageQuery);
  if (usageSnapshot.size > 0) {
    return true;
  }

  const completedStatuses = new Set(["delivered"]);

  const byCustomerIdQuery = query(
    collection(firestore, "orders"),
    where("customerId", "==", customerId),
    limit(30)
  );
  const byPhoneQuery = query(
    collection(firestore, "orders"),
    where("phone", "==", customerId),
    limit(30)
  );

  const [byCustomerIdSnapshot, byPhoneSnapshot] = await Promise.all([
    getDocs(byCustomerIdQuery),
    getDocs(byPhoneQuery),
  ]);

  const hasCompletedByPhone = [...byCustomerIdSnapshot.docs, ...byPhoneSnapshot.docs].some((docRow) => {
    const status = typeof docRow.data().orderStatus === "string" ? docRow.data().orderStatus : "";
    return completedStatuses.has(status.trim().toLowerCase());
  });

  if (hasCompletedByPhone) {
    return true;
  }

  if (!customerUid) {
    return false;
  }

  const byUidQuery = query(
    collection(firestore, "orders"),
    where("customerUid", "==", customerUid),
    limit(30)
  );
  const byUidSnapshot = await getDocs(byUidQuery);

  return byUidSnapshot.docs.some((docRow) => {
    const status = typeof docRow.data().orderStatus === "string" ? docRow.data().orderStatus : "";
    return completedStatuses.has(status.trim().toLowerCase());
  });
}

export async function validateCouponForCheckout(input: CouponValidationInput): Promise<CouponValidationResult> {
  const code = normalizeCouponCode(input.couponCode);

  if (!code) {
    return {
      isValid: false,
      message: "Enter a coupon code.",
      discountAmount: 0,
      coupon: null,
    };
  }

  const couponQuery = query(
    collection(input.firestore, COUPON_COLLECTION),
    where("codeNormalized", "==", code),
    where("isDeleted", "==", false),
    limit(1)
  );

  const snapshot = await getDocs(couponQuery);
  if (snapshot.empty) {
    return {
      isValid: false,
      message: "Coupon not found.",
      discountAmount: 0,
      coupon: null,
    };
  }

  const coupon = mapCoupon(snapshot.docs[0]);

  if (!coupon.isActive) {
    return { isValid: false, message: "Coupon is inactive.", discountAmount: 0, coupon };
  }

  const now = new Date();

  if (coupon.validFrom && coupon.validFrom.getTime() > now.getTime()) {
    return { isValid: false, message: "Coupon is not active yet.", discountAmount: 0, coupon };
  }

  if (isCouponExpired(coupon, now)) {
    return { isValid: false, message: "Coupon has expired.", discountAmount: 0, coupon };
  }

  if (input.subtotal < coupon.minimumOrderAmount) {
    return {
      isValid: false,
      message: `Minimum order amount is Rs ${coupon.minimumOrderAmount}.`,
      discountAmount: 0,
      coupon,
    };
  }

  if (coupon.discountType === "flat" && coupon.discountValue > input.subtotal) {
    return {
      isValid: false,
      message: "Fixed discount cannot exceed order value.",
      discountAmount: 0,
      coupon,
    };
  }

  if (!categoriesMatch(coupon, input.items)) {
    return {
      isValid: false,
      message: "Coupon is not applicable to selected categories.",
      discountAmount: 0,
      coupon,
    };
  }

  if (!itemsMatch(coupon, input.items)) {
    return {
      isValid: false,
      message: "Coupon is not applicable to selected menu items.",
      discountAmount: 0,
      coupon,
    };
  }

  if (coupon.customerIdsAllowed.length > 0) {
    if (!input.customerId) {
      return {
        isValid: false,
        message: "Enter phone number to use this coupon.",
        discountAmount: 0,
        coupon,
      };
    }

    if (!coupon.customerIdsAllowed.includes(input.customerId)) {
      return {
        isValid: false,
        message: "Coupon is not allowed for this customer.",
        discountAmount: 0,
        coupon,
      };
    }
  }

  if (coupon.maximumUses > 0 && coupon.usedCount >= coupon.maximumUses) {
    return {
      isValid: false,
      message: "Coupon usage limit has been reached.",
      discountAmount: 0,
      coupon,
    };
  }

  if (coupon.perCustomerLimit > 0) {
    if (!input.customerId) {
      return {
        isValid: false,
        message: "Enter phone number to apply this coupon.",
        discountAmount: 0,
        coupon,
      };
    }

    const perCustomerUsage = await getCustomerCouponUsageCount(input.firestore, coupon.codeNormalized, input.customerId);
    if (perCustomerUsage >= coupon.perCustomerLimit) {
      return {
        isValid: false,
        message: "Coupon usage per customer exceeded or already used.",
        discountAmount: 0,
        coupon,
      };
    }
  }

  if (coupon.firstOrderOnly || coupon.newCustomerOnly) {
    if (!input.customerId) {
      return {
        isValid: false,
        message: "Enter phone number to apply this coupon.",
        discountAmount: 0,
        coupon,
      };
    }

    const hasPrevious = await hasAnyCustomerOrderOrUsage(
      input.firestore,
      input.customerId,
      input.customerUid
    );
    if (hasPrevious) {
      return {
        isValid: false,
        message: "Coupon is valid only for new/first order customers.",
        discountAmount: 0,
        coupon,
      };
    }
  }

  const discountAmount = calculateDiscount(coupon, input.subtotal);

  if (discountAmount <= 0) {
    return {
      isValid: false,
      message: "Coupon does not provide a discount for this order.",
      discountAmount: 0,
      coupon,
    };
  }

  return {
    isValid: true,
    message: "Coupon applied successfully.",
    discountAmount,
    coupon,
  };
}

export async function findBestAutoApplyCoupon(
  firestore: Firestore,
  subtotal: number,
  customerId: string,
  items: CartCouponItem[],
  customerUid?: string
): Promise<CouponValidationResult | null> {
  const couponsQuery = query(
    collection(firestore, COUPON_COLLECTION),
    where("isDeleted", "==", false),
    where("isActive", "==", true),
    where("autoApply", "==", true)
  );

  const snapshot = await getDocs(couponsQuery);

  let best: CouponValidationResult | null = null;

  for (const couponDoc of snapshot.docs) {
    const candidateCoupon = mapCoupon(couponDoc);
    const validation = await validateCouponForCheckout({
      firestore,
      couponCode: candidateCoupon.code,
      subtotal,
      customerId,
      customerUid,
      items,
    });

    if (!validation.isValid) {
      continue;
    }

    if (!best) {
      best = validation;
      continue;
    }

    const currentPriority = validation.coupon?.priority ?? 0;
    const bestPriority = best.coupon?.priority ?? 0;

    if (validation.discountAmount > best.discountAmount) {
      best = validation;
      continue;
    }

    if (validation.discountAmount === best.discountAmount && currentPriority > bestPriority) {
      best = validation;
    }
  }

  return best;
}

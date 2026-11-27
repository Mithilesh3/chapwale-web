import { collection, getDocs, limit, query, where, type Firestore } from "firebase/firestore";
import { COUPON_COLLECTION, COUPON_USAGE_COLLECTION, mapCoupon, normalizeCouponCode } from "./coupon";
import {
  evaluateCoupon,
  type CartCouponItem,
  type CouponLookups,
  type CouponValidationResult,
} from "./coupon-rules";

export type { CartCouponItem, CouponValidationResult } from "./coupon-rules";

export type CouponValidationInput = {
  firestore: Firestore;
  couponCode: string;
  subtotal: number;
  customerId: string;
  customerUid?: string;
  items: CartCouponItem[];
};

// Browser-side lookups for the shared coupon rules (instant feedback at checkout). The server
// re-checks every coupon with its own trusted lookups before an order is written.
function clientLookups(firestore: Firestore): CouponLookups {
  return {
    async getPerCustomerUsage(couponCode, customerId) {
      const usageSnapshot = await getDocs(
        query(
          collection(firestore, COUPON_USAGE_COLLECTION),
          where("couponCode", "==", couponCode),
          where("customerId", "==", customerId)
        )
      );
      return usageSnapshot.size;
    },

    async hasPreviousOrders(customerId, customerUid) {
      const usageSnapshot = await getDocs(
        query(collection(firestore, COUPON_USAGE_COLLECTION), where("customerId", "==", customerId), limit(1))
      );
      if (usageSnapshot.size > 0) {
        return true;
      }

      const isDelivered = (status: unknown) => typeof status === "string" && status.trim().toLowerCase() === "delivered";

      const [byCustomerIdSnapshot, byPhoneSnapshot] = await Promise.all([
        getDocs(query(collection(firestore, "orders"), where("customerId", "==", customerId), limit(30))),
        getDocs(query(collection(firestore, "orders"), where("phone", "==", customerId), limit(30))),
      ]);

      if ([...byCustomerIdSnapshot.docs, ...byPhoneSnapshot.docs].some((row) => isDelivered(row.data().orderStatus))) {
        return true;
      }

      if (!customerUid) {
        return false;
      }

      const byUidSnapshot = await getDocs(
        query(collection(firestore, "orders"), where("customerUid", "==", customerUid), limit(30))
      );
      return byUidSnapshot.docs.some((row) => isDelivered(row.data().orderStatus));
    },
  };
}

export async function validateCouponForCheckout(input: CouponValidationInput): Promise<CouponValidationResult> {
  const code = normalizeCouponCode(input.couponCode);

  if (!code) {
    return { isValid: false, message: "Enter a coupon code.", discountAmount: 0, coupon: null };
  }

  const snapshot = await getDocs(
    query(
      collection(input.firestore, COUPON_COLLECTION),
      where("codeNormalized", "==", code),
      where("isDeleted", "==", false),
      limit(1)
    )
  );

  if (snapshot.empty) {
    return { isValid: false, message: "Coupon not found.", discountAmount: 0, coupon: null };
  }

  return evaluateCoupon(mapCoupon(snapshot.docs[0]), input, clientLookups(input.firestore));
}

export async function findBestAutoApplyCoupon(
  firestore: Firestore,
  subtotal: number,
  customerId: string,
  items: CartCouponItem[],
  customerUid?: string
): Promise<CouponValidationResult | null> {
  const snapshot = await getDocs(
    query(
      collection(firestore, COUPON_COLLECTION),
      where("isDeleted", "==", false),
      where("isActive", "==", true),
      where("autoApply", "==", true)
    )
  );

  const lookups = clientLookups(firestore);
  let best: CouponValidationResult | null = null;

  for (const couponDoc of snapshot.docs) {
    const validation = await evaluateCoupon(mapCoupon(couponDoc), { subtotal, customerId, customerUid, items }, lookups);

    if (!validation.isValid) {
      continue;
    }

    if (
      !best ||
      validation.discountAmount > best.discountAmount ||
      (validation.discountAmount === best.discountAmount && (validation.coupon?.priority ?? 0) > (best.coupon?.priority ?? 0))
    ) {
      best = validation;
    }
  }

  return best;
}

import { Timestamp, type DocumentData, type QueryDocumentSnapshot } from "firebase/firestore";

export const COUPON_COLLECTION = "coupons";
export const COUPON_USAGE_COLLECTION = "couponUsages";

export type CouponDiscountType = "percentage" | "flat";

export type CouponOfferType =
  | "Percentage Discount"
  | "Flat Discount"
  | "Free Delivery"
  | "Buy X Get Y"
  | "Combo Offer"
  | "Category Offer"
  | "Festival Offer"
  | "First Order Offer"
  | "Birthday Offer"
  | "Referral Offer";

export type Coupon = {
  id: string;
  code: string;
  codeNormalized: string;
  title: string;
  description: string;
  offerType: CouponOfferType;
  discountType: CouponDiscountType;
  discountValue: number;
  minimumOrderAmount: number;
  maximumDiscount: number;
  applicableCategories: string[];
  applicableMenuItems: string[];
  excludeCategories: string[];
  excludeMenuItems: string[];
  firstOrderOnly: boolean;
  newCustomerOnly: boolean;
  customerIdsAllowed: string[];
  maximumUses: number;
  perCustomerLimit: number;
  usedCount: number;
  lastUsedAt: Date | null;
  validFrom: Date | null;
  validUntil: Date | null;
  status: "active" | "inactive";
  isActive: boolean;
  autoApply: boolean;
  bannerImage: string;
  priority: number;
  createdAt: Date | null;
  updatedAt: Date | null;
  isDeleted: boolean;
};

export type CouponUsage = {
  id: string;
  couponCode: string;
  customerId: string;
  customerUid: string;
  orderId: string;
  usedAt: Date | null;
  discountAmount: number;
  orderAmount: number;
};

export type CouponFormValues = {
  code: string;
  title: string;
  description: string;
  offerType: CouponOfferType;
  discountType: CouponDiscountType;
  discountValue: string;
  minimumOrderAmount: string;
  maximumDiscount: string;
  applicableCategories: string;
  applicableMenuItems: string;
  excludeCategories: string;
  excludeMenuItems: string;
  firstOrderOnly: boolean;
  newCustomerOnly: boolean;
  customerIdsAllowed: string;
  maximumUses: string;
  perCustomerLimit: string;
  validFrom: string;
  validUntil: string;
  isActive: boolean;
  autoApply: boolean;
  bannerImage: string;
  priority: string;
};

export const OFFER_TYPES: CouponOfferType[] = [
  "Percentage Discount",
  "Flat Discount",
  "Free Delivery",
  "Buy X Get Y",
  "Combo Offer",
  "Category Offer",
  "Festival Offer",
  "First Order Offer",
  "Birthday Offer",
  "Referral Offer",
];

export const initialCouponFormValues: CouponFormValues = {
  code: "",
  title: "",
  description: "",
  offerType: "Percentage Discount",
  discountType: "percentage",
  discountValue: "10",
  minimumOrderAmount: "0",
  maximumDiscount: "200",
  applicableCategories: "",
  applicableMenuItems: "",
  excludeCategories: "",
  excludeMenuItems: "",
  firstOrderOnly: false,
  newCustomerOnly: false,
  customerIdsAllowed: "",
  maximumUses: "100",
  perCustomerLimit: "1",
  validFrom: "",
  validUntil: "",
  isActive: true,
  autoApply: false,
  bannerImage: "",
  priority: "0",
};

function parseNumber(value: unknown, fallback = 0): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function parseDate(value: unknown): Date | null {
  if (value instanceof Timestamp) {
    return value.toDate();
  }

  if (value instanceof Date) {
    return value;
  }

  if (typeof value === "string") {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  return null;
}

function parseArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter((item): item is string => typeof item === "string").map((item) => item.trim()).filter((item) => item.length > 0);
}

function normalizeOfferType(value: unknown): CouponOfferType {
  const found = OFFER_TYPES.find((item) => item === value);
  return found ?? "Percentage Discount";
}

export function normalizeCouponCode(code: string): string {
  return code.trim().toUpperCase().replace(/\s+/g, "");
}

export function parseCommaSeparated(value: string): string[] {
  return value
    .split(",")
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
}

export function mapCoupon(snapshot: QueryDocumentSnapshot<DocumentData>): Coupon {
  return mapCouponData(snapshot.id, snapshot.data());
}

/** Same mapping from plain data, so the server can map coupons it reads over REST. */
export function mapCouponData(couponId: string, data: Record<string, unknown>): Coupon {
  const code = typeof data.code === "string" ? data.code : couponId;
  const explicitStatus =
    typeof data.status === "string" ? data.status.trim().toLowerCase() : "";
  const derivedIsActive =
    typeof data.isActive === "boolean"
      ? data.isActive
      : explicitStatus
        ? explicitStatus === "active"
        : false;
  const validFrom = parseDate(data.validFrom ?? data.startDate);
  const validUntil = parseDate(data.validUntil ?? data.endDate);
  const maximumUses = parseNumber(data.maximumUses ?? data.usageLimit);
  const perCustomerLimit = parseNumber(data.perCustomerLimit ?? data.usagePerCustomer, 1);
  const usedCount = parseNumber(data.usedCount ?? data.totalUsed);

  return {
    id: couponId,
    code,
    codeNormalized: typeof data.codeNormalized === "string" ? data.codeNormalized : normalizeCouponCode(code),
    title: typeof data.title === "string" ? data.title : "",
    description: typeof data.description === "string" ? data.description : "",
    offerType: normalizeOfferType(data.offerType),
    discountType: data.discountType === "flat" ? "flat" : "percentage",
    discountValue: parseNumber(data.discountValue),
    minimumOrderAmount: parseNumber(data.minimumOrderAmount ?? data.minimumOrder),
    maximumDiscount: parseNumber(data.maximumDiscount),
    applicableCategories: parseArray(data.applicableCategories),
    applicableMenuItems: parseArray(data.applicableMenuItems),
    excludeCategories: parseArray(data.excludeCategories),
    excludeMenuItems: parseArray(data.excludeMenuItems),
    firstOrderOnly: Boolean(data.firstOrderOnly),
    newCustomerOnly: Boolean(data.newCustomerOnly),
    customerIdsAllowed: parseArray(data.customerIdsAllowed),
    maximumUses,
    perCustomerLimit,
    usedCount,
    lastUsedAt: parseDate(data.lastUsedAt),
    validFrom,
    validUntil,
    status: derivedIsActive ? "active" : "inactive",
    isActive: derivedIsActive,
    autoApply: Boolean(data.autoApply),
    bannerImage: typeof data.bannerImage === "string" ? data.bannerImage : "",
    priority: parseNumber(data.priority),
    createdAt: parseDate(data.createdAt),
    updatedAt: parseDate(data.updatedAt),
    isDeleted: Boolean(data.isDeleted),
  };
}

export function mapCouponUsage(snapshot: QueryDocumentSnapshot<DocumentData>): CouponUsage {
  const data = snapshot.data();
  return {
    id: snapshot.id,
    couponCode: typeof data.couponCode === "string" ? data.couponCode : "",
    customerId: typeof data.customerId === "string" ? data.customerId : "",
    customerUid: typeof data.customerUid === "string" ? data.customerUid : "",
    orderId: typeof data.orderId === "string" ? data.orderId : "",
    usedAt: parseDate(data.usedAt),
    discountAmount: parseNumber(data.discountAmount),
    orderAmount: parseNumber(data.orderAmount),
  };
}

export function toCouponFormValues(coupon: Coupon): CouponFormValues {
  return {
    code: coupon.code,
    title: coupon.title,
    description: coupon.description,
    offerType: coupon.offerType,
    discountType: coupon.discountType,
    discountValue: String(coupon.discountValue),
    minimumOrderAmount: String(coupon.minimumOrderAmount),
    maximumDiscount: String(coupon.maximumDiscount),
    applicableCategories: coupon.applicableCategories.join(", "),
    applicableMenuItems: coupon.applicableMenuItems.join(", "),
    excludeCategories: coupon.excludeCategories.join(", "),
    excludeMenuItems: coupon.excludeMenuItems.join(", "),
    firstOrderOnly: coupon.firstOrderOnly,
    newCustomerOnly: coupon.newCustomerOnly,
    customerIdsAllowed: coupon.customerIdsAllowed.join(", "),
    maximumUses: String(coupon.maximumUses),
    perCustomerLimit: String(coupon.perCustomerLimit),
    validFrom: coupon.validFrom ? coupon.validFrom.toISOString().slice(0, 16) : "",
    validUntil: coupon.validUntil ? coupon.validUntil.toISOString().slice(0, 16) : "",
    isActive: coupon.isActive,
    autoApply: coupon.autoApply,
    bannerImage: coupon.bannerImage,
    priority: String(coupon.priority),
  };
}

export function validateCouponForm(values: CouponFormValues): Record<string, string> {
  const errors: Record<string, string> = {};

  if (!normalizeCouponCode(values.code)) {
    errors.code = "Coupon code is required.";
  }

  if (!values.title.trim()) {
    errors.title = "Title is required.";
  }

  const discountValue = Number(values.discountValue);
  if (!Number.isFinite(discountValue) || discountValue <= 0) {
    errors.discountValue = "Discount value must be greater than 0.";
  }

  if (values.discountType === "percentage" && discountValue > 100) {
    errors.discountValue = "Percentage discount cannot exceed 100.";
  }

  const minOrder = Number(values.minimumOrderAmount || "0");
  if (!Number.isFinite(minOrder) || minOrder < 0) {
    errors.minimumOrderAmount = "Minimum order amount must be 0 or more.";
  }

  const maxDiscount = Number(values.maximumDiscount || "0");
  if (!Number.isFinite(maxDiscount) || maxDiscount < 0) {
    errors.maximumDiscount = "Maximum discount must be 0 or more.";
  }

  const usageLimit = Number(values.maximumUses || "0");
  if (!Number.isFinite(usageLimit) || usageLimit < 0) {
    errors.maximumUses = "Maximum uses must be 0 or more.";
  }

  const usagePerCustomer = Number(values.perCustomerLimit || "0");
  if (!Number.isFinite(usagePerCustomer) || usagePerCustomer < 0) {
    errors.perCustomerLimit = "Per-customer limit must be 0 or more.";
  }

  if (values.validFrom && values.validUntil) {
    const startDate = new Date(values.validFrom);
    const endDate = new Date(values.validUntil);

    if (startDate.getTime() > endDate.getTime()) {
      errors.validUntil = "End date must be after start date.";
    }
  }

  if (values.discountType === "percentage") {
    if (discountValue < 1 || discountValue > 100) {
      errors.discountValue = "Percentage discount must be between 1 and 100.";
    }
  }

  return errors;
}

export type CouponDashboardStats = {
  totalCoupons: number;
  activeCoupons: number;
  expiredCoupons: number;
  mostUsedCoupon: string;
  totalDiscountGiven: number;
};

export function isCouponExpired(coupon: Coupon, now = new Date()): boolean {
  return Boolean(coupon.validUntil && coupon.validUntil.getTime() < now.getTime());
}

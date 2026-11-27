import "server-only";
import { findPortion, isMenuItemRemoved, readMenuItemAvailability, resolveMenuItemPricing, roundMoney } from "../menu-pricing";
import { isDishHiddenOnWebsite } from "../menu-visibility";
import { mapCouponData, normalizeCouponCode } from "../coupon";
import { evaluateCoupon, type CouponLookups } from "../coupon-rules";
import { type ServerFirestore } from "./firestore-admin";

// Prices an order using only trusted Firestore data. The browser sends dish ids, portions and
// quantities; every price, availability flag and coupon discount is decided here.

export const GST_RATE = 0.05;
const MAX_LINES = 40;
const MAX_QUANTITY = 50;

export type CartLineInput = { menuItemId: string; portionId: string; quantity: number };

export type PricedLine = {
  menuItemId: string;
  name: string;
  image: string;
  categoryId: string;
  categoryName: string;
  pricingModel: "single" | "half_full";
  portionId: string;
  portionLabel: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
};

export type OrderProblem = { menuItemId: string; name: string; reason: "unavailable" | "not_found" | "invalid_portion" };

export type OrderQuote = {
  lines: PricedLine[];
  problems: OrderProblem[];
  itemsTotal: number;
  discount: number;
  /** Item total after discount (same meaning as the existing `subtotal` order field). */
  subtotal: number;
  gst: number;
  deliveryCharge: number;
  total: number;
  coupon: { id: string; code: string; title: string; valid: boolean; message: string } | null;
};

export class OrderInputError extends Error {}

/** Validates and merges raw cart lines from the request body. */
export function parseCartLines(raw: unknown): CartLineInput[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new OrderInputError("Your cart is empty.");
  }

  if (raw.length > MAX_LINES) {
    throw new OrderInputError("Too many items in one order.");
  }

  const merged = new Map<string, CartLineInput>();

  for (const entry of raw) {
    if (typeof entry !== "object" || entry === null) {
      throw new OrderInputError("Invalid cart item.");
    }

    const candidate = entry as Record<string, unknown>;
    const menuItemId = typeof candidate.menuItemId === "string" ? candidate.menuItemId.trim() : "";
    const portionId = typeof candidate.portionId === "string" ? candidate.portionId.trim() : "single";
    const quantity = Number(candidate.quantity);

    if (!/^[A-Za-z0-9_-]{1,120}$/.test(menuItemId)) {
      throw new OrderInputError("Invalid cart item.");
    }

    if (!["single", "half", "full"].includes(portionId)) {
      throw new OrderInputError("Invalid portion selected.");
    }

    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) {
      throw new OrderInputError(`Quantity must be between 1 and ${MAX_QUANTITY}.`);
    }

    const key = `${menuItemId}:${portionId}`;
    const existing = merged.get(key);
    const nextQuantity = (existing?.quantity ?? 0) + quantity;

    if (nextQuantity > MAX_QUANTITY) {
      throw new OrderInputError(`Quantity must be between 1 and ${MAX_QUANTITY}.`);
    }

    merged.set(key, { menuItemId, portionId, quantity: nextQuantity });
  }

  return [...merged.values()];
}

function serverCouponLookups(firestore: ServerFirestore): CouponLookups {
  return {
    async getPerCustomerUsage(couponCode, customerId) {
      const rows = await firestore.query(
        "couponUsages",
        [
          { field: "couponCode", op: "EQUAL", value: couponCode },
          { field: "customerId", op: "EQUAL", value: customerId },
        ],
        500
      );
      return rows.length;
    },

    async hasPreviousOrders(customerId, customerUid) {
      const usage = await firestore.query("couponUsages", [{ field: "customerId", op: "EQUAL", value: customerId }], 1);
      if (usage.length > 0) {
        return true;
      }

      const isDelivered = (status: unknown) => typeof status === "string" && status.trim().toLowerCase() === "delivered";
      const lookups = [
        firestore.query("orders", [{ field: "customerId", op: "EQUAL", value: customerId }], 30),
        firestore.query("orders", [{ field: "phone", op: "EQUAL", value: customerId }], 30),
        ...(customerUid ? [firestore.query("orders", [{ field: "customerUid", op: "EQUAL", value: customerUid }], 30)] : []),
      ];
      const results = await Promise.all(lookups);
      return results.flat().some((row) => isDelivered(row.data.orderStatus));
    },
  };
}

export async function quoteOrder(params: {
  firestore: ServerFirestore;
  lines: CartLineInput[];
  couponCode?: string;
  customerId: string;
  customerUid: string;
}): Promise<OrderQuote> {
  const { firestore, lines, customerId, customerUid } = params;

  const dishDocs = await Promise.all(lines.map((line) => firestore.getDoc(`menuItems/${line.menuItemId}`)));
  const categoryIds = [
    ...new Set(dishDocs.map((dish) => (typeof dish?.data.categoryId === "string" ? dish.data.categoryId : "")).filter(Boolean)),
  ];
  const categoryDocs = await Promise.all(categoryIds.map((id) => firestore.getDoc(`menuCategories/${id}`)));
  const categoryById = new Map(categoryDocs.filter((doc) => doc !== null).map((doc) => [doc!.id, doc!.data]));

  const priced: PricedLine[] = [];
  const problems: OrderProblem[] = [];

  lines.forEach((line, index) => {
    const dish = dishDocs[index];

    if (!dish) {
      problems.push({ menuItemId: line.menuItemId, name: "This dish", reason: "not_found" });
      return;
    }

    const data = dish.data;
    const name = typeof data.name === "string" ? data.name : "This dish";
    const categoryId = typeof data.categoryId === "string" ? data.categoryId : "";
    const category = categoryById.get(categoryId);
    const categoryName = typeof category?.name === "string" ? category.name : "";
    const categoryHidden = !category || category.isDeleted === true || category.isHidden === true || category.hidden === true;

    if (
      isMenuItemRemoved(data) ||
      isDishHiddenOnWebsite(dish.id, categoryId, categoryName) ||
      categoryHidden ||
      !readMenuItemAvailability(data)
    ) {
      problems.push({ menuItemId: line.menuItemId, name, reason: "unavailable" });
      return;
    }

    const pricing = resolveMenuItemPricing(data);
    const portion = findPortion(pricing, line.portionId);

    if (!portion) {
      problems.push({ menuItemId: line.menuItemId, name, reason: "invalid_portion" });
      return;
    }

    priced.push({
      menuItemId: dish.id,
      name,
      image: typeof data.image === "string" ? data.image : "",
      categoryId,
      categoryName,
      pricingModel: pricing.model,
      portionId: portion.id,
      portionLabel: pricing.model === "half_full" ? portion.label : "Single",
      unitPrice: portion.price,
      quantity: line.quantity,
      lineTotal: roundMoney(portion.price * line.quantity),
    });
  });

  const itemsTotal = roundMoney(priced.reduce((total, line) => total + line.lineTotal, 0));

  let coupon: OrderQuote["coupon"] = null;
  let discount = 0;
  const code = normalizeCouponCode(params.couponCode ?? "");

  if (code && priced.length > 0) {
    const couponDocs = await firestore.query(
      "coupons",
      [
        { field: "codeNormalized", op: "EQUAL", value: code },
        { field: "isDeleted", op: "EQUAL", value: false },
      ],
      1
    );

    if (couponDocs.length === 0) {
      coupon = { id: "", code, title: "", valid: false, message: "Coupon not found." };
    } else {
      const mapped = mapCouponData(couponDocs[0].id, couponDocs[0].data);
      const result = await evaluateCoupon(
        mapped,
        {
          subtotal: itemsTotal,
          customerId,
          customerUid,
          items: priced.map((line) => ({ id: line.menuItemId, category: line.categoryName, price: line.unitPrice, quantity: line.quantity })),
        },
        serverCouponLookups(firestore)
      );
      discount = result.isValid ? result.discountAmount : 0;
      coupon = { id: mapped.id, code: mapped.codeNormalized, title: mapped.title, valid: result.isValid, message: result.message };
    }
  }

  const subtotal = roundMoney(Math.max(0, itemsTotal - discount));
  const gst = roundMoney(subtotal * GST_RATE);
  const deliveryCharge = 0;

  return {
    lines: priced,
    problems,
    itemsTotal,
    discount: roundMoney(discount),
    subtotal,
    gst,
    deliveryCharge,
    total: roundMoney(subtotal + gst + deliveryCharge),
    coupon,
  };
}

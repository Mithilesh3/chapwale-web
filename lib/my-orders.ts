import { Timestamp, type DocumentData, type QueryDocumentSnapshot } from "firebase/firestore";
import { normalizeOrderStatus, type OrderStatus } from "./order-status";
import { type CustomerOrder, type CustomerOrderItem, type OrderBucket } from "../types/my-order";
import { readStoredPaymentMethod } from "./payment";

const currentStatuses: ReadonlyArray<OrderStatus> = [
  "Pending",
  "Accepted",
  "Preparing",
  "Ready",
  "Out for Delivery",
];

function parseNumber(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function parseDate(value: unknown): Date | null {
  if (value instanceof Timestamp) {
    return value.toDate();
  }

  if (value instanceof Date) {
    return value;
  }

  return null;
}

function parseItems(value: unknown): CustomerOrderItem[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const parsed: CustomerOrderItem[] = [];

  for (const item of value) {
    if (typeof item !== "object" || item === null) {
      continue;
    }

    const candidate = item as Record<string, unknown>;
    const id = typeof candidate.id === "string" ? candidate.id : "";

    if (!id) {
      continue;
    }

    parsed.push({
      id,
      menuItemId: typeof candidate.menuItemId === "string" ? candidate.menuItemId : id,
      name: typeof candidate.name === "string" ? candidate.name : "Item",
      image: typeof candidate.image === "string" ? candidate.image : "",
      categoryId: typeof candidate.categoryId === "string" ? candidate.categoryId : "",
      category: typeof candidate.category === "string" ? candidate.category : "",
      pricingModel: candidate.pricingModel === "half_full" ? "half_full" : "single",
      variantId:
        candidate.variantId === "half" || candidate.variantId === "full" || candidate.variantId === "single"
          ? candidate.variantId
          : "single",
      variantLabel: typeof candidate.variantLabel === "string" ? candidate.variantLabel : "Single",
      unitPrice: parseNumber(candidate.unitPrice ?? candidate.price),
      lineTotal: parseNumber(candidate.lineTotal),
      gstRate: parseNumber(candidate.gstRate),
      price: parseNumber(candidate.price),
      quantity: Math.max(0, parseNumber(candidate.quantity)),
    });
  }

  return parsed;
}

function extractCustomerUid(data: Record<string, unknown>): string {
  if (typeof data.customerUid === "string") {
    return data.customerUid;
  }

  if (typeof data.customer === "object" && data.customer !== null) {
    const nestedUid = (data.customer as Record<string, unknown>).uid;
    if (typeof nestedUid === "string") {
      return nestedUid;
    }
  }

  return "";
}

export function mapCustomerOrder(snapshot: QueryDocumentSnapshot<DocumentData>): CustomerOrder {
  const data = snapshot.data() as Record<string, unknown>;

  return {
    id: snapshot.id,
    orderNumber: typeof data.orderNumber === "string" ? data.orderNumber : snapshot.id,
    customerUid: extractCustomerUid(data),
    customerName: typeof data.customerName === "string" ? data.customerName : "Customer",
    phone: typeof data.phone === "string" ? data.phone : "",
    items: parseItems(data.items),
    subtotal: parseNumber(data.subtotal),
    gst: parseNumber(data.gst),
    deliveryCharge: parseNumber(data.deliveryCharge),
    grandTotal: parseNumber(data.grandTotal),
    paymentMethod: readStoredPaymentMethod(data.paymentMethod),
    paymentStatus: typeof data.paymentStatus === "string" ? data.paymentStatus : "Pending",
    orderStatus: normalizeOrderStatus(data.orderStatus),
    deliveryAddress: typeof data.deliveryAddress === "string" ? data.deliveryAddress : "",
    createdAt: parseDate(data.createdAt),
    updatedAt: parseDate(data.updatedAt),
  };
}

export function sortOrdersNewestFirst(orders: CustomerOrder[]): CustomerOrder[] {
  return [...orders].sort((left, right) => {
    const leftTime = left.createdAt?.getTime() ?? 0;
    const rightTime = right.createdAt?.getTime() ?? 0;
    return rightTime - leftTime;
  });
}

export function getOrderBucket(orderStatus: OrderStatus): OrderBucket {
  return currentStatuses.includes(orderStatus) ? "current" : "previous";
}

export function isPendingOrder(orderStatus: OrderStatus): boolean {
  return orderStatus === "Pending";
}

export function formatOrderDate(value: Date | null): string {
  if (!value) {
    return "Date unavailable";
  }

  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(value);
}

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(value);
}

export function getStatusClass(status: OrderStatus): string {
  if (status === "Pending") {
    return "border-yellow-300/40 bg-yellow-300/15 text-yellow-100";
  }

  if (status === "Accepted") {
    return "border-blue-300/40 bg-blue-300/15 text-blue-100";
  }

  if (status === "Preparing") {
    return "border-orange-300/40 bg-orange-300/15 text-orange-100";
  }

  if (status === "Ready") {
    return "border-purple-300/40 bg-purple-300/15 text-purple-100";
  }

  if (status === "Out for Delivery") {
    return "border-cyan-300/40 bg-cyan-300/15 text-cyan-100";
  }

  if (status === "Delivered") {
    return "border-emerald-300/40 bg-emerald-300/15 text-emerald-100";
  }

  if (status === "Cancelled") {
    return "border-rose-300/40 bg-rose-300/15 text-rose-100";
  }

  return "border-white/20 bg-white/5 text-white/75";
}

export function getMyOrdersErrorMessage(error: unknown): string {
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = String((error as { code: unknown }).code);

    if (code.includes("permission-denied")) {
      return "You do not have permission to access your orders.";
    }

    if (code.includes("network-request-failed") || code.includes("unavailable")) {
      return "Network issue detected. Please check your internet and try again.";
    }
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return "Unable to load your orders right now.";
}

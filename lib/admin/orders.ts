import { Timestamp, type DocumentData, type QueryDocumentSnapshot } from "firebase/firestore";
import { type OrderStatus, normalizeOrderStatus } from "../order-status";
import { readStoredPaymentMethod } from "../payment";

export type LivePaymentStatus = "PENDING" | "PAID" | "FAILED" | "UNKNOWN";
export type LivePaymentMethod = string;

export type LiveOrderItem = {
  id: string;
  menuItemId?: string;
  name: string;
  image?: string;
  categoryId?: string;
  pricingModel?: "single" | "half_full";
  variantId?: "single" | "half" | "full";
  variantLabel?: string;
  unitPrice?: number;
  quantity: number;
  price: number;
};

export type LiveOrder = {
  id: string;
  orderNumber: string;
  customerUid: string;
  customerName: string;
  phone: string;
  orderType: "Delivery" | "Pickup" | "Unknown";
  orderStatus: OrderStatus;
  paymentMethod: LivePaymentMethod;
  paymentStatus: LivePaymentStatus;
  subtotal: number;
  gst: number;
  deliveryCharge: number;
  discount: number;
  grandTotal: number;
  deliveryAddress: string;
  landmark: string;
  deliveryInstructions: string;
  items: LiveOrderItem[];
  transactionId: string | null;
  createdAt: Date | null;
  updatedAt: Date | null;
};

export type OrderFilterStatus = "All" | OrderStatus;
export type PaymentFilter = "all" | "online" | "cod";
export type SortDirection = "newest" | "oldest";

function parseNumber(value: unknown): number {
  const next = Number(value);
  return Number.isFinite(next) ? next : 0;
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

function parsePaymentMethod(value: unknown): LivePaymentMethod {
  return readStoredPaymentMethod(value);
}

function parsePaymentStatus(value: unknown): LivePaymentStatus {
  if (typeof value !== "string") {
    return "UNKNOWN";
  }

  const normalized = value.trim().toUpperCase();

  if (normalized === "PENDING") {
    return "PENDING";
  }

  if (normalized === "PAID") {
    return "PAID";
  }

  if (normalized === "FAILED") {
    return "FAILED";
  }

  return "UNKNOWN";
}

function parseOrderType(value: unknown): "Delivery" | "Pickup" | "Unknown" {
  if (typeof value !== "string") {
    return "Unknown";
  }

  const normalized = value.trim().toLowerCase();

  if (normalized === "delivery") {
    return "Delivery";
  }

  if (normalized === "pickup") {
    return "Pickup";
  }

  return "Unknown";
}

function parseItems(value: unknown): LiveOrderItem[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const parsed: LiveOrderItem[] = [];

  for (const item of value) {
    if (typeof item !== "object" || item === null) {
      continue;
    }

    const candidate = item as Record<string, unknown>;
    const id = typeof candidate.id === "string" ? candidate.id : "";

    if (!id) {
      continue;
    }

    const image =
      typeof candidate.image === "string"
        ? candidate.image
        : typeof candidate.imageUrl === "string"
          ? candidate.imageUrl
          : "";

    parsed.push({
      id,
      menuItemId: typeof candidate.menuItemId === "string" ? candidate.menuItemId : id,
      name: typeof candidate.name === "string" ? candidate.name : "Item",
      ...(image ? { image } : {}),
      categoryId: typeof candidate.categoryId === "string" ? candidate.categoryId : "",
      pricingModel: candidate.pricingModel === "half_full" ? "half_full" : "single",
      variantId:
        candidate.variantId === "half" || candidate.variantId === "full" || candidate.variantId === "single"
          ? candidate.variantId
          : "single",
      variantLabel: typeof candidate.variantLabel === "string" ? candidate.variantLabel : "Single",
      unitPrice: parseNumber(candidate.unitPrice ?? candidate.price),
      quantity: Math.max(0, parseNumber(candidate.quantity)),
      price: parseNumber(candidate.price),
    });
  }

  return parsed;
}

export function mapLiveOrder(snapshot: QueryDocumentSnapshot<DocumentData>): LiveOrder {
  const data = snapshot.data();

  return {
    id: snapshot.id,
    orderNumber: typeof data.orderNumber === "string" ? data.orderNumber : snapshot.id,
    customerUid: typeof data.customerUid === "string" ? data.customerUid : "",
    customerName: typeof data.customerName === "string" ? data.customerName : "Guest",
    phone:
      typeof data.customerPhone === "string"
        ? data.customerPhone
        : typeof data.phone === "string"
          ? data.phone
          : "",
    orderType: parseOrderType(data.orderType),
    orderStatus: normalizeOrderStatus(data.orderStatus),
    paymentMethod: parsePaymentMethod(data.paymentMethod),
    paymentStatus: parsePaymentStatus(data.paymentStatus),
    subtotal: parseNumber(data.subtotal),
    gst: parseNumber(data.tax ?? data.gst),
    deliveryCharge: parseNumber(data.deliveryCharge),
    discount: parseNumber(data.discount ?? data.discountAmount),
    grandTotal: parseNumber(data.total ?? data.grandTotal),
    deliveryAddress: typeof data.deliveryAddress === "string" ? data.deliveryAddress : "",
    landmark: typeof data.landmark === "string" ? data.landmark : "",
    deliveryInstructions: typeof data.deliveryInstructions === "string" ? data.deliveryInstructions : "",
    items: parseItems(data.items),
    transactionId:
      typeof data.razorpayPaymentId === "string"
        ? data.razorpayPaymentId
        : typeof data.paymentId === "string"
          ? data.paymentId
          : null,
    createdAt: parseDate(data.createdAt),
    updatedAt: parseDate(data.updatedAt),
  };
}

export function formatOrderCurrency(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatOrderDateTime(value: Date | null): string {
  if (!value) {
    return "-";
  }

  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(value);
}

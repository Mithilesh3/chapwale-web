import { Timestamp } from "firebase/firestore";
import { normalizeOrderStatus, type OrderStatus } from "./order-status";
import { readStoredPaymentMethod } from "./payment";

export type TrackingStep = {
  key: "placed" | "accepted" | "preparing" | "ready" | "out-for-delivery" | "delivered";
  label: string;
};

export type CustomerTrackedItem = {
  id: string;
  menuItemId?: string;
  name: string;
  variantId?: "single" | "half" | "full";
  variantLabel?: string;
  unitPrice?: number;
  quantity: number;
  price: number;
};

export type CustomerTrackedOrder = {
  id: string;
  orderNumber: string;
  customerName: string;
  phone: string;
  deliveryAddress: string;
  paymentMethod: string;
  paymentStatus: string;
  orderStatus: OrderStatus;
  items: CustomerTrackedItem[];
  subtotal: number;
  gst: number;
  deliveryCharge: number;
  discount: number;
  grandTotal: number;
  createdAt: Date | null;
  updatedAt: Date | null;
};

export const TRACKING_STEPS: ReadonlyArray<TrackingStep> = [
  { key: "placed", label: "Order Placed" },
  { key: "accepted", label: "Accepted" },
  { key: "preparing", label: "Preparing Food" },
  { key: "ready", label: "Ready For Pickup / Ready For Delivery" },
  { key: "out-for-delivery", label: "Out For Delivery" },
  { key: "delivered", label: "Delivered" },
];

function parseNumber(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function parseDate(value: unknown): Date | null {
  if (value instanceof Timestamp) {
    return value.toDate();
  }

  if (value instanceof Date) {
    return value;
  }

  return null;
}

function parseItems(value: unknown): CustomerTrackedItem[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const items: CustomerTrackedItem[] = [];

  for (const item of value) {
    if (typeof item !== "object" || item === null) {
      continue;
    }

    const candidate = item as Record<string, unknown>;
    const id = typeof candidate.id === "string" ? candidate.id : "";

    if (!id) {
      continue;
    }

    items.push({
      id,
      menuItemId: typeof candidate.menuItemId === "string" ? candidate.menuItemId : id,
      name: typeof candidate.name === "string" ? candidate.name : "Item",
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

  return items;
}

export function mapTrackedOrder(orderId: string, data: Record<string, unknown>): CustomerTrackedOrder {
  return {
    id: orderId,
    orderNumber: typeof data.orderNumber === "string" ? data.orderNumber : orderId,
    customerName: typeof data.customerName === "string" ? data.customerName : "Customer",
    phone:
      typeof data.customerPhone === "string"
        ? data.customerPhone
        : typeof data.phone === "string"
          ? data.phone
          : "",
    deliveryAddress: typeof data.deliveryAddress === "string" ? data.deliveryAddress : "",
    paymentMethod: readStoredPaymentMethod(data.paymentMethod),
    paymentStatus: typeof data.paymentStatus === "string" ? data.paymentStatus.toUpperCase() : "PENDING",
    orderStatus: normalizeOrderStatus(data.orderStatus),
    items: parseItems(data.items),
    subtotal: parseNumber(data.subtotal),
    gst: parseNumber(data.tax ?? data.gst),
    deliveryCharge: parseNumber(data.deliveryCharge),
    discount: parseNumber(data.discount ?? data.discountAmount),
    grandTotal: parseNumber(data.total ?? data.grandTotal),
    createdAt: parseDate(data.createdAt),
    updatedAt: parseDate(data.updatedAt),
  };
}

export function normalizePhone(value: string): string {
  return value.replace(/\D/g, "");
}

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatDateTime(value: Date | null): string {
  if (!value) {
    return "-";
  }

  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(value);
}

export function formatTime(value: Date | null): string {
  if (!value) {
    return "Live";
  }

  return new Intl.DateTimeFormat("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(value);
}

export function resolveCurrentStepIndex(orderStatus: OrderStatus): number {
  if (orderStatus === "Pending") {
    return 0;
  }

  if (orderStatus === "Accepted") {
    return 1;
  }

  if (orderStatus === "Preparing") {
    return 2;
  }

  if (orderStatus === "Ready") {
    return 3;
  }

  if (orderStatus === "Out for Delivery") {
    return 4;
  }

  if (orderStatus === "Delivered") {
    return 5;
  }

  return 0;
}

export function customerStatusLabel(orderStatus: OrderStatus): string {
  if (orderStatus === "Pending") {
    return "Order Placed";
  }

  if (orderStatus === "Preparing") {
    return "Preparing Food";
  }

  if (orderStatus === "Ready") {
    return "Ready For Pickup / Ready For Delivery";
  }

  if (orderStatus === "Cancelled") {
    return "Cancelled";
  }

  return orderStatus;
}

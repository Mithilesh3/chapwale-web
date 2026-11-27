import { Timestamp } from "firebase/firestore";
import {
  normalizeCancellationType,
  normalizeFulfilmentType,
  normalizeOrderStatus,
  type CancellationType,
  type FulfilmentType,
  type OrderStatus,
} from "./order-status";
import { readStoredPaymentMethod, readStoredPaymentStatus, type StoredPaymentStatus } from "./payment";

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
  fulfilment: FulfilmentType;
  deliveryAddress: string;
  landmark: string;
  paymentMethod: string;
  paymentStatus: StoredPaymentStatus;
  transactionId: string | null;
  orderStatus: OrderStatus;
  cancellationType: CancellationType | null;
  cancellationReason: string;
  items: CustomerTrackedItem[];
  subtotal: number;
  gst: number;
  deliveryCharge: number;
  discount: number;
  grandTotal: number;
  createdAt: Date | null;
  updatedAt: Date | null;
  /** When each status was first reached, from the admin-written statusHistory. */
  statusTimes: Partial<Record<OrderStatus, Date>>;
};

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

function parseStatusTimes(value: unknown): Partial<Record<OrderStatus, Date>> {
  const times: Partial<Record<OrderStatus, Date>> = {};

  if (!Array.isArray(value)) {
    return times;
  }

  for (const entry of value) {
    if (typeof entry !== "object" || entry === null) {
      continue;
    }

    const candidate = entry as Record<string, unknown>;
    const status = normalizeOrderStatus(candidate.status);
    const time = parseDate(candidate.time);

    if (status === "Unknown" || !time) {
      continue;
    }

    const existing = times[status];
    if (!existing || time < existing) {
      times[status] = time;
    }
  }

  return times;
}

export function mapTrackedOrder(orderId: string, data: Record<string, unknown>): CustomerTrackedOrder {
  const createdAt = parseDate(data.createdAt);
  const statusTimes = parseStatusTimes(data.statusHistory);

  if (createdAt && !statusTimes.Pending) {
    statusTimes.Pending = createdAt;
  }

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
    fulfilment: normalizeFulfilmentType(data.orderType),
    deliveryAddress: typeof data.deliveryAddress === "string" ? data.deliveryAddress : "",
    landmark: typeof data.landmark === "string" ? data.landmark : "",
    paymentMethod: readStoredPaymentMethod(data.paymentMethod),
    paymentStatus: readStoredPaymentStatus(data.paymentStatus),
    transactionId:
      typeof data.razorpayPaymentId === "string" && data.razorpayPaymentId
        ? data.razorpayPaymentId
        : typeof data.paymentId === "string" && data.paymentId
          ? data.paymentId
          : null,
    orderStatus: normalizeOrderStatus(data.orderStatus),
    cancellationType: normalizeCancellationType(data.cancellationType),
    cancellationReason: typeof data.cancellationReason === "string" ? data.cancellationReason : "",
    items: parseItems(data.items),
    subtotal: parseNumber(data.subtotal),
    gst: parseNumber(data.tax ?? data.gst),
    deliveryCharge: parseNumber(data.deliveryCharge),
    discount: parseNumber(data.discount ?? data.discountAmount),
    grandTotal: parseNumber(data.total ?? data.grandTotal),
    createdAt,
    updatedAt: parseDate(data.updatedAt),
    statusTimes,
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
    return "-";
  }

  return new Intl.DateTimeFormat("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(value);
}

/**
 * Estimated ready/arrival time, or null when it should not be shown: the order is finished
 * or cancelled, has no creation time, or the estimate has already passed.
 */
export function getEstimatedTime(
  order: Pick<CustomerTrackedOrder, "createdAt" | "orderStatus">,
  minutes: number,
  now: Date = new Date()
): Date | null {
  if (!order.createdAt || !Number.isFinite(minutes) || minutes <= 0) {
    return null;
  }

  if (order.orderStatus === "Delivered" || order.orderStatus === "Cancelled" || order.orderStatus === "Unknown") {
    return null;
  }

  const estimate = new Date(order.createdAt.getTime() + minutes * 60 * 1000);
  return estimate.getTime() > now.getTime() ? estimate : null;
}

import {
  arrayUnion,
  doc,
  Timestamp,
  serverTimestamp,
  updateDoc,
  type Firestore,
} from "firebase/firestore";
import { canTransitionOrderStatus, normalizeOrderStatus, type OrderStatus } from "../order-status";
import { type LiveOrder, type LivePaymentMethod, type LivePaymentStatus } from "./orders";
import { createNotification } from "../notifications";
import { readStoredPaymentMethod } from "../payment";

export type StatusHistoryEntry = {
  status: OrderStatus;
  time: Date | null;
  updatedBy: string;
};

export type AdminOrderDetails = LiveOrder & {
  customerUid: string;
  statusHistory: StatusHistoryEntry[];
};

function parseNumber(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function parseDate(value: unknown): Date | null {
  if (value && typeof value === "object" && "toDate" in value && typeof (value as { toDate?: unknown }).toDate === "function") {
    return (value as { toDate: () => Date }).toDate();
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

function parseItems(value: unknown): LiveOrder["items"] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item) => {
      if (typeof item !== "object" || item === null) {
        return null;
      }

      const candidate = item as Record<string, unknown>;
      const id = typeof candidate.id === "string" ? candidate.id : "";

      if (!id) {
        return null;
      }

      const image =
        typeof candidate.image === "string"
          ? candidate.image
          : typeof candidate.imageUrl === "string"
            ? candidate.imageUrl
            : null;

      return {
        id,
        name: typeof candidate.name === "string" ? candidate.name : "Item",
        ...(image ? { image } : {}),
        quantity: Math.max(0, parseNumber(candidate.quantity)),
        price: parseNumber(candidate.price),
      } satisfies LiveOrder["items"][number];
    })
    .filter((item): item is LiveOrder["items"][number] => item !== null);
}

function parseHistory(value: unknown): StatusHistoryEntry[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const history: StatusHistoryEntry[] = [];

  for (const entry of value) {
    if (typeof entry !== "object" || entry === null) {
      continue;
    }

    const candidate = entry as Record<string, unknown>;
    const status = normalizeOrderStatus(candidate.status);

    if (status === "Unknown") {
      continue;
    }

    history.push({
      status,
      time: parseDate(candidate.time),
      updatedBy: typeof candidate.updatedBy === "string" ? candidate.updatedBy : "",
    });
  }

  return history.sort((left, right) => (left.time?.getTime() ?? 0) - (right.time?.getTime() ?? 0));
}

export function mapAdminOrderDetails(orderId: string, data: Record<string, unknown>): AdminOrderDetails {
  return {
    id: orderId,
    orderNumber: typeof data.orderNumber === "string" ? data.orderNumber : orderId,
    customerName: typeof data.customerName === "string" ? data.customerName : "Guest",
    customerUid: typeof data.customerUid === "string" ? data.customerUid : "",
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
    statusHistory: parseHistory(data.statusHistory),
  };
}

export function getNextActions(status: OrderStatus): OrderStatus[] {
  if (status === "Pending") {
    return ["Accepted", "Cancelled"];
  }

  if (status === "Accepted") {
    return ["Preparing"];
  }

  if (status === "Preparing") {
    return ["Ready"];
  }

  if (status === "Ready") {
    return ["Out for Delivery"];
  }

  if (status === "Out for Delivery") {
    return ["Delivered"];
  }

  return [];
}

export function statusActionLabel(status: OrderStatus): string {
  if (status === "Accepted") {
    return "Accept";
  }

  if (status === "Out for Delivery") {
    return "Out For Delivery";
  }

  return status;
}

export function statusActionClass(status: OrderStatus): string {
  if (status === "Accepted") {
    return "border-emerald-400/50 bg-emerald-500/20 text-emerald-100 hover:bg-emerald-500/30";
  }

  if (status === "Preparing") {
    return "border-orange-400/50 bg-orange-500/20 text-orange-100 hover:bg-orange-500/30";
  }

  if (status === "Ready") {
    return "border-blue-400/50 bg-blue-500/20 text-blue-100 hover:bg-blue-500/30";
  }

  if (status === "Out for Delivery") {
    return "border-purple-400/50 bg-purple-500/20 text-purple-100 hover:bg-purple-500/30";
  }

  if (status === "Delivered") {
    return "border-emerald-400/50 bg-emerald-500/20 text-emerald-100 hover:bg-emerald-500/30";
  }

  if (status === "Cancelled") {
    return "border-red-400/50 bg-red-500/20 text-red-100 hover:bg-red-500/30";
  }

  return "border-white/20 bg-white/5 text-white hover:border-[#FF6B00]";
}

function statusTitle(status: OrderStatus): string {
  if (status === "Accepted") {
    return "Order Accepted";
  }

  if (status === "Preparing") {
    return "Food is being prepared";
  }

  if (status === "Ready") {
    return "Your order is ready";
  }

  if (status === "Out for Delivery") {
    return "Rider is on the way";
  }

  if (status === "Delivered") {
    return "Order Delivered";
  }

  if (status === "Cancelled") {
    return "Order Cancelled";
  }

  return "Order Update";
}

function statusMessage(status: OrderStatus, orderNumber: string): string {
  if (status === "Accepted") {
    return `Your order ${orderNumber} has been accepted by the restaurant.`;
  }

  if (status === "Preparing") {
    return `Food for order ${orderNumber} is being prepared.`;
  }

  if (status === "Ready") {
    return `Your order ${orderNumber} is ready.`;
  }

  if (status === "Out for Delivery") {
    return `Rider is on the way with order ${orderNumber}.`;
  }

  if (status === "Delivered") {
    return `Your order ${orderNumber} has been delivered.`;
  }

  if (status === "Cancelled") {
    return `Your order ${orderNumber} has been cancelled.`;
  }

  return `Your order ${orderNumber} status was updated.`;
}

export async function updateOrderLifecycleStatus(params: {
  firestore: Firestore;
  orderId: string;
  orderNumber: string;
  customerUid: string;
  adminUid: string;
  currentStatus: OrderStatus;
  nextStatus: OrderStatus;
  paymentMethod: string;
  paymentStatus: LivePaymentStatus;
}): Promise<void> {
  const {
    firestore,
    orderId,
    orderNumber,
    customerUid,
    adminUid,
    currentStatus,
    nextStatus,
    paymentMethod,
    paymentStatus,
  } = params;

  if (!canTransitionOrderStatus(currentStatus, nextStatus)) {
    throw new Error(`Invalid transition from ${currentStatus} to ${nextStatus}.`);
  }

  const orderRef = doc(firestore, "orders", orderId);

  const normalizedPaymentMethod = readStoredPaymentMethod(paymentMethod).toUpperCase();

  if (nextStatus === "Delivered" && normalizedPaymentMethod === "ONLINE" && paymentStatus !== "PAID") {
    throw new Error("Online orders must be paid before marking as Delivered.");
  }

  const orderUpdate: Record<string, unknown> = {
    orderStatus: nextStatus,
    updatedAt: serverTimestamp(),
    statusHistory: arrayUnion({
      status: nextStatus,
      time: Timestamp.now(),
      updatedBy: adminUid,
    }),
  };

  if (nextStatus === "Delivered" && normalizedPaymentMethod === "COD" && paymentStatus === "PENDING") {
    orderUpdate.paymentStatus = "PAID";
    orderUpdate.paidAt = serverTimestamp();
  }

  await updateDoc(orderRef, orderUpdate);

  if (
    customerUid &&
    (nextStatus === "Accepted" ||
      nextStatus === "Preparing" ||
      nextStatus === "Ready" ||
      nextStatus === "Out for Delivery" ||
      nextStatus === "Delivered" ||
      nextStatus === "Cancelled")
  ) {
    await createNotification(firestore, {
      customerUid,
      orderNumber,
      orderId,
      type: "order_status",
      title: statusTitle(nextStatus),
      message: statusMessage(nextStatus, orderNumber),
      status: nextStatus,
    });
  }
}

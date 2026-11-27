import { Timestamp, type DocumentData, type QueryDocumentSnapshot } from "firebase/firestore";
import { normalizeOrderStatus } from "../order-status";
import { readStoredPaymentMethod, readStoredPaymentStatus } from "../payment";

export type DashboardOrderStatus =
  | "Pending"
  | "Preparing"
  | "Delivered"
  | "Cancelled"
  | "Accepted"
  | "Ready"
  | "Out for Delivery"
  | "Unknown";

export type DashboardPaymentStatus = "PENDING" | "PAID" | "FAILED" | "Unknown";
export type DashboardPaymentMethod = "ONLINE" | "COD" | "Unknown";

export type DashboardOrder = {
  id: string;
  orderNumber: string;
  customerName: string;
  phone: string;
  amount: number;
  paymentMethod: DashboardPaymentMethod;
  paymentStatus: DashboardPaymentStatus;
  orderStatus: DashboardOrderStatus;
  createdAt: Date | null;
};

export type DashboardStats = {
  todaysOrders: number;
  pendingOrders: number;
  acceptedOrders: number;
  preparingOrders: number;
  readyOrders: number;
  outForDeliveryOrders: number;
  deliveredOrders: number;
  cancelledOrders: number;
  todaysRevenue: number;
  onlinePayments: number;
  cashOnDelivery: number;
  /** Active or delivered COD orders whose cash has not been recorded as collected. */
  codCashDue: number;
  /** Orders still in progress (placed, accepted, preparing, ready, out for delivery). */
  activeOrders: number;
  /** Orders delivered / picked up that were placed today. */
  completedToday: number;
  /** Value of today's orders, excluding cancelled ones. */
  todaysSales: number;
};

export const initialDashboardStats: DashboardStats = {
  todaysOrders: 0,
  pendingOrders: 0,
  acceptedOrders: 0,
  preparingOrders: 0,
  readyOrders: 0,
  outForDeliveryOrders: 0,
  deliveredOrders: 0,
  cancelledOrders: 0,
  todaysRevenue: 0,
  onlinePayments: 0,
  cashOnDelivery: 0,
  codCashDue: 0,
  activeOrders: 0,
  completedToday: 0,
  todaysSales: 0,
};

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

function parseOrderStatus(value: unknown): DashboardOrderStatus {
  return normalizeOrderStatus(value);
}

function parsePaymentStatus(value: unknown): DashboardPaymentStatus {
  const status = readStoredPaymentStatus(value);
  return status === "UNKNOWN" ? "Unknown" : status;
}

function parsePaymentMethod(value: unknown): DashboardPaymentMethod {
  const method = readStoredPaymentMethod(value);
  return method === "ONLINE" || method === "COD" ? method : "Unknown";
}

function isSameDay(value: Date, reference: Date): boolean {
  return (
    value.getFullYear() === reference.getFullYear() &&
    value.getMonth() === reference.getMonth() &&
    value.getDate() === reference.getDate()
  );
}

export function mapDashboardOrder(snapshot: QueryDocumentSnapshot<DocumentData>): DashboardOrder {
  const data = snapshot.data();

  return {
    id: snapshot.id,
    orderNumber: typeof data.orderNumber === "string" ? data.orderNumber : snapshot.id,
    customerName: typeof data.customerName === "string" ? data.customerName : "Guest",
    phone:
      typeof data.customerPhone === "string"
        ? data.customerPhone
        : typeof data.phone === "string"
          ? data.phone
          : "",
    amount: parseNumber(data.total ?? data.grandTotal),
    paymentMethod: parsePaymentMethod(data.paymentMethod),
    paymentStatus: parsePaymentStatus(data.paymentStatus),
    orderStatus: parseOrderStatus(data.orderStatus),
    createdAt: parseDate(data.createdAt),
  };
}

export function deriveDashboardStats(orders: DashboardOrder[]): DashboardStats {
  const now = new Date();

  return orders.reduce<DashboardStats>((stats, order) => {
    if (order.orderStatus === "Pending") {
      stats.pendingOrders += 1;
    }

    if (order.orderStatus === "Accepted") {
      stats.acceptedOrders += 1;
    }

    if (order.orderStatus === "Preparing") {
      stats.preparingOrders += 1;
    }

    if (order.orderStatus === "Ready") {
      stats.readyOrders += 1;
    }

    if (order.orderStatus === "Out for Delivery") {
      stats.outForDeliveryOrders += 1;
    }

    if (order.orderStatus === "Delivered") {
      stats.deliveredOrders += 1;
    }

    if (order.orderStatus === "Cancelled") {
      stats.cancelledOrders += 1;
    }

    if (order.paymentMethod === "ONLINE") {
      stats.onlinePayments += 1;
    }

    if (order.paymentMethod === "COD") {
      stats.cashOnDelivery += 1;

      if (order.paymentStatus !== "PAID" && order.orderStatus !== "Cancelled") {
        stats.codCashDue += 1;
      }
    }

    if (["Pending", "Accepted", "Preparing", "Ready", "Out for Delivery"].includes(order.orderStatus)) {
      stats.activeOrders += 1;
    }

    if (order.createdAt && isSameDay(order.createdAt, now)) {
      stats.todaysOrders += 1;
      if (order.orderStatus === "Delivered") {
        stats.completedToday += 1;
      }
      if (order.orderStatus !== "Cancelled") {
        stats.todaysSales += order.amount;
      }
      if (order.paymentStatus === "PAID") {
        stats.todaysRevenue += order.amount;
      }
    }

    return stats;
  }, { ...initialDashboardStats });
}

export function formatDashboardCurrency(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatDashboardDate(value: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(value);
}

export function formatOrderTime(value: Date | null): string {
  if (!value) {
    return "-";
  }

  return new Intl.DateTimeFormat("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(value);
}

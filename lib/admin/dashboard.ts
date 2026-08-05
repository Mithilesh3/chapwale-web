import { Timestamp, type DocumentData, type QueryDocumentSnapshot } from "firebase/firestore";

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
  preparingOrders: number;
  deliveredOrders: number;
  cancelledOrders: number;
  todaysRevenue: number;
  onlinePayments: number;
  cashOnDelivery: number;
};

export const initialDashboardStats: DashboardStats = {
  todaysOrders: 0,
  pendingOrders: 0,
  preparingOrders: 0,
  deliveredOrders: 0,
  cancelledOrders: 0,
  todaysRevenue: 0,
  onlinePayments: 0,
  cashOnDelivery: 0,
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
  if (typeof value !== "string") {
    return "Unknown";
  }

  const normalized = value.trim().toLowerCase();

  if (normalized === "pending") {
    return "Pending";
  }

  if (normalized === "preparing") {
    return "Preparing";
  }

  if (normalized === "delivered") {
    return "Delivered";
  }

  if (normalized === "cancelled" || normalized === "canceled") {
    return "Cancelled";
  }

  if (normalized === "accepted") {
    return "Accepted";
  }

  if (normalized === "ready") {
    return "Ready";
  }

  if (normalized === "out for delivery") {
    return "Out for Delivery";
  }

  return "Unknown";
}

function parsePaymentStatus(value: unknown): DashboardPaymentStatus {
  if (typeof value !== "string") {
    return "Unknown";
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

  return "Unknown";
}

function parsePaymentMethod(value: unknown): DashboardPaymentMethod {
  if (typeof value !== "string") {
    return "Unknown";
  }

  const normalized = value.trim().toUpperCase();

  if (normalized === "ONLINE" || normalized === "UPI" || normalized === "RAZORPAY") {
    return "ONLINE";
  }

  if (normalized === "COD" || normalized === "CASH") {
    return "COD";
  }

  return "Unknown";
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

    if (order.orderStatus === "Preparing") {
      stats.preparingOrders += 1;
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
    }

    if (order.createdAt && isSameDay(order.createdAt, now)) {
      stats.todaysOrders += 1;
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

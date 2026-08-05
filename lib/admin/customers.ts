export type CustomerListFilter = "all" | "active" | "active-orders" | "vip";

export type CustomerSort = "recent-activity" | "highest-spent" | "most-orders" | "name-asc";

export type CustomerOrderStatus =
  | "Pending"
  | "Accepted"
  | "Preparing"
  | "Ready"
  | "Out for Delivery"
  | "Delivered"
  | "Cancelled"
  | "Unknown";

export type CustomerOrderSummary = {
  orderId: string;
  orderNumber: string;
  grandTotal: number;
  createdAt: Date | null;
  orderStatus: CustomerOrderStatus;
  paymentStatus: string;
};

export type CustomerAddressRecord = {
  id: string;
  label: "Home" | "Work" | "Other";
  fullAddress: string;
  landmark: string;
  isDefault: boolean;
};

export type CustomerBlockedSnapshot = {
  blocked: boolean;
  blockedReason: string;
  blockedAt: Date | null;
  blockedBy: string;
};

export type AdminCustomer = {
  uid: string;
  name: string;
  phone: string;
  email: string;
  createdAt: Date | null;
  lastLogin: Date | null;
  blocked: boolean;
  blockedReason: string;
  blockedAt: Date | null;
  blockedBy: string;
  notes: string;
};

export type CustomerOrderSource = {
  id: string;
  customerUid: string;
  orderNumber: string;
  customerName: string;
  phone: string;
  grandTotal: number;
  createdAt: Date | null;
  orderStatus: string;
  paymentStatus: string;
};

export type CustomerSummary = {
  id: string;
  uid: string;
  name: string;
  phone: string;
  email: string;
  createdAt: Date | null;
  lastLogin: Date | null;
  blocked: boolean;
  blockedReason: string;
  blockedAt: Date | null;
  blockedBy: string;
  notes: string;
  lifetimeOrders: number;
  lifetimeSpent: number;
  averageOrderValue: number;
  completedOrders: number;
  cancelledOrders: number;
  activeOrdersCount: number;
  lastOrderDate: Date | null;
  currentActiveOrder: CustomerOrderSummary | null;
  orders: CustomerOrderSummary[];
};

export type CustomerDashboardStats = {
  totalCustomers: number;
  activeCustomers: number;
  blockedCustomers: number;
  vipCustomers: number;
  customersWithActiveOrders: number;
};

export type CustomerMetrics = {
  totalOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  activeOrders: number;
  totalSpent: number;
  averageOrderValue: number;
};

export const ACTIVE_ORDER_STATUSES: ReadonlyArray<CustomerOrderStatus> = [
  "Pending",
  "Accepted",
  "Preparing",
  "Ready",
  "Out for Delivery",
];

export const DEFAULT_VIP_THRESHOLD = 10000;

export function toLower(value: string): string {
  return value.trim().toLowerCase();
}

function toStatus(value: string): CustomerOrderStatus {
  if (value === "Pending") {
    return "Pending";
  }

  if (value === "Accepted") {
    return "Accepted";
  }

  if (value === "Preparing") {
    return "Preparing";
  }

  if (value === "Ready") {
    return "Ready";
  }

  if (value === "Out for Delivery") {
    return "Out for Delivery";
  }

  if (value === "Delivered") {
    return "Delivered";
  }

  if (value === "Cancelled") {
    return "Cancelled";
  }

  return "Unknown";
}

function parseDate(value: unknown): Date | null {
  if (value instanceof Date) {
    return value;
  }

  if (typeof value === "string" || typeof value === "number") {
    const next = new Date(value);
    return Number.isNaN(next.getTime()) ? null : next;
  }

  if (typeof value === "object" && value !== null && "toDate" in value) {
    try {
      const converted = (value as { toDate: () => Date }).toDate();
      return converted instanceof Date ? converted : null;
    } catch {
      return null;
    }
  }

  return null;
}

function orderSummary(order: CustomerOrderSource): CustomerOrderSummary {
  return {
    orderId: order.id,
    orderNumber: order.orderNumber,
    grandTotal: Number.isFinite(order.grandTotal) ? order.grandTotal : 0,
    createdAt: order.createdAt,
    orderStatus: toStatus(order.orderStatus),
    paymentStatus: order.paymentStatus || "Unknown",
  };
}

function sortByDateDesc<T extends { createdAt: Date | null }>(rows: T[]): T[] {
  return [...rows].sort((a, b) => {
    const aTime = a.createdAt?.getTime() ?? 0;
    const bTime = b.createdAt?.getTime() ?? 0;
    return bTime - aTime;
  });
}

function hasActiveStatus(status: CustomerOrderStatus): boolean {
  return ACTIVE_ORDER_STATUSES.includes(status);
}

export function extractBlockedSnapshot(data: Record<string, unknown>): CustomerBlockedSnapshot {
  const blocked = data.blocked === true || data.isBlocked === true;

  return {
    blocked,
    blockedReason: typeof data.blockedReason === "string" ? data.blockedReason : "",
    blockedAt: parseDate(data.blockedAt),
    blockedBy: typeof data.blockedBy === "string" ? data.blockedBy : "",
  };
}

export function extractNotes(data: Record<string, unknown>): string {
  if (typeof data.notes === "string") {
    return data.notes;
  }

  if (typeof data.internalNotes === "string") {
    return data.internalNotes;
  }

  return "";
}

export function extractActiveOrder(orders: CustomerOrderSummary[]): CustomerOrderSummary | null {
  const active = sortByDateDesc(orders).find((order) => hasActiveStatus(order.orderStatus));
  return active ?? null;
}

export function buildCustomerList(
  customers: AdminCustomer[],
  orders: CustomerOrderSource[],
  sort: CustomerSort = "recent-activity"
): CustomerSummary[] {
  const ordersByCustomer = new Map<string, CustomerOrderSummary[]>();

  for (const order of orders) {
    if (!order.customerUid) {
      continue;
    }

    const list = ordersByCustomer.get(order.customerUid) ?? [];
    list.push(orderSummary(order));
    ordersByCustomer.set(order.customerUid, list);
  }

  const merged = customers.map((customer) => {
    const customerOrders = sortByDateDesc(ordersByCustomer.get(customer.uid) ?? []);
    const lifetimeOrders = customerOrders.length;
    const lifetimeSpent = customerOrders.reduce((sum, order) => sum + order.grandTotal, 0);
    const activeOrdersCount = customerOrders.filter((order) => hasActiveStatus(order.orderStatus)).length;
    const completedOrders = customerOrders.filter((order) => order.orderStatus === "Delivered").length;
    const cancelledOrders = customerOrders.filter((order) => order.orderStatus === "Cancelled").length;

    return {
      id: customer.uid,
      uid: customer.uid,
      name: customer.name,
      phone: customer.phone,
      email: customer.email,
      createdAt: customer.createdAt,
      lastLogin: customer.lastLogin,
      blocked: customer.blocked,
      blockedReason: customer.blockedReason,
      blockedAt: customer.blockedAt,
      blockedBy: customer.blockedBy,
      notes: customer.notes,
      lifetimeOrders,
      lifetimeSpent,
      averageOrderValue: lifetimeOrders > 0 ? lifetimeSpent / lifetimeOrders : 0,
      completedOrders,
      cancelledOrders,
      activeOrdersCount,
      lastOrderDate: customerOrders[0]?.createdAt ?? null,
      currentActiveOrder: extractActiveOrder(customerOrders),
      orders: customerOrders,
    } satisfies CustomerSummary;
  });

  return sortCustomers(merged, sort);
}

export function sortCustomers(customers: CustomerSummary[], sort: CustomerSort): CustomerSummary[] {
  const list = [...customers];

  if (sort === "highest-spent") {
    list.sort((a, b) => b.lifetimeSpent - a.lifetimeSpent);
    return list;
  }

  if (sort === "most-orders") {
    list.sort((a, b) => b.lifetimeOrders - a.lifetimeOrders);
    return list;
  }

  if (sort === "name-asc") {
    list.sort((a, b) => a.name.localeCompare(b.name));
    return list;
  }

  list.sort((a, b) => {
    const aTime = a.lastOrderDate?.getTime() ?? a.lastLogin?.getTime() ?? 0;
    const bTime = b.lastOrderDate?.getTime() ?? b.lastLogin?.getTime() ?? 0;
    return bTime - aTime;
  });

  return list;
}

export function deriveCustomerStats(customers: CustomerSummary[], vipThreshold: number): CustomerDashboardStats {
  return {
    totalCustomers: customers.length,
    activeCustomers: customers.filter((customer) => !customer.blocked).length,
    blockedCustomers: customers.filter((customer) => customer.blocked).length,
    vipCustomers: customers.filter((customer) => customer.lifetimeSpent >= vipThreshold).length,
    customersWithActiveOrders: customers.filter((customer) => customer.activeOrdersCount > 0).length,
  };
}

export function buildCustomerMetrics(orders: CustomerOrderSummary[]): CustomerMetrics {
  const totalOrders = orders.length;
  const totalSpent = orders.reduce((sum, order) => sum + order.grandTotal, 0);
  const completedOrders = orders.filter((order) => order.orderStatus === "Delivered").length;
  const cancelledOrders = orders.filter((order) => order.orderStatus === "Cancelled").length;
  const activeOrders = orders.filter((order) => hasActiveStatus(order.orderStatus)).length;

  return {
    totalOrders,
    completedOrders,
    cancelledOrders,
    activeOrders,
    totalSpent,
    averageOrderValue: totalOrders > 0 ? totalSpent / totalOrders : 0,
  };
}

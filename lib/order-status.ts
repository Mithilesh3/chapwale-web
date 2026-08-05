export const ORDER_STATUSES = [
  "Pending",
  "Accepted",
  "Preparing",
  "Ready",
  "Out for Delivery",
  "Delivered",
  "Cancelled",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number] | "Unknown";
export type OrderStatusFilter = "All" | (typeof ORDER_STATUSES)[number];

const transitions: Record<OrderStatus, readonly OrderStatus[]> = {
  Pending: ["Pending", "Accepted", "Cancelled"],
  Accepted: ["Accepted", "Preparing", "Cancelled"],
  Preparing: ["Preparing", "Ready", "Cancelled"],
  Ready: ["Ready", "Out for Delivery", "Cancelled"],
  "Out for Delivery": ["Out for Delivery", "Delivered", "Cancelled"],
  Delivered: ["Delivered"],
  Cancelled: ["Cancelled"],
  Unknown: ORDER_STATUSES,
};

export function normalizeOrderStatus(value: unknown): OrderStatus {
  if (typeof value !== "string") {
    return "Unknown";
  }

  const normalized = value.trim().toLowerCase();

  if (normalized === "pending") {
    return "Pending";
  }

  if (normalized === "accepted") {
    return "Accepted";
  }

  if (normalized === "preparing") {
    return "Preparing";
  }

  if (normalized === "ready") {
    return "Ready";
  }

  if (normalized === "out for delivery") {
    return "Out for Delivery";
  }

  if (normalized === "delivered") {
    return "Delivered";
  }

  if (normalized === "cancelled" || normalized === "canceled") {
    return "Cancelled";
  }

  return "Unknown";
}

export function canTransitionOrderStatus(from: OrderStatus, to: OrderStatus): boolean {
  const allowed = transitions[from] ?? [];
  return allowed.includes(to);
}

export function getAllowedOrderStatuses(current: OrderStatus): readonly OrderStatus[] {
  return transitions[current] ?? ORDER_STATUSES;
}

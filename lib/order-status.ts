// Single source of truth for order statuses.
//
// Stored values (Firestore `orderStatus`) are kept exactly as before so existing orders,
// security rules and the customer cancel flow keep working. A rejected order is stored as
// "Cancelled" with `cancellationType: "rejected"` instead of a new status value.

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
export type FulfilmentType = "delivery" | "pickup";
export type CancellationType = "rejected" | "cancelled";

export function normalizeOrderStatus(value: unknown): OrderStatus {
  if (typeof value !== "string") {
    return "Unknown";
  }

  const normalized = value.trim().toLowerCase().replace(/[_-]+/g, " ");

  if (normalized === "pending" || normalized === "placed" || normalized === "new") {
    return "Pending";
  }

  if (normalized === "accepted" || normalized === "confirmed") {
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

  if (normalized === "delivered" || normalized === "completed" || normalized === "picked up") {
    return "Delivered";
  }

  if (normalized === "cancelled" || normalized === "canceled" || normalized === "rejected") {
    return "Cancelled";
  }

  return "Unknown";
}

/** Orders without an orderType were all created by the delivery-only checkout. */
export function normalizeFulfilmentType(value: unknown): FulfilmentType {
  return typeof value === "string" && value.trim().toLowerCase() === "pickup" ? "pickup" : "delivery";
}

export function normalizeCancellationType(value: unknown): CancellationType | null {
  if (value === "rejected" || value === "cancelled") {
    return value;
  }

  return null;
}

export function isActiveOrderStatus(status: OrderStatus): boolean {
  return status !== "Delivered" && status !== "Cancelled" && status !== "Unknown";
}

const FORWARD_STEPS: Record<FulfilmentType, readonly OrderStatus[]> = {
  delivery: ["Pending", "Accepted", "Preparing", "Ready", "Out for Delivery", "Delivered"],
  pickup: ["Pending", "Accepted", "Preparing", "Ready", "Delivered"],
};

/** The next forward step for an order, or null when it is finished. */
export function getNextOrderStatus(current: OrderStatus, type: FulfilmentType = "delivery"): OrderStatus | null {
  const steps = FORWARD_STEPS[type];
  const index = steps.indexOf(current);

  if (index < 0 || index >= steps.length - 1) {
    return null;
  }

  return steps[index + 1];
}

/**
 * Statuses an admin may move to from `current`: forward one step, or cancel while active.
 * "Preparing" is optional, so an accepted order may also go straight to "Ready".
 */
export function getAllowedOrderStatuses(current: OrderStatus, type: FulfilmentType = "delivery"): readonly OrderStatus[] {
  if (current === "Unknown") {
    return ORDER_STATUSES;
  }

  const next = getNextOrderStatus(current, type);
  const allowed: OrderStatus[] = [current];

  if (next) {
    allowed.push(next);
  }

  if (current === "Accepted") {
    allowed.push("Ready");
  }

  if (isActiveOrderStatus(current)) {
    allowed.push("Cancelled");
  }

  return allowed;
}

export function canTransitionOrderStatus(
  from: OrderStatus,
  to: OrderStatus,
  type: FulfilmentType = "delivery"
): boolean {
  return getAllowedOrderStatuses(from, type).includes(to);
}

/** Short admin-facing label. "Pending" orders are new orders waiting to be accepted. */
export function adminStatusLabel(status: OrderStatus, type: FulfilmentType = "delivery"): string {
  if (status === "Pending") {
    return "Order Placed";
  }

  if (status === "Delivered" && type === "pickup") {
    return "Picked Up";
  }

  return status;
}

/** Button label for moving an order to `next`. */
export function adminActionLabel(next: OrderStatus, type: FulfilmentType = "delivery"): string {
  if (next === "Accepted") {
    return "Accept Order";
  }

  if (next === "Preparing") {
    return "Start Preparing";
  }

  if (next === "Ready") {
    return type === "pickup" ? "Mark Ready for Pickup" : "Mark Ready";
  }

  if (next === "Out for Delivery") {
    return "Send Out for Delivery";
  }

  if (next === "Delivered") {
    return type === "pickup" ? "Mark Picked Up" : "Mark Delivered";
  }

  if (next === "Cancelled") {
    return "Cancel Order";
  }

  return next;
}

// ---- Customer-facing progress ------------------------------------------------------------

export type ProgressMilestone = {
  key: "accepted" | "done";
  label: string;
  /** Internal statuses that count as having reached this customer stage. */
  statuses: readonly OrderStatus[];
};

/**
 * The customer timeline has just two stages: Accepted -> Delivered (pickup: Accepted ->
 * Picked Up). Kitchen and rider steps (Preparing, Ready, Out for Delivery) all count as
 * "Accepted"; while the rider is on the way the live map is shown instead of a timeline step.
 * A pending order (not accepted yet) has not reached any stage.
 */
export function getProgressMilestones(type: FulfilmentType): ProgressMilestone[] {
  return [
    { key: "accepted", label: "Accepted", statuses: ["Accepted", "Preparing", "Ready", "Out for Delivery"] },
    { key: "done", label: type === "pickup" ? "Picked Up" : "Delivered", statuses: ["Delivered"] },
  ];
}

/** Index of the stage the order has reached, or -1 (pending, cancelled or unknown). */
export function getProgressIndex(status: OrderStatus, milestones: readonly ProgressMilestone[]): number {
  return milestones.findIndex((milestone) => milestone.statuses.includes(status));
}

/** When a stage was reached: the earliest recorded time of any of its statuses. */
export function getMilestoneTime(milestone: ProgressMilestone, statusTimes: Partial<Record<OrderStatus, Date>>): Date | null {
  const times = milestone.statuses.map((status) => statusTimes[status]).filter((time): time is Date => time instanceof Date);
  return times.length > 0 ? new Date(Math.min(...times.map((time) => time.getTime()))) : null;
}

/** One-line headline the customer reads first. */
export function customerStatusHeadline(
  status: OrderStatus,
  type: FulfilmentType,
  cancellationType: CancellationType | null = null
): string {
  switch (status) {
    case "Pending":
      return "Waiting for the restaurant to accept your order";
    case "Accepted":
    case "Preparing":
      return "Order accepted — your food is being prepared";
    case "Ready":
      return type === "pickup" ? "Your order is ready for pickup" : "Order accepted — your food is being prepared";
    case "Out for Delivery":
      return "Your order is on the way";
    case "Delivered":
      return type === "pickup" ? "Picked up — enjoy your meal!" : "Delivered — enjoy your meal!";
    case "Cancelled":
      return cancellationType === "rejected"
        ? "Sorry, the restaurant could not accept this order"
        : "This order was cancelled";
    default:
      return "Order status is being updated";
  }
}

/** Short customer status label (badges, lists). */
export function customerStatusLabel(status: OrderStatus, type: FulfilmentType = "delivery"): string {
  switch (status) {
    case "Pending":
      return "Awaiting Confirmation";
    case "Accepted":
    case "Preparing":
      return "Order Accepted";
    case "Ready":
      return type === "pickup" ? "Ready for Pickup" : "Order Accepted";
    case "Delivered":
      return type === "pickup" ? "Picked Up" : "Delivered";
    case "Unknown":
      return "Updating";
    default:
      return status;
  }
}

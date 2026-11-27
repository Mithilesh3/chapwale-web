// Shared order-workflow rules used by the admin panel (to enable/disable buttons), the server
// (authoritative checks) and the Delivery Boy Portal. Pure functions only: no Firebase imports.
//
// Minimum-click delivery flow:
//   Pending --Accept--> Accepted --(optional: Start Preparing / Mark Ready)-->
//   "Mark Ready & Dispatch" (server, needs an assigned rider) --> Out for Delivery
//   --rider "Delivered" (server; COD cash confirmation)--> Delivered

import type { FulfilmentType, OrderStatus } from "./order-status";
import { readStoredPaymentMethod } from "./payment";

/** Statuses from which an order may be dispatched to its rider. */
export const DISPATCHABLE_STATUSES: readonly OrderStatus[] = ["Accepted", "Preparing", "Ready"];

/**
 * Statuses in which an assigned order shows in the rider's portal: from the moment the
 * restaurant accepts it (so the rider can accept the assignment early) until it is delivered.
 */
export const RIDER_ACTIVE_STATUSES: readonly OrderStatus[] = ["Accepted", "Preparing", "Ready", "Out for Delivery"];

/** Statuses from which the rider may pick up and start the delivery (after accepting it). */
export const RIDER_STARTABLE_STATUSES: readonly OrderStatus[] = ["Accepted", "Preparing", "Ready", "Out for Delivery"];

/** Stored `deliveryStatus` values (existing field on orders). */
export const DELIVERY_STATUS = {
  assigned: "ASSIGNED",
  accepted: "ACCEPTED",
  rejected: "REJECTED",
  outForDelivery: "OUT_FOR_DELIVERY",
  delivered: "DELIVERED",
} as const;

export type RiderAssignmentState = "unassigned" | "awaiting" | "accepted" | "rejected" | "out" | "delivered";

/** Where the delivery partner hand-off stands, from the order's existing fields. */
export function riderAssignmentState(order: { orderStatus: OrderStatus; assignedRiderUid: string | null | undefined; deliveryStatus: unknown }): RiderAssignmentState {
  if (order.orderStatus === "Delivered") {
    return "delivered";
  }
  if (order.orderStatus === "Out for Delivery") {
    return "out";
  }
  const hasRider = typeof order.assignedRiderUid === "string" && order.assignedRiderUid.trim() !== "";
  if (!hasRider) {
    return order.deliveryStatus === DELIVERY_STATUS.rejected ? "rejected" : "unassigned";
  }
  return order.deliveryStatus === DELIVERY_STATUS.accepted ? "accepted" : "awaiting";
}

export type DispatchBlockCode = "pickup" | "closed" | "not-accepted" | "unknown-status" | "payment" | "no-rider";

export type DispatchPlan =
  | { ok: true; alreadyDispatched: boolean; steps: OrderStatus[] }
  | { ok: false; code: DispatchBlockCode; reason: string };

export type DispatchInput = {
  orderStatus: OrderStatus;
  fulfilment: FulfilmentType;
  assignedRiderUid: string | null | undefined;
  paymentMethod: unknown;
  paymentStatus: unknown;
};

/**
 * Decides whether an order can be dispatched and which statuses are recorded. Only steps that
 * really happen are returned: an order dispatched straight from "Accepted" records "Ready" and
 * "Out for Delivery" (it was packed and handed over) but never a "Preparing" entry.
 */
export function planDispatch(input: DispatchInput): DispatchPlan {
  const { orderStatus, fulfilment } = input;

  if (fulfilment !== "delivery") {
    return { ok: false, code: "pickup", reason: "Pickup orders are collected by the customer, not dispatched." };
  }

  if (orderStatus === "Out for Delivery") {
    return { ok: true, alreadyDispatched: true, steps: [] };
  }

  if (orderStatus === "Delivered" || orderStatus === "Cancelled") {
    return { ok: false, code: "closed", reason: "This order is already closed." };
  }

  if (orderStatus === "Pending") {
    return { ok: false, code: "not-accepted", reason: "Accept the order before dispatching it." };
  }

  if (!DISPATCHABLE_STATUSES.includes(orderStatus)) {
    return { ok: false, code: "unknown-status", reason: "This order has an unrecognised status. Check it before dispatching." };
  }

  if (readStoredPaymentMethod(input.paymentMethod) === "ONLINE" && input.paymentStatus !== "PAID") {
    return {
      ok: false,
      code: "payment",
      reason: "Online payment is not verified for this order, so it cannot be dispatched.",
    };
  }

  if (typeof input.assignedRiderUid !== "string" || input.assignedRiderUid.trim() === "") {
    return { ok: false, code: "no-rider", reason: "Assign a delivery partner before dispatching this order." };
  }

  return {
    ok: true,
    alreadyDispatched: false,
    steps: orderStatus === "Ready" ? ["Out for Delivery"] : ["Ready", "Out for Delivery"],
  };
}

/** Admin button label for the dispatch action. */
export function dispatchActionLabel(orderStatus: OrderStatus): string {
  return orderStatus === "Ready" ? "Send Out for Delivery" : "Mark Ready & Dispatch";
}

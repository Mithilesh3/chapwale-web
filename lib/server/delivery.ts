import "server-only";
import crypto from "node:crypto";
import { normalizeFulfilmentType, normalizeOrderStatus } from "../order-status";
import { DELIVERY_STATUS, RIDER_ACTIVE_STATUSES, RIDER_STARTABLE_STATUSES, riderAssignmentState, type RiderAssignmentState } from "../order-workflow";
import { readStoredPaymentMethod, readStoredPaymentStatus } from "../payment";
import { SERVER_TIMESTAMP, verifyCustomerIdToken, type ServerFirestore } from "./firestore-admin";

// Delivery Boy Portal (server side). Reuses the existing data model:
//  - deliveryBoys/{uid}: { name, phone, email, role: "delivery_boy", active }
//  - orders: assignedDeliveryBoyUid/Name/Phone/Email, deliveryStatus
//    ("ASSIGNED" | "ACCEPTED" | "REJECTED" | "OUT_FOR_DELIVERY" | "DELIVERED"),
//    deliveryAssignedAt / deliveryAcceptedAt / deliveryPickedUpAt / deliveryOutForDeliveryAt /
//    deliveryDeliveredAt, statusHistory.
// Every order and payment change is made here, never from the browser.

export class DeliveryAuthError extends Error {}
export class DeliveryRuleError extends Error {}

export type DeliveryBoy = { uid: string; name: string; phone: string; email: string };

export async function requireDeliveryBoy(request: Request, firestore: ServerFirestore): Promise<DeliveryBoy> {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  const account = token ? await verifyCustomerIdToken(token) : null;

  if (!account) {
    throw new DeliveryAuthError("Please sign in again.");
  }

  const profile = await firestore.getDoc(`deliveryBoys/${account.uid}`);
  const data = profile?.data ?? {};

  if (!profile || data.role !== "delivery_boy" || data.active !== true) {
    throw new DeliveryAuthError("This account is not an active delivery partner.");
  }

  const text = (value: unknown) => (typeof value === "string" ? value : "");
  return { uid: account.uid, name: text(data.name), phone: text(data.phone), email: text(data.email) };
}

export type DeliveryOrderView = {
  orderNumber: string;
  customerName: string;
  /** Shown only after the rider accepts the assignment. */
  customerPhone: string;
  deliveryAddress: string;
  landmark: string;
  deliveryInstructions: string;
  /** Exact drop point when known (customer GPS or saved pin), for the Navigate button. */
  destination: { latitude: number; longitude: number } | null;
  items: Array<{ name: string; variantLabel: string; quantity: number }>;
  grandTotal: number;
  paymentMethod: "COD" | "ONLINE" | "UNKNOWN";
  paymentStatus: "PAID" | "PENDING" | "FAILED" | "UNKNOWN";
  orderStatus: string;
  deliveryStatus: string;
  /** awaiting (needs Accept/Reject) | accepted | out | delivered */
  assignment: RiderAssignmentState;
  isCompleted: boolean;
  /** Rider may tap Start Delivery / Picked Up. */
  canStart: boolean;
  /** Rider may tap Mark Delivered (only once the delivery has started). */
  canComplete: boolean;
  /** Rider has pressed Start Delivery (live location sharing on). */
  trackingActive: boolean;
  createdAt: string | null;
  deliveredAt: string | null;
};

const ACTIVE_STATUSES = new Set<string>(RIDER_ACTIVE_STATUSES);
const STARTABLE_STATUSES = new Set<string>(RIDER_STARTABLE_STATUSES);

function iso(value: unknown): string | null {
  return value instanceof Date && !Number.isNaN(value.getTime()) ? value.toISOString() : null;
}

function point(value: unknown): { latitude: number; longitude: number } | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const data = value as Record<string, unknown>;
  const latitude = Number(data.latitude);
  const longitude = Number(data.longitude);
  return data.latitude !== null && Number.isFinite(latitude) && Number.isFinite(longitude) && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180 && !(latitude === 0 && longitude === 0)
    ? { latitude, longitude }
    : null;
}

function toView(orderNumber: string, data: Record<string, unknown>): DeliveryOrderView {
  const status = normalizeOrderStatus(data.orderStatus);
  const method = readStoredPaymentMethod(data.paymentMethod);
  const text = (value: unknown) => (typeof value === "string" ? value : "");
  const items = Array.isArray(data.items) ? data.items : [];
  const assignment = riderAssignmentState({ orderStatus: status, assignedRiderUid: text(data.assignedDeliveryBoyUid), deliveryStatus: data.deliveryStatus });
  const committed = assignment === "accepted" || assignment === "out" || assignment === "delivered";
  const geo = data.deliveryGeo as Record<string, unknown> | undefined;
  const trackingActive = data.trackingActive === true && status === "Out for Delivery";

  return {
    orderNumber: text(data.orderNumber) || orderNumber,
    customerName: text(data.customerName) || "Customer",
    customerPhone: committed ? text(data.customerPhone) || text(data.phone) : "",
    deliveryAddress: text(data.deliveryAddress),
    landmark: text(data.landmark),
    deliveryInstructions: text(data.deliveryInstructions),
    destination: (geo?.source === "customer_gps" ? point(geo) : null) ?? point(data.savedAddressSnapshot),
    items: items
      .filter((item): item is Record<string, unknown> => typeof item === "object" && item !== null)
      .map((item) => ({
        name: text(item.name) || "Item",
        variantLabel: text(item.variantLabel) === "Single" ? "" : text(item.variantLabel),
        quantity: Number(item.quantity) || 0,
      })),
    grandTotal: Number(data.total ?? data.grandTotal) || 0,
    paymentMethod: method === "COD" || method === "ONLINE" ? method : "UNKNOWN",
    paymentStatus: readStoredPaymentStatus(data.paymentStatus),
    orderStatus: status,
    deliveryStatus: text(data.deliveryStatus),
    assignment,
    isCompleted: status === "Delivered",
    canStart: assignment === "accepted" ? STARTABLE_STATUSES.has(status) : assignment === "out" && !trackingActive,
    canComplete: status === "Out for Delivery",
    trackingActive,
    createdAt: iso(data.createdAt),
    deliveredAt: iso(data.deliveryDeliveredAt),
  };
}

/**
 * Orders assigned to this rider (matched on assignedDeliveryBoyUid = the signed-in rider's
 * Firebase uid): every active one from the moment the restaurant accepts it, plus the 30 most
 * recent completed deliveries.
 */
export async function listAssignedOrders(firestore: ServerFirestore, deliveryBoyUid: string) {
  const rows = await firestore.query("orders", [{ field: "assignedDeliveryBoyUid", op: "EQUAL", value: deliveryBoyUid }], 300);
  const views = rows
    .filter((row) => normalizeFulfilmentType(row.data.orderType) === "delivery")
    .map((row) => toView(row.id, row.data));

  const byNewest = (a: DeliveryOrderView, b: DeliveryOrderView) => (b.createdAt ?? "").localeCompare(a.createdAt ?? "");

  return {
    active: views.filter((view) => ACTIVE_STATUSES.has(view.orderStatus)).sort(byNewest),
    completed: views
      .filter((view) => view.isCompleted)
      .sort((a, b) => (b.deliveredAt ?? b.createdAt ?? "").localeCompare(a.deliveredAt ?? a.createdAt ?? ""))
      .slice(0, 30),
  };
}

function adminNotification(title: string, message: string, orderId: string, orderNumber: string, orderStatus: string) {
  return {
    kind: "set" as const,
    path: `adminNotifications/${crypto.randomUUID().replace(/-/g, "")}`,
    data: {
      type: "status_update",
      title,
      message,
      orderId,
      orderNumber,
      orderStatus,
      isRead: false,
      createdAt: SERVER_TIMESTAMP,
      readAt: null,
    },
  };
}

/**
 * Rider accepts or rejects an assignment. Accept: deliveryStatus ACCEPTED + deliveryAcceptedAt.
 * Reject (only before the delivery has started): the rider is removed from the order so the
 * admin can assign someone else; who rejected and why is kept on the order. The admin is
 * notified either way. Repeating an accept is harmless.
 */
export async function respondToAssignment(params: {
  firestore: ServerFirestore;
  deliveryBoy: DeliveryBoy;
  orderNumber: string;
  accept: boolean;
  reason?: string;
}): Promise<{ accepted: boolean; alreadyDone: boolean }> {
  const { firestore, deliveryBoy, orderNumber, accept } = params;

  if (!/^[A-Za-z0-9_-]{1,60}$/.test(orderNumber)) {
    throw new DeliveryRuleError("Invalid order number.");
  }

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const transaction = await firestore.beginTransaction();

    try {
      const order = await firestore.getDoc(`orders/${orderNumber}`, transaction);

      if (!order || order.data.assignedDeliveryBoyUid !== deliveryBoy.uid) {
        throw new DeliveryRuleError("This order is not assigned to you.");
      }

      const data = order.data;
      const status = normalizeOrderStatus(data.orderStatus);
      const displayNumber = typeof data.orderNumber === "string" && data.orderNumber ? data.orderNumber : order.id;

      if (status === "Delivered" || status === "Cancelled") {
        throw new DeliveryRuleError(status === "Cancelled" ? "This order was cancelled." : "This order is already delivered.");
      }

      if (status === "Out for Delivery") {
        if (accept) {
          await firestore.rollback(transaction);
          return { accepted: true, alreadyDone: true };
        }
        throw new DeliveryRuleError("This delivery has already started. Call the restaurant if you cannot complete it.");
      }

      if (!ACTIVE_STATUSES.has(status)) {
        throw new DeliveryRuleError("This order is not confirmed by the restaurant yet.");
      }

      if (accept && data.deliveryStatus === DELIVERY_STATUS.accepted) {
        await firestore.rollback(transaction);
        return { accepted: true, alreadyDone: true };
      }

      const reason = typeof params.reason === "string" ? params.reason.trim().slice(0, 200) : "";
      const update: Record<string, unknown> = accept
        ? {
            deliveryStatus: DELIVERY_STATUS.accepted,
            deliveryAcceptedAt: SERVER_TIMESTAMP,
            deliveryUpdatedAt: SERVER_TIMESTAMP,
            deliveryUpdatedBy: deliveryBoy.uid,
            updatedAt: SERVER_TIMESTAMP,
          }
        : {
            assignedDeliveryBoyUid: "",
            assignedDeliveryBoyName: "",
            assignedDeliveryBoyPhone: "",
            assignedDeliveryBoyEmail: "",
            deliveryStatus: DELIVERY_STATUS.rejected,
            deliveryAcceptedAt: null,
            deliveryRejectedAt: SERVER_TIMESTAMP,
            deliveryRejectedBy: deliveryBoy.uid,
            deliveryRejectedByName: deliveryBoy.name,
            deliveryRejectionReason: reason,
            deliveryUpdatedAt: SERVER_TIMESTAMP,
            deliveryUpdatedBy: deliveryBoy.uid,
            updatedAt: SERVER_TIMESTAMP,
          };

      await firestore.commit(
        [
          { kind: "set", path: `orders/${order.id}`, merge: true, mustExist: true, data: update },
          accept
            ? adminNotification(`Rider accepted ${displayNumber}`, `${deliveryBoy.name || "The delivery partner"} accepted order ${displayNumber}.`, order.id, displayNumber, status)
            : adminNotification(
                `Rider rejected ${displayNumber}`,
                `${deliveryBoy.name || "The delivery partner"} rejected order ${displayNumber}${reason ? `: ${reason}` : ""}. Assign another delivery partner.`,
                order.id,
                displayNumber,
                status
              ),
        ],
        transaction
      );

      return { accepted: accept, alreadyDone: false };
    } catch (error) {
      await firestore.rollback(transaction);
      const status = (error as Error & { status?: string }).status;
      if ((status === "ABORTED" || status === "FAILED_PRECONDITION") && attempt < 3) {
        continue;
      }
      throw error;
    }
  }

  throw new Error("Could not update the assignment. Please try again.");
}

/**
 * Marks an assigned order delivered in one transaction. For unpaid COD orders it also records
 * the cash as collected (payment PAID) in the same write. Online orders must already be PAID
 * (verified by the payment flow); their payment is never changed here. Repeat calls for an
 * order that is already delivered succeed without changing anything (safe for double clicks
 * and network retries).
 */
export async function completeDelivery(params: {
  firestore: ServerFirestore;
  deliveryBoy: DeliveryBoy;
  orderNumber: string;
  confirmCashCollected: boolean;
}): Promise<{ order: DeliveryOrderView; alreadyCompleted: boolean; cashCollected: boolean }> {
  const { firestore, deliveryBoy, orderNumber, confirmCashCollected } = params;

  if (!/^[A-Za-z0-9_-]{1,60}$/.test(orderNumber)) {
    throw new DeliveryRuleError("Invalid order number.");
  }

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const transaction = await firestore.beginTransaction();

    try {
      const order = await firestore.getDoc(`orders/${orderNumber}`, transaction);

      if (!order || order.data.assignedDeliveryBoyUid !== deliveryBoy.uid) {
        // Same answer for "missing" and "not yours" so order numbers cannot be probed.
        throw new DeliveryRuleError("This order is not assigned to you.");
      }

      const data = order.data;
      const status = normalizeOrderStatus(data.orderStatus);

      if (status === "Delivered") {
        await firestore.rollback(transaction);
        return { order: toView(order.id, data), alreadyCompleted: true, cashCollected: false };
      }

      if (status === "Cancelled") {
        throw new DeliveryRuleError("This order was cancelled. Do not deliver it.");
      }

      if (normalizeFulfilmentType(data.orderType) !== "delivery") {
        throw new DeliveryRuleError("This is a pickup order.");
      }

      if (status !== "Out for Delivery") {
        throw new DeliveryRuleError("Tap Start Delivery when you pick up the order, then mark it delivered.");
      }

      const method = readStoredPaymentMethod(data.paymentMethod);
      const paymentStatus = readStoredPaymentStatus(data.paymentStatus);
      const update: Record<string, unknown> = {
        orderStatus: "Delivered",
        deliveryStatus: "DELIVERED",
        deliveryDeliveredAt: SERVER_TIMESTAMP,
        deliveredBy: deliveryBoy.uid,
        deliveredByName: deliveryBoy.name,
        // Live location sharing ends with the delivery.
        trackingActive: false,
        trackingEndedAt: SERVER_TIMESTAMP,
        deliveryUpdatedAt: SERVER_TIMESTAMP,
        deliveryUpdatedBy: deliveryBoy.uid,
        updatedAt: SERVER_TIMESTAMP,
      };
      let cashCollected = false;

      if (method === "COD") {
        if (paymentStatus !== "PAID") {
          if (!confirmCashCollected) {
            throw new DeliveryRuleError("Collect the cash and confirm payment received before completing this order.");
          }
          update.paymentStatus = "PAID";
          update.paidAt = SERVER_TIMESTAMP;
          update.paymentCollectedAt = SERVER_TIMESTAMP;
          update.paymentCollectedBy = deliveryBoy.uid;
          update.paymentCollectedByName = deliveryBoy.name;
          cashCollected = true;
        }
      } else if (method === "ONLINE") {
        if (paymentStatus !== "PAID") {
          throw new DeliveryRuleError("Online payment is not verified for this order. Do not hand it over — call the restaurant.");
        }
      } else {
        throw new DeliveryRuleError("Payment method is unknown. Please call the restaurant.");
      }

      const historyEntry = { status: "Delivered", time: new Date(), updatedBy: deliveryBoy.uid };
      const customerUid = typeof data.customerUid === "string" ? data.customerUid : "";
      const displayNumber = typeof data.orderNumber === "string" ? data.orderNumber : order.id;

      await firestore.commit(
        [
          {
            kind: "set",
            path: `orders/${order.id}`,
            data: update,
            merge: true,
            mustExist: true,
            arrayUnions: { statusHistory: [historyEntry] },
          },
          ...(customerUid
            ? [
                {
                  kind: "set" as const,
                  path: `notifications/${crypto.randomUUID().replace(/-/g, "")}`,
                  data: {
                    customerUid,
                    orderNumber: displayNumber,
                    orderId: order.id,
                    type: "order_status",
                    title: "Order Delivered",
                    message: `Your order ${displayNumber} has been delivered. Enjoy your meal!`,
                    status: "Delivered",
                    read: false,
                    deleted: false,
                    createdAt: SERVER_TIMESTAMP,
                  },
                },
              ]
            : []),
          adminNotification(
            `Delivered ${displayNumber}`,
            `${deliveryBoy.name || "The delivery partner"} delivered order ${displayNumber}${cashCollected ? " and collected the cash" : ""}.`,
            order.id,
            displayNumber,
            "Delivered"
          ),
        ],
        transaction
      );

      return {
        order: toView(order.id, { ...data, orderStatus: "Delivered", ...(cashCollected ? { paymentStatus: "PAID" } : {}) }),
        alreadyCompleted: false,
        cashCollected,
      };
    } catch (error) {
      await firestore.rollback(transaction);
      const status = (error as Error & { status?: string }).status;
      if ((status === "ABORTED" || status === "FAILED_PRECONDITION") && attempt < 3) {
        continue; // someone else changed the order at the same time; re-read and re-check
      }
      throw error;
    }
  }

  throw new Error("Could not update the order. Please try again.");
}

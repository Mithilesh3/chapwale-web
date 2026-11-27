import {
  arrayUnion,
  doc,
  Timestamp,
  serverTimestamp,
  updateDoc,
  type Firestore,
} from "firebase/firestore";
import {
  canTransitionOrderStatus,
  getNextOrderStatus,
  isActiveOrderStatus,
  normalizeOrderStatus,
  type CancellationType,
  type FulfilmentType,
  type OrderStatus,
} from "../order-status";
import { mapLiveOrderData, type LiveOrder, type LivePaymentStatus } from "./orders";
import { createNotification } from "../notifications";
import { readStoredPaymentMethod } from "../payment";

export type StatusHistoryEntry = {
  status: OrderStatus;
  time: Date | null;
  updatedBy: string;
};

export type AdminOrderDetails = LiveOrder & {
  statusHistory: StatusHistoryEntry[];
};

function parseDate(value: unknown): Date | null {
  if (value && typeof value === "object" && "toDate" in value && typeof (value as { toDate?: unknown }).toDate === "function") {
    return (value as { toDate: () => Date }).toDate();
  }

  if (value instanceof Date) {
    return value;
  }

  return null;
}

export function parseStatusHistory(value: unknown): StatusHistoryEntry[] {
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
    ...mapLiveOrderData(orderId, data),
    statusHistory: parseStatusHistory(data.statusHistory),
  };
}

/**
 * Forward actions an admin can take, main action first (cancel/reject is offered separately
 * with confirmation). From "Accepted" the main action is "Ready"; "Start Preparing" stays
 * available as an optional kitchen update.
 */
export function getNextActions(status: OrderStatus, type: FulfilmentType = "delivery"): OrderStatus[] {
  if (status === "Accepted") {
    return ["Ready", "Preparing"];
  }

  const next = getNextOrderStatus(status, type);
  return next ? [next] : [];
}

// ---- Customer notification copy --------------------------------------------------------

function statusTitle(status: OrderStatus, type: FulfilmentType, cancellationType: CancellationType | null): string {
  switch (status) {
    case "Accepted":
      return "Order Accepted";
    case "Preparing":
      return "Food is being prepared";
    case "Ready":
      return type === "pickup" ? "Ready for pickup" : "Your order is packed";
    case "Out for Delivery":
      return "Rider is on the way";
    case "Delivered":
      return type === "pickup" ? "Order picked up" : "Order Delivered";
    case "Cancelled":
      return cancellationType === "rejected" ? "Order not accepted" : "Order Cancelled";
    default:
      return "Order Update";
  }
}

function statusMessage(
  status: OrderStatus,
  orderNumber: string,
  type: FulfilmentType,
  cancellationType: CancellationType | null
): string {
  switch (status) {
    case "Accepted":
      return `Your order ${orderNumber} has been accepted by the restaurant.`;
    case "Preparing":
      return `Food for order ${orderNumber} is being prepared.`;
    case "Ready":
      return type === "pickup"
        ? `Your order ${orderNumber} is ready. Please collect it from the restaurant.`
        : `Your order ${orderNumber} is packed and waiting for the rider.`;
    case "Out for Delivery":
      return `Rider is on the way with order ${orderNumber}.`;
    case "Delivered":
      return type === "pickup"
        ? `Your order ${orderNumber} has been picked up. Enjoy your meal!`
        : `Your order ${orderNumber} has been delivered. Enjoy your meal!`;
    case "Cancelled":
      return cancellationType === "rejected"
        ? `Sorry, the restaurant could not accept order ${orderNumber}.`
        : `Your order ${orderNumber} has been cancelled.`;
    default:
      return `Your order ${orderNumber} status was updated.`;
  }
}

// ---- Writes ----------------------------------------------------------------------------

/**
 * The only place admin screens (order list, order details, kitchen) change `orderStatus`.
 * It validates the transition for the order type, records `updatedAt` and `statusHistory`,
 * and notifies the customer. It never changes payment status.
 */
export async function updateOrderLifecycleStatus(params: {
  firestore: Firestore;
  orderId: string;
  orderNumber: string;
  customerUid: string;
  adminUid: string;
  currentStatus: OrderStatus;
  nextStatus: OrderStatus;
  orderType?: FulfilmentType;
  paymentMethod?: string;
  paymentStatus?: LivePaymentStatus;
  cancellationReason?: string;
}): Promise<void> {
  const {
    firestore,
    orderId,
    orderNumber,
    customerUid,
    adminUid,
    currentStatus,
    nextStatus,
    orderType = "delivery",
    paymentMethod,
    paymentStatus,
    cancellationReason,
  } = params;

  if (!canTransitionOrderStatus(currentStatus, nextStatus, orderType)) {
    throw new Error(`An order that is "${currentStatus}" cannot be changed to "${nextStatus}".`);
  }

  if (currentStatus === nextStatus) {
    return;
  }

  // Dispatching needs an assigned rider and is checked on the server (requestDispatch).
  if (nextStatus === "Out for Delivery") {
    throw new Error("Use \"Send Out for Delivery\" so the delivery partner assignment can be checked.");
  }

  if (
    nextStatus === "Delivered" &&
    paymentMethod !== undefined &&
    readStoredPaymentMethod(paymentMethod) === "ONLINE" &&
    paymentStatus !== "PAID"
  ) {
    throw new Error("This online order has no verified payment, so it cannot be marked as delivered.");
  }

  const cancellationType: CancellationType | null =
    nextStatus === "Cancelled" ? (currentStatus === "Pending" ? "rejected" : "cancelled") : null;

  const orderUpdate: Record<string, unknown> = {
    orderStatus: nextStatus,
    updatedAt: serverTimestamp(),
    statusHistory: arrayUnion({
      status: nextStatus,
      time: Timestamp.now(),
      updatedBy: adminUid,
    }),
  };

  // Keep the delivery fields (used by the Delivery Boy Portal) in step with the order status.
  // ("Out for Delivery" is written only by the server dispatch action.)
  if (nextStatus === "Delivered" && orderType === "delivery") {
    orderUpdate.deliveryStatus = "DELIVERED";
    orderUpdate.deliveryDeliveredAt = serverTimestamp();
    orderUpdate.deliveryUpdatedAt = serverTimestamp();
    orderUpdate.deliveryUpdatedBy = adminUid;
  }

  // Live rider location sharing ends when the order is finished.
  if (nextStatus === "Delivered" || nextStatus === "Cancelled") {
    orderUpdate.trackingActive = false;
    orderUpdate.trackingEndedAt = serverTimestamp();
  }

  if (cancellationType) {
    orderUpdate.cancellationType = cancellationType;
    orderUpdate.cancelledBy = "restaurant";
    orderUpdate.cancelledAt = serverTimestamp();
    const reason = cancellationReason?.trim();
    if (reason) {
      orderUpdate.cancellationReason = reason.slice(0, 300);
    }
  }

  await updateDoc(doc(firestore, "orders", orderId), orderUpdate);

  // Customers follow three stages (Accepted -> Out for Delivery -> Delivered), so internal kitchen
  // steps are not notified. Pickup "Ready" is kept: the customer must come and collect it.
  const kitchenOnlyStep = nextStatus === "Preparing" || (nextStatus === "Ready" && orderType === "delivery");

  if (customerUid && isActiveOrderStatus(currentStatus) && !kitchenOnlyStep) {
    await createNotification(firestore, {
      customerUid,
      orderNumber,
      orderId,
      type: "order_status",
      title: statusTitle(nextStatus, orderType, cancellationType),
      message: statusMessage(nextStatus, orderNumber, orderType, cancellationType),
      status: nextStatus,
    });
  }
}

/**
 * Records cash received for a COD order. Payment status changes only through this explicit
 * action, never as a side effect of an order status change. Online payments are never
 * changed from the admin panel.
 */
export async function markCashCollected(params: {
  firestore: Firestore;
  orderId: string;
  adminUid: string;
  paymentMethod: string;
  paymentStatus: LivePaymentStatus;
  orderStatus: OrderStatus;
}): Promise<void> {
  const { firestore, orderId, adminUid, paymentMethod, paymentStatus, orderStatus } = params;

  if (readStoredPaymentMethod(paymentMethod) !== "COD") {
    throw new Error("Only cash-on-delivery orders can be marked as cash collected.");
  }

  if (paymentStatus === "PAID") {
    return;
  }

  if (orderStatus === "Cancelled") {
    throw new Error("This order is cancelled, so no cash should be collected.");
  }

  await updateDoc(doc(firestore, "orders", orderId), {
    paymentStatus: "PAID",
    paidAt: serverTimestamp(),
    paymentCollectedAt: serverTimestamp(),
    paymentCollectedBy: adminUid,
    paymentCollectedByName: "Admin",
    updatedAt: serverTimestamp(),
  });
}

export type DeliveryBoyOption = { uid: string; name: string; phone: string; email: string };

/**
 * Assigns (or with `null`, unassigns) a delivery boy using the existing order fields. Only
 * delivery orders that are not finished can be assigned.
 */
export async function assignDeliveryBoy(params: {
  firestore: Firestore;
  orderId: string;
  adminUid: string;
  orderStatus: OrderStatus;
  orderType: FulfilmentType;
  deliveryBoy: DeliveryBoyOption | null;
}): Promise<void> {
  const { firestore, orderId, adminUid, orderStatus, orderType, deliveryBoy } = params;

  if (orderType !== "delivery") {
    throw new Error("Pickup orders do not need a delivery partner.");
  }

  if (!isActiveOrderStatus(orderStatus)) {
    throw new Error("This order is already finished.");
  }

  if (orderStatus === "Pending") {
    throw new Error("Accept the order first, then assign a delivery partner.");
  }

  if (!deliveryBoy && orderStatus === "Out for Delivery") {
    throw new Error("This order is already on the way. Reassign it to another delivery partner instead of removing the rider.");
  }

  await updateDoc(doc(firestore, "orders", orderId), {
    assignedDeliveryBoyUid: deliveryBoy?.uid ?? "",
    assignedDeliveryBoyName: deliveryBoy?.name ?? "",
    assignedDeliveryBoyPhone: deliveryBoy?.phone ?? "",
    assignedDeliveryBoyEmail: deliveryBoy?.email ?? "",
    // A new rider must accept again. Reassigning a dispatched order keeps it "out for delivery".
    deliveryStatus: deliveryBoy ? (orderStatus === "Out for Delivery" ? "OUT_FOR_DELIVERY" : "ASSIGNED") : "",
    deliveryAssignedAt: deliveryBoy ? serverTimestamp() : null,
    deliveryAcceptedAt: null,
    deliveryRejectedAt: null,
    deliveryRejectedBy: "",
    deliveryRejectedByName: "",
    deliveryRejectionReason: "",
    deliveryUpdatedAt: serverTimestamp(),
    deliveryUpdatedBy: adminUid,
    updatedAt: serverTimestamp(),
  });
}

import {
  arrayUnion,
  doc,
  onSnapshot,
  orderBy,
  query,
  collection,
  Timestamp,
  serverTimestamp,
  updateDoc,
  type Firestore,
  type QueryDocumentSnapshot,
  type DocumentData,
} from "firebase/firestore";
import { normalizeOrderStatus, type OrderStatus } from "../order-status";
import { createNotification } from "../notifications";

export type KitchenOrderStatus = "Accepted" | "Preparing" | "Ready";

export type KitchenOrderItem = {
  id: string;
  name: string;
  variantLabel?: string;
  quantity: number;
};

export type KitchenOrder = {
  id: string;
  orderNumber: string;
  customerUid: string;
  customerName: string;
  orderType: "Delivery" | "Pickup" | "Unknown";
  items: KitchenOrderItem[];
  specialInstructions: string;
  grandTotal: number;
  paymentMethod: string;
  createdAt: Date | null;
  acceptedAt: Date | null;
  orderStatus: KitchenOrderStatus;
};

function parseNumber(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function parseDate(value: unknown): Date | null {
  if (
    value &&
    typeof value === "object" &&
    "toDate" in value &&
    typeof (value as { toDate?: unknown }).toDate === "function"
  ) {
    return (value as { toDate: () => Date }).toDate();
  }

  if (value instanceof Date) {
    return value;
  }

  return null;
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

function parseItems(value: unknown): KitchenOrderItem[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const parsed: KitchenOrderItem[] = [];

  for (const item of value) {
    if (typeof item !== "object" || item === null) {
      continue;
    }

    const candidate = item as Record<string, unknown>;
    const id = typeof candidate.id === "string" ? candidate.id : "";

    if (!id) {
      continue;
    }

    parsed.push({
      id,
      name: typeof candidate.name === "string" ? candidate.name : "Item",
      variantLabel: typeof candidate.variantLabel === "string" ? candidate.variantLabel : "",
      quantity: Math.max(0, parseNumber(candidate.quantity)),
    });
  }

  return parsed;
}

function statusToKitchenStatus(status: OrderStatus): KitchenOrderStatus | null {
  if (status === "Accepted" || status === "Preparing" || status === "Ready") {
    return status;
  }

  return null;
}

function extractAcceptedAt(data: Record<string, unknown>): Date | null {
  const historyRaw = data.statusHistory;

  if (!Array.isArray(historyRaw)) {
    return null;
  }

  for (const entry of historyRaw) {
    if (typeof entry !== "object" || entry === null) {
      continue;
    }

    const candidate = entry as Record<string, unknown>;
    if (normalizeOrderStatus(candidate.status) !== "Accepted") {
      continue;
    }

    return parseDate(candidate.time);
  }

  return null;
}

export function mapKitchenOrder(snapshot: QueryDocumentSnapshot<DocumentData>): KitchenOrder | null {
  const data = snapshot.data() as Record<string, unknown>;
  const normalizedStatus = normalizeOrderStatus(data.orderStatus);
  const kitchenStatus = statusToKitchenStatus(normalizedStatus);

  if (!kitchenStatus) {
    return null;
  }

  return {
    id: snapshot.id,
    orderNumber: typeof data.orderNumber === "string" ? data.orderNumber : snapshot.id,
    customerUid: typeof data.customerUid === "string" ? data.customerUid : "",
    customerName: typeof data.customerName === "string" ? data.customerName : "Guest",
    orderType: parseOrderType(data.orderType),
    items: parseItems(data.items),
    specialInstructions:
      typeof data.deliveryInstructions === "string" ? data.deliveryInstructions : "",
    grandTotal: parseNumber(data.total ?? data.grandTotal),
    paymentMethod:
      typeof data.paymentMethod === "string" ? data.paymentMethod : "UNKNOWN",
    createdAt: parseDate(data.createdAt),
    acceptedAt: extractAcceptedAt(data),
    orderStatus: kitchenStatus,
  };
}

export function subscribeKitchenOrders(
  firestore: Firestore,
  onData: (orders: KitchenOrder[]) => void,
  onError: (error: unknown) => void
): () => void {
  const ordersQuery = query(collection(firestore, "orders"), orderBy("createdAt", "asc"));

  return onSnapshot(
    ordersQuery,
    (snapshot) => {
      const orders = snapshot.docs
        .map(mapKitchenOrder)
        .filter((order): order is KitchenOrder => order !== null)
        .sort(
          (left, right) =>
            (left.createdAt?.getTime() ?? 0) - (right.createdAt?.getTime() ?? 0)
        );

      onData(orders);
    },
    onError
  );
}

function nextKitchenStatus(status: KitchenOrderStatus): KitchenOrderStatus | null {
  if (status === "Accepted") {
    return "Preparing";
  }

  if (status === "Preparing") {
    return "Ready";
  }

  return null;
}

function statusTitle(status: KitchenOrderStatus): string {
  if (status === "Preparing") {
    return "Food is being prepared";
  }

  if (status === "Ready") {
    return "Your order is ready";
  }

  return "Order Update";
}

function statusMessage(status: KitchenOrderStatus, orderNumber: string): string {
  if (status === "Preparing") {
    return `Food for order ${orderNumber} is being prepared.`;
  }

  if (status === "Ready") {
    return `Your order ${orderNumber} is ready.`;
  }

  return `Your order ${orderNumber} status was updated.`;
}

export async function updateKitchenOrderStatus(params: {
  firestore: Firestore;
  orderId: string;
  orderNumber: string;
  customerUid: string;
  adminUid: string;
  currentStatus: KitchenOrderStatus;
}): Promise<void> {
  const { firestore, orderId, orderNumber, customerUid, adminUid, currentStatus } = params;
  const nextStatus = nextKitchenStatus(currentStatus);

  if (!nextStatus) {
    throw new Error("No kitchen action available for this order.");
  }

  const orderRef = doc(firestore, "orders", orderId);

  await updateDoc(orderRef, {
    orderStatus: nextStatus,
    updatedAt: serverTimestamp(),
    statusHistory: arrayUnion({
      status: nextStatus,
      time: Timestamp.now(),
      updatedBy: adminUid,
    }),
  });

  if (customerUid) {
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

export function formatKitchenCurrency(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatKitchenTime(value: Date | null): string {
  if (!value) {
    return "-";
  }

  return new Intl.DateTimeFormat("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(value);
}

import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
  type Firestore,
  type QueryDocumentSnapshot,
  type Timestamp,
} from "firebase/firestore";
import { type OrderStatus } from "./order-status";

export type NotificationType = "order_status";

export type CustomerNotification = {
  id: string;
  customerUid: string;
  orderNumber: string;
  orderId: string;
  type: NotificationType;
  title: string;
  message: string;
  status: OrderStatus;
  read: boolean;
  deleted: boolean;
  createdAt: Date | null;
};

export type CreateNotificationInput = {
  customerUid: string;
  orderNumber: string;
  orderId: string;
  type: NotificationType;
  title: string;
  message: string;
  status: OrderStatus;
};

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

export function mapNotification(snapshot: QueryDocumentSnapshot): CustomerNotification {
  const data = snapshot.data() as Record<string, unknown>;

  return {
    id: snapshot.id,
    customerUid: typeof data.customerUid === "string" ? data.customerUid : "",
    orderNumber: typeof data.orderNumber === "string" ? data.orderNumber : "",
    orderId: typeof data.orderId === "string" ? data.orderId : "",
    type: data.type === "order_status" ? "order_status" : "order_status",
    title: typeof data.title === "string" ? data.title : "Order Update",
    message: typeof data.message === "string" ? data.message : "Your order has an update.",
    status: typeof data.status === "string" ? (data.status as OrderStatus) : "Unknown",
    read: Boolean(data.read),
    deleted: Boolean(data.deleted),
    createdAt: parseDate(data.createdAt as Timestamp | Date | null),
  };
}

export async function createNotification(
  firestore: Firestore,
  input: CreateNotificationInput
): Promise<void> {
  await addDoc(collection(firestore, "notifications"), {
    customerUid: input.customerUid,
    orderNumber: input.orderNumber,
    orderId: input.orderId,
    type: input.type,
    title: input.title,
    message: input.message,
    status: input.status,
    read: false,
    deleted: false,
    createdAt: serverTimestamp(),
  });
}

export function getNotifications(
  firestore: Firestore,
  customerUid: string,
  onData: (notifications: CustomerNotification[]) => void,
  onError: (error: unknown) => void
): () => void {
  const notificationsQuery = query(
    collection(firestore, "notifications"),
    where("customerUid", "==", customerUid)
  );

  return onSnapshot(
    notificationsQuery,
    (snapshot) => {
      const notifications = snapshot.docs
        .map(mapNotification)
        .filter((notification) => !notification.deleted)
        .sort(
          (left, right) =>
            (right.createdAt?.getTime() ?? 0) -
            (left.createdAt?.getTime() ?? 0)
        );

      onData(notifications);
    },
    onError
  );
}

export async function markAsRead(
  firestore: Firestore,
  notificationId: string
): Promise<void> {
  await updateDoc(doc(firestore, "notifications", notificationId), {
    read: true,
    readAt: serverTimestamp(),
  });
}

export async function markAllRead(
  firestore: Firestore,
  notificationIds: string[]
): Promise<void> {
  if (notificationIds.length === 0) {
    return;
  }

  const batch = writeBatch(firestore);

  for (const id of notificationIds) {
    batch.update(doc(firestore, "notifications", id), {
      read: true,
      readAt: serverTimestamp(),
    });
  }

  await batch.commit();
}

export async function deleteNotification(
  firestore: Firestore,
  notificationId: string
): Promise<void> {
  await updateDoc(doc(firestore, "notifications", notificationId), {
    deleted: true,
    deletedAt: serverTimestamp(),
  });
}

export function formatNotificationTime(value: Date | null): string {
  if (!value) {
    return "Now";
  }

  const now = Date.now();
  const diff = now - value.getTime();

  const minutes = Math.floor(diff / (60 * 1000));
  if (minutes < 1) {
    return "Just now";
  }

  if (minutes < 60) {
    return `${minutes}m ago`;
  }

  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return `${hours}h ago`;
  }

  const days = Math.floor(hours / 24);
  if (days < 7) {
    return `${days}d ago`;
  }

  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(value);
}

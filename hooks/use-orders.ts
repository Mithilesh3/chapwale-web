"use client";

import { useEffect, useMemo, useState } from "react";
import {
  collection,
  onSnapshot,
  orderBy,
  query,
  Timestamp,
  doc,
  updateDoc,
  serverTimestamp,
  type DocumentData,
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import { db } from "../lib/firebase";
import {
  canTransitionOrderStatus,
  normalizeOrderStatus,
  type OrderStatus,
} from "../lib/order-status";

export type PaymentStatus = "Pending" | "Paid" | "Failed" | "Unknown";
export type OrderType = "Delivery" | "Pickup" | "Unknown";

export type OrderItem = {
  id: string;
  name: string;
  image: string;
  category: string;
  price: number;
  quantity: number;
};

export type AdminOrderRecord = {
  id: string;
  orderNumber: string;
  customerName: string;
  phone: string;
  orderType: OrderType;
  paymentMethod: string;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  itemsCount: number;
  grandTotal: number;
  createdAt: Date | null;
  subtotal: number;
  gst: number;
  deliveryAddress: string;
  landmark: string;
  deliveryInstructions: string;
  items: OrderItem[];
};

type UseOrdersValue = {
  orders: AdminOrderRecord[];
  loading: boolean;
  error: string | null;
  isConfigured: boolean;
  updatingOrderId: string | null;
  updateOrderStatus: (orderId: string, currentStatus: OrderStatus, nextStatus: OrderStatus) => Promise<void>;
};

function parseNumber(value: unknown): number {
  const nextValue = Number(value);
  return Number.isFinite(nextValue) ? nextValue : 0;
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

function parseOrderType(value: unknown): OrderType {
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

function parsePaymentStatus(value: unknown): PaymentStatus {
  if (typeof value !== "string") {
    return "Unknown";
  }

  const normalized = value.trim().toLowerCase();

  if (normalized === "pending") {
    return "Pending";
  }

  if (normalized === "paid") {
    return "Paid";
  }

  if (normalized === "failed") {
    return "Failed";
  }

  return "Unknown";
}

function parseItems(value: unknown): OrderItem[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item) => {
      if (typeof item !== "object" || item === null) {
        return null;
      }

      const candidate = item as Record<string, unknown>;
      const id = typeof candidate.id === "string" ? candidate.id : "";

      if (!id) {
        return null;
      }

      return {
        id,
        name: typeof candidate.name === "string" ? candidate.name : "Unnamed item",
        image: typeof candidate.image === "string" ? candidate.image : "",
        category: typeof candidate.category === "string" ? candidate.category : "",
        price: parseNumber(candidate.price),
        quantity: parseNumber(candidate.quantity),
      };
    })
    .filter((item): item is OrderItem => item !== null);
}

function mapOrder(snapshot: QueryDocumentSnapshot<DocumentData>): AdminOrderRecord {
  const data = snapshot.data();
  const items = parseItems(data.items);
  const itemsCount = items.reduce((total, item) => total + item.quantity, 0);

  return {
    id: snapshot.id,
    orderNumber: typeof data.orderNumber === "string" ? data.orderNumber : snapshot.id,
    customerName: typeof data.customerName === "string" ? data.customerName : "Guest",
    phone: typeof data.phone === "string" ? data.phone : "",
    orderType: parseOrderType(data.orderType),
    paymentMethod: typeof data.paymentMethod === "string" ? data.paymentMethod : "",
    paymentStatus: parsePaymentStatus(data.paymentStatus),
    orderStatus: normalizeOrderStatus(data.orderStatus),
    itemsCount,
    grandTotal: parseNumber(data.grandTotal),
    createdAt: parseDate(data.createdAt),
    subtotal: parseNumber(data.subtotal),
    gst: parseNumber(data.gst),
    deliveryAddress: typeof data.deliveryAddress === "string" ? data.deliveryAddress : "",
    landmark: typeof data.landmark === "string" ? data.landmark : "",
    deliveryInstructions:
      typeof data.deliveryInstructions === "string" ? data.deliveryInstructions : "",
    items,
  };
}

export function useOrders(): UseOrdersValue {
  const isConfigured = db !== null;
  const [orders, setOrders] = useState<AdminOrderRecord[]>([]);
  const [loading, setLoading] = useState(isConfigured);
  const [runtimeError, setRuntimeError] = useState<string | null>(null);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);

  useEffect(() => {
    if (!db) {
      return;
    }

    const ordersQuery = query(collection(db, "orders"), orderBy("createdAt", "desc"));

    const unsubscribe = onSnapshot(
      ordersQuery,
      (snapshot) => {
        setOrders(snapshot.docs.map(mapOrder));
        setRuntimeError(null);
        setLoading(false);
      },
      () => {
        setRuntimeError("Unable to load orders in real time.");
        setLoading(false);
      }
    );

    return unsubscribe;
  }, []);

  const error = useMemo(() => {
    if (!isConfigured) {
      return "Firestore is not configured.";
    }

    return runtimeError;
  }, [isConfigured, runtimeError]);

  const updateOrderStatus = async (
    orderId: string,
    currentStatus: OrderStatus,
    nextStatus: OrderStatus
  ): Promise<void> => {
    if (!db) {
      throw new Error("Firestore is not configured.");
    }

    if (!canTransitionOrderStatus(currentStatus, nextStatus)) {
      throw new Error(`Invalid transition from ${currentStatus} to ${nextStatus}.`);
    }

    setUpdatingOrderId(orderId);

    try {
      const orderRef = doc(db, "orders", orderId);
      await updateDoc(orderRef, {
        orderStatus: nextStatus,
        updatedAt: serverTimestamp(),
      });
    } finally {
      setUpdatingOrderId(null);
    }
  };

  return {
    orders,
    loading,
    error,
    isConfigured,
    updatingOrderId,
    updateOrderStatus,
  };
}

"use client";

import { useEffect, useMemo, useState } from "react";
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  Timestamp,
  type DocumentData,
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import { db } from "../lib/firebase";

type AdminOrderStatus = "Pending" | "Preparing" | "Delivered" | "Cancelled" | "Unknown";
type AdminPaymentStatus = "Pending" | "Paid" | "Failed" | "Unknown";
type AdminOrderType = "delivery" | "pickup" | "Unknown";

type AdminOrderItem = {
  id: string;
  name: string;
  image: string;
  category: string;
  price: number;
  quantity: number;
};

export type AdminOrder = {
  id: string;
  orderNumber: string;
  customerName: string;
  phone: string;
  orderType: AdminOrderType;
  paymentMethod: string;
  paymentStatus: AdminPaymentStatus;
  orderStatus: AdminOrderStatus;
  grandTotal: number;
  subtotal: number;
  gst: number;
  deliveryAddress: string;
  landmark: string;
  deliveryInstructions: string;
  items: AdminOrderItem[];
  createdAt: Date | null;
};

export type AdminDashboardStats = {
  totalOrders: number;
  pendingOrders: number;
  preparingOrders: number;
  deliveredOrders: number;
  todaysRevenue: number;
  todaysOrders: number;
  totalRevenue: number;
  totalCustomers: number;
};

type UseAdminDashboardValue = {
  stats: AdminDashboardStats;
  latestOrders: AdminOrder[];
  loading: boolean;
  error: string | null;
  isConfigured: boolean;
};

const initialStats: AdminDashboardStats = {
  totalOrders: 0,
  pendingOrders: 0,
  preparingOrders: 0,
  deliveredOrders: 0,
  todaysRevenue: 0,
  todaysOrders: 0,
  totalRevenue: 0,
  totalCustomers: 0,
};

function parseStatus(value: unknown): AdminOrderStatus {
  if (typeof value !== "string") {
    return "Unknown";
  }

  const normalized = value.toLowerCase();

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

  return "Unknown";
}

function parsePaymentStatus(value: unknown): AdminPaymentStatus {
  if (typeof value !== "string") {
    return "Unknown";
  }

  const normalized = value.toLowerCase();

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

function parseOrderType(value: unknown): AdminOrderType {
  if (typeof value !== "string") {
    return "Unknown";
  }

  const normalized = value.toLowerCase();

  if (normalized === "delivery") {
    return "delivery";
  }

  if (normalized === "pickup") {
    return "pickup";
  }

  return "Unknown";
}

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

function parseItems(value: unknown): AdminOrderItem[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item) => {
      if (typeof item !== "object" || item === null) {
        return null;
      }

      const candidate = item as Record<string, unknown>;

      return {
        id: typeof candidate.id === "string" ? candidate.id : "",
        name: typeof candidate.name === "string" ? candidate.name : "Unnamed item",
        image: typeof candidate.image === "string" ? candidate.image : "",
        category: typeof candidate.category === "string" ? candidate.category : "",
        price: parseNumber(candidate.price),
        quantity: parseNumber(candidate.quantity),
      };
    })
    .filter((item): item is AdminOrderItem => item !== null && item.id.length > 0);
}

function mapOrder(snapshot: QueryDocumentSnapshot<DocumentData>): AdminOrder {
  const data = snapshot.data();

  return {
    id: snapshot.id,
    orderNumber: typeof data.orderNumber === "string" ? data.orderNumber : snapshot.id,
    customerName: typeof data.customerName === "string" ? data.customerName : "Guest",
    phone: typeof data.phone === "string" ? data.phone : "",
    orderType: parseOrderType(data.orderType),
    paymentMethod: typeof data.paymentMethod === "string" ? data.paymentMethod : "",
    paymentStatus: parsePaymentStatus(data.paymentStatus),
    orderStatus: parseStatus(data.orderStatus),
    grandTotal: parseNumber(data.grandTotal),
    subtotal: parseNumber(data.subtotal),
    gst: parseNumber(data.gst),
    deliveryAddress: typeof data.deliveryAddress === "string" ? data.deliveryAddress : "",
    landmark: typeof data.landmark === "string" ? data.landmark : "",
    deliveryInstructions:
      typeof data.deliveryInstructions === "string" ? data.deliveryInstructions : "",
    items: parseItems(data.items),
    createdAt: parseDate(data.createdAt),
  };
}

function isSameDay(date: Date, now: Date): boolean {
  return (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  );
}

function deriveStats(orders: AdminOrder[]): AdminDashboardStats {
  const now = new Date();

  return orders.reduce<AdminDashboardStats>((accumulator, order) => {
    const orderDate = order.createdAt;

    accumulator.totalOrders += 1;
    accumulator.totalRevenue += order.grandTotal;

    if (order.orderStatus === "Pending") {
      accumulator.pendingOrders += 1;
    }

    if (order.orderStatus === "Preparing") {
      accumulator.preparingOrders += 1;
    }

    if (order.orderStatus === "Delivered") {
      accumulator.deliveredOrders += 1;
    }

    if (orderDate && isSameDay(orderDate, now)) {
      accumulator.todaysOrders += 1;
      accumulator.todaysRevenue += order.grandTotal;
    }

    return accumulator;
  }, initialStats);
}

export function useAdminDashboard(): UseAdminDashboardValue {
  const [allOrders, setAllOrders] = useState<AdminOrder[]>([]);
  const [latestOrders, setLatestOrders] = useState<AdminOrder[]>([]);
  const isConfigured = db !== null;
  const [loadingLatest, setLoadingLatest] = useState(isConfigured);
  const [loadingAll, setLoadingAll] = useState(isConfigured);
  const [runtimeError, setRuntimeError] = useState<string | null>(null);

  useEffect(() => {
    if (!db) {
      return;
    }

    const latestQuery = query(collection(db, "orders"), orderBy("createdAt", "desc"), limit(10));
    const allOrdersQuery = query(collection(db, "orders"), orderBy("createdAt", "desc"));

    const unsubscribeLatest = onSnapshot(
      latestQuery,
      (snapshot) => {
        setLatestOrders(snapshot.docs.map(mapOrder));
        setLoadingLatest(false);
      },
      () => {
        setRuntimeError("Unable to load latest orders.");
        setLoadingLatest(false);
      }
    );

    const unsubscribeAll = onSnapshot(
      allOrdersQuery,
      (snapshot) => {
        setAllOrders(snapshot.docs.map(mapOrder));
        setLoadingAll(false);
      },
      () => {
        setRuntimeError("Unable to load dashboard statistics.");
        setLoadingAll(false);
      }
    );

    return () => {
      unsubscribeLatest();
      unsubscribeAll();
    };
  }, []);

  const stats = useMemo(() => {
    const derived = deriveStats(allOrders);

    const uniquePhones = new Set(
      allOrders
        .map((order) => order.phone.trim())
        .filter((phone) => phone.length > 0)
    );

    return {
      ...derived,
      totalCustomers: uniquePhones.size,
    };
  }, [allOrders]);

  const error = useMemo(() => {
    if (!isConfigured) {
      return "Firestore is not configured.";
    }

    return runtimeError;
  }, [isConfigured, runtimeError]);

  return {
    stats,
    latestOrders,
    loading: loadingLatest || loadingAll,
    error,
    isConfigured,
  };
}

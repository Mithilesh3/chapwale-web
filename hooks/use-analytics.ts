"use client";

import { useEffect, useMemo, useState } from "react";
import {
  collection,
  onSnapshot,
  orderBy,
  query,
  Timestamp,
  type DocumentData,
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import { db } from "../lib/firebase";

export type AnalyticsTimeFilter =
  | "today"
  | "yesterday"
  | "last7Days"
  | "last30Days"
  | "thisMonth"
  | "custom";

export type AnalyticsDateRange = {
  startDate: string;
  endDate: string;
};

type AnalyticsOrderItem = {
  id: string;
  name: string;
  category: string;
  quantity: number;
  price: number;
};

export type AnalyticsOrder = {
  id: string;
  orderNumber: string;
  customerName: string;
  phone: string;
  grandTotal: number;
  orderStatus: string;
  paymentStatus: string;
  paymentMethod: string;
  createdAt: Date | null;
  items: AnalyticsOrderItem[];
};

export type AnalyticsSummary = {
  totalRevenue: number;
  totalOrders: number;
  completedOrders: number;
  pendingOrders: number;
  cancelledOrders: number;
  averageOrderValue: number;
  onlinePayments: number;
  cashOnDelivery: number;
};

export type RevenuePoint = {
  label: string;
  revenue: number;
};

export type OrdersPoint = {
  label: string;
  orders: number;
};

export type PaymentSlice = {
  label: "Online" | "COD";
  value: number;
};

export type TopSellingItem = {
  name: string;
  ordersSold: number;
  revenueGenerated: number;
};

export type CategorySales = {
  category: string;
  orders: number;
  revenue: number;
};

type UseAnalyticsValue = {
  loading: boolean;
  error: string | null;
  isConfigured: boolean;
  timeFilter: AnalyticsTimeFilter;
  customRange: AnalyticsDateRange;
  setTimeFilter: (value: AnalyticsTimeFilter) => void;
  setCustomRange: (value: AnalyticsDateRange) => void;
  summary: AnalyticsSummary;
  revenueSeries: RevenuePoint[];
  ordersSeries: OrdersPoint[];
  paymentBreakdown: PaymentSlice[];
  topItems: TopSellingItem[];
  categorySales: CategorySales[];
  recentCompletedOrders: AnalyticsOrder[];
  filteredOrders: AnalyticsOrder[];
};

const INITIAL_SUMMARY: AnalyticsSummary = {
  totalRevenue: 0,
  totalOrders: 0,
  completedOrders: 0,
  pendingOrders: 0,
  cancelledOrders: 0,
  averageOrderValue: 0,
  onlinePayments: 0,
  cashOnDelivery: 0,
};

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

function parseItems(value: unknown): AnalyticsOrderItem[] {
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
        name: typeof candidate.name === "string" ? candidate.name : "Unnamed Item",
        category: typeof candidate.category === "string" ? candidate.category : "Uncategorized",
        quantity: Math.max(0, parseNumber(candidate.quantity)),
        price: parseNumber(candidate.price),
      };
    })
    .filter((item): item is AnalyticsOrderItem => item !== null);
}

function mapOrder(snapshot: QueryDocumentSnapshot<DocumentData>): AnalyticsOrder {
  const data = snapshot.data();

  return {
    id: snapshot.id,
    orderNumber: typeof data.orderNumber === "string" ? data.orderNumber : snapshot.id,
    customerName: typeof data.customerName === "string" ? data.customerName : "Guest",
    phone:
      typeof data.customerPhone === "string"
        ? data.customerPhone
        : typeof data.phone === "string"
          ? data.phone
          : "",
    grandTotal: parseNumber(data.total ?? data.grandTotal),
    orderStatus: typeof data.orderStatus === "string" ? data.orderStatus : "Unknown",
    paymentStatus: typeof data.paymentStatus === "string" ? data.paymentStatus : "Unknown",
    paymentMethod: typeof data.paymentMethod === "string" ? data.paymentMethod : "Unknown",
    createdAt: parseDate(data.createdAt),
    items: parseItems(data.items),
  };
}

function startOfDay(date: Date): Date {
  const next = new Date(date);
  next.setHours(0, 0, 0, 0);
  return next;
}

function endOfDay(date: Date): Date {
  const next = new Date(date);
  next.setHours(23, 59, 59, 999);
  return next;
}

function formatDayLabel(date: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
  }).format(date);
}

function statusKey(status: string): string {
  return status.trim().toLowerCase();
}

function isCompleted(status: string): boolean {
  return statusKey(status) === "delivered";
}

function isPending(status: string): boolean {
  return statusKey(status) === "pending";
}

function isCancelled(status: string): boolean {
  const normalized = statusKey(status);
  return normalized === "cancelled" || normalized === "canceled";
}

function isOnlinePayment(method: string): boolean {
  const normalized = method.trim().toUpperCase();
  return normalized === "ONLINE" || normalized === "UPI" || normalized === "RAZORPAY";
}

function resolveRange(filter: AnalyticsTimeFilter, customRange: AnalyticsDateRange): { from: Date; to: Date } {
  const now = new Date();
  const today = startOfDay(now);

  if (filter === "today") {
    return { from: today, to: endOfDay(now) };
  }

  if (filter === "yesterday") {
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    return { from: yesterday, to: endOfDay(yesterday) };
  }

  if (filter === "last7Days") {
    const from = new Date(today);
    from.setDate(from.getDate() - 6);
    return { from, to: endOfDay(now) };
  }

  if (filter === "last30Days") {
    const from = new Date(today);
    from.setDate(from.getDate() - 29);
    return { from, to: endOfDay(now) };
  }

  if (filter === "thisMonth") {
    const from = new Date(now.getFullYear(), now.getMonth(), 1);
    return { from: startOfDay(from), to: endOfDay(now) };
  }

  const from = customRange.startDate ? startOfDay(new Date(customRange.startDate)) : today;
  const to = customRange.endDate ? endOfDay(new Date(customRange.endDate)) : endOfDay(now);

  if (from.getTime() > to.getTime()) {
    return { from: to, to: endOfDay(from) };
  }

  return { from, to };
}

function buildDayBuckets(from: Date, to: Date): Array<{ key: string; label: string; revenue: number; orders: number }> {
  const buckets: Array<{ key: string; label: string; revenue: number; orders: number }> = [];
  const cursor = startOfDay(from);
  const end = endOfDay(to);

  while (cursor.getTime() <= end.getTime()) {
    buckets.push({
      key: cursor.toISOString().slice(0, 10),
      label: formatDayLabel(cursor),
      revenue: 0,
      orders: 0,
    });

    cursor.setDate(cursor.getDate() + 1);
  }

  return buckets;
}

function deriveAnalytics(orders: AnalyticsOrder[], range: { from: Date; to: Date }) {
  const filteredOrders = orders.filter((order) => {
    if (!order.createdAt) {
      return false;
    }

    const time = order.createdAt.getTime();
    return time >= range.from.getTime() && time <= range.to.getTime();
  });

  const dayBuckets = buildDayBuckets(range.from, range.to);
  const dayMap = new Map(dayBuckets.map((bucket) => [bucket.key, bucket]));

  const itemMap = new Map<string, TopSellingItem>();
  const categoryMap = new Map<string, CategorySales>();

  const summary = filteredOrders.reduce<AnalyticsSummary>((accumulator, order) => {
    accumulator.totalOrders += 1;
    accumulator.totalRevenue += order.grandTotal;

    if (isCompleted(order.orderStatus)) {
      accumulator.completedOrders += 1;
    }

    if (isPending(order.orderStatus)) {
      accumulator.pendingOrders += 1;
    }

    if (isCancelled(order.orderStatus)) {
      accumulator.cancelledOrders += 1;
    }

    if (isOnlinePayment(order.paymentMethod)) {
      accumulator.onlinePayments += 1;
    } else {
      accumulator.cashOnDelivery += 1;
    }

    if (order.createdAt) {
      const dayKey = order.createdAt.toISOString().slice(0, 10);
      const day = dayMap.get(dayKey);

      if (day) {
        day.revenue += order.grandTotal;
        day.orders += 1;
      }
    }

    for (const item of order.items) {
      const itemRevenue = item.price * item.quantity;
      const itemKey = item.id || item.name;
      const existingItem = itemMap.get(itemKey);

      if (!existingItem) {
        itemMap.set(itemKey, {
          name: item.name,
          ordersSold: item.quantity,
          revenueGenerated: itemRevenue,
        });
      } else {
        existingItem.ordersSold += item.quantity;
        existingItem.revenueGenerated += itemRevenue;
      }

      const categoryName = item.category.trim() || "Uncategorized";
      const existingCategory = categoryMap.get(categoryName);

      if (!existingCategory) {
        categoryMap.set(categoryName, {
          category: categoryName,
          orders: item.quantity,
          revenue: itemRevenue,
        });
      } else {
        existingCategory.orders += item.quantity;
        existingCategory.revenue += itemRevenue;
      }
    }

    return accumulator;
  }, { ...INITIAL_SUMMARY });

  summary.totalRevenue = Number(summary.totalRevenue.toFixed(2));
  summary.averageOrderValue =
    summary.totalOrders > 0 ? Number((summary.totalRevenue / summary.totalOrders).toFixed(2)) : 0;

  const revenueSeries: RevenuePoint[] = dayBuckets.map((day) => ({
    label: day.label,
    revenue: Number(day.revenue.toFixed(2)),
  }));

  const ordersSeries: OrdersPoint[] = dayBuckets.map((day) => ({
    label: day.label,
    orders: day.orders,
  }));

  const paymentBreakdown: PaymentSlice[] = [
    { label: "Online", value: summary.onlinePayments },
    { label: "COD", value: summary.cashOnDelivery },
  ];

  const topItems = Array.from(itemMap.values())
    .sort((left, right) => right.revenueGenerated - left.revenueGenerated)
    .slice(0, 10)
    .map((item) => ({
      ...item,
      revenueGenerated: Number(item.revenueGenerated.toFixed(2)),
    }));

  const categorySales = Array.from(categoryMap.values())
    .sort((left, right) => right.revenue - left.revenue)
    .map((row) => ({
      ...row,
      revenue: Number(row.revenue.toFixed(2)),
    }));

  const recentCompletedOrders = [...filteredOrders]
    .filter((order) => isCompleted(order.orderStatus))
    .sort((left, right) => {
      const leftTime = left.createdAt?.getTime() ?? 0;
      const rightTime = right.createdAt?.getTime() ?? 0;
      return rightTime - leftTime;
    })
    .slice(0, 10);

  return {
    filteredOrders,
    summary,
    revenueSeries,
    ordersSeries,
    paymentBreakdown,
    topItems,
    categorySales,
    recentCompletedOrders,
  };
}

export function useAnalytics(): UseAnalyticsValue {
  const isConfigured = db !== null;
  const now = new Date();
  const [allOrders, setAllOrders] = useState<AnalyticsOrder[]>([]);
  const [loading, setLoading] = useState(isConfigured);
  const [runtimeError, setRuntimeError] = useState<string | null>(null);
  const [timeFilter, setTimeFilter] = useState<AnalyticsTimeFilter>("today");
  const [customRange, setCustomRange] = useState<AnalyticsDateRange>({
    startDate: new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6).toISOString().slice(0, 10),
    endDate: now.toISOString().slice(0, 10),
  });

  useEffect(() => {
    if (!db) {
      return;
    }

    const ordersQuery = query(collection(db, "orders"), orderBy("createdAt", "desc"));

    const unsubscribe = onSnapshot(
      ordersQuery,
      (snapshot) => {
        setAllOrders(snapshot.docs.map(mapOrder));
        setRuntimeError(null);
        setLoading(false);
      },
      () => {
        setRuntimeError("Unable to load analytics data right now.");
        setLoading(false);
      }
    );

    return unsubscribe;
  }, []);

  const range = useMemo(() => resolveRange(timeFilter, customRange), [customRange, timeFilter]);

  const derived = useMemo(() => deriveAnalytics(allOrders, range), [allOrders, range]);

  const error = useMemo(() => {
    if (!isConfigured) {
      return "Firestore is not configured.";
    }

    return runtimeError;
  }, [isConfigured, runtimeError]);

  return {
    loading,
    error,
    isConfigured,
    timeFilter,
    customRange,
    setTimeFilter,
    setCustomRange,
    summary: derived.summary,
    revenueSeries: derived.revenueSeries,
    ordersSeries: derived.ordersSeries,
    paymentBreakdown: derived.paymentBreakdown,
    topItems: derived.topItems,
    categorySales: derived.categorySales,
    recentCompletedOrders: derived.recentCompletedOrders,
    filteredOrders: derived.filteredOrders,
  };
}

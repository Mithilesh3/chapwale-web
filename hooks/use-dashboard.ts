"use client";

import { useEffect, useMemo, useState } from "react";
import { collection, limit, onSnapshot, orderBy, query } from "firebase/firestore";
import { db } from "../lib/firebase";
import {
  deriveDashboardStats,
  mapDashboardOrder,
  type DashboardOrder,
  type DashboardStats,
} from "../lib/admin/dashboard";

type UseDashboardValue = {
  stats: DashboardStats;
  recentOrders: DashboardOrder[];
  loading: boolean;
  error: string | null;
  isConfigured: boolean;
  hasOrdersToday: boolean;
};

export function useDashboard(): UseDashboardValue {
  const isConfigured = db !== null;
  const [orders, setOrders] = useState<DashboardOrder[]>([]);
  const [recentOrders, setRecentOrders] = useState<DashboardOrder[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(isConfigured);
  const [loadingRecentOrders, setLoadingRecentOrders] = useState(isConfigured);
  const [runtimeError, setRuntimeError] = useState<string | null>(null);

  useEffect(() => {
    if (!db) {
      return;
    }

    const allOrdersQuery = query(collection(db, "orders"), orderBy("createdAt", "desc"));
    const latestOrdersQuery = query(collection(db, "orders"), orderBy("createdAt", "desc"), limit(10));

    const unsubscribeAll = onSnapshot(
      allOrdersQuery,
      (snapshot) => {
        setOrders(snapshot.docs.map(mapDashboardOrder));
        setRuntimeError(null);
        setLoadingOrders(false);
      },
      () => {
        setRuntimeError("Unable to load dashboard statistics right now.");
        setLoadingOrders(false);
      }
    );

    const unsubscribeLatest = onSnapshot(
      latestOrdersQuery,
      (snapshot) => {
        setRecentOrders(snapshot.docs.map(mapDashboardOrder));
        setRuntimeError(null);
        setLoadingRecentOrders(false);
      },
      () => {
        setRuntimeError("Unable to load recent orders right now.");
        setLoadingRecentOrders(false);
      }
    );

    return () => {
      unsubscribeAll();
      unsubscribeLatest();
    };
  }, []);

  const stats = useMemo(() => deriveDashboardStats(orders), [orders]);
  const hasOrdersToday = stats.todaysOrders > 0;

  return {
    stats,
    recentOrders,
    loading: loadingOrders || loadingRecentOrders,
    error: isConfigured ? runtimeError : "Firestore is not configured.",
    isConfigured,
    hasOrdersToday,
  };
}

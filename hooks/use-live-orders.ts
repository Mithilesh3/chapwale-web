"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  collection,
  onSnapshot,
  orderBy,
  query,
} from "firebase/firestore";
import type { User } from "firebase/auth";
import { db } from "../lib/firebase";
import { requestDispatch } from "../lib/admin/dispatch";
import { type OrderStatus } from "../lib/order-status";
import { mapLiveOrder, type LiveOrder } from "../lib/admin/orders";
import { updateOrderLifecycleStatus } from "../lib/admin/order-details";

type UseLiveOrdersValue = {
  orders: LiveOrder[];
  loading: boolean;
  error: string | null;
  isConfigured: boolean;
  updatingOrderId: string | null;
  newOrderSignal: number;
  updateOrderStatus: (
    orderId: string,
    currentStatus: OrderStatus,
    nextStatus: OrderStatus,
    adminUid: string
  ) => Promise<void>;
  /** Ready & dispatch (or send out) via the server; needs an assigned rider. */
  dispatchOrder: (orderId: string, user: User | null) => Promise<void>;
};

export function useLiveOrders(): UseLiveOrdersValue {
  const isConfigured = db !== null;
  const [orders, setOrders] = useState<LiveOrder[]>([]);
  const [loading, setLoading] = useState(isConfigured);
  const [runtimeError, setRuntimeError] = useState<string | null>(null);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [newOrderSignal, setNewOrderSignal] = useState(0);
  const firstSnapshotProcessedRef = useRef(false);
  const knownIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!db) {
      return;
    }

    const ordersQuery = query(collection(db, "orders"), orderBy("createdAt", "desc"));

    const unsubscribe = onSnapshot(
      ordersQuery,
      (snapshot) => {
        const mapped = snapshot.docs.map(mapLiveOrder);
        setOrders(mapped);
        setRuntimeError(null);
        setLoading(false);

        const snapshotIds = new Set(snapshot.docs.map((docItem) => docItem.id));

        if (!firstSnapshotProcessedRef.current) {
          firstSnapshotProcessedRef.current = true;
          knownIdsRef.current = snapshotIds;
          return;
        }

        let addedCount = 0;
        for (const change of snapshot.docChanges()) {
          if (change.type === "added" && !knownIdsRef.current.has(change.doc.id)) {
            addedCount += 1;
          }
        }

        knownIdsRef.current = snapshotIds;

        if (addedCount > 0) {
          setNewOrderSignal((current) => current + addedCount);
        }
      },
      () => {
        setRuntimeError("Unable to load live orders right now.");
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

  const updateOrderStatus = useCallback(
    async (
      orderId: string,
      currentStatus: OrderStatus,
      nextStatus: OrderStatus,
      adminUid: string
    ) => {
      if (!db) {
        throw new Error("Firestore is not configured.");
      }

      if (!adminUid) {
        throw new Error("Admin session is invalid. Please sign in again.");
      }

      setUpdatingOrderId(orderId);

      try {
        const activeOrder = orders.find((entry) => entry.id === orderId);

        if (!activeOrder) {
          throw new Error("Order not found.");
        }

        await updateOrderLifecycleStatus({
          firestore: db,
          orderId,
          orderNumber: activeOrder.orderNumber,
          customerUid: activeOrder.customerUid,
          adminUid,
          currentStatus,
          nextStatus,
          orderType: activeOrder.fulfilment,
          paymentMethod: activeOrder.paymentMethod,
          paymentStatus: activeOrder.paymentStatus,
        });
      } finally {
        setUpdatingOrderId(null);
      }
    },
    [orders]
  );

  const dispatchOrder = useCallback(async (orderId: string, user: User | null) => {
    setUpdatingOrderId(orderId);

    try {
      await requestDispatch(user, orderId);
    } finally {
      setUpdatingOrderId(null);
    }
  }, []);

  return {
    orders,
    loading,
    error,
    isConfigured,
    updatingOrderId,
    newOrderSignal,
    updateOrderStatus,
    dispatchOrder,
  };
}

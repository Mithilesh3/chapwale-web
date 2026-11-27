"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import type { User } from "firebase/auth";
import { db } from "../lib/firebase";
import { requestDispatch } from "../lib/admin/dispatch";
import {
  assignDeliveryBoy,
  mapAdminOrderDetails,
  markCashCollected,
  type DeliveryBoyOption,
  updateOrderLifecycleStatus,
  type AdminOrderDetails,
} from "../lib/admin/order-details";
import { type OrderStatus } from "../lib/order-status";

type UseAdminOrderDetailsValue = {
  order: AdminOrderDetails | null;
  loading: boolean;
  error: string | null;
  isConfigured: boolean;
  updating: boolean;
  updateStatus: (
    nextStatus: OrderStatus,
    adminUid: string,
    options?: { cancellationReason?: string }
  ) => Promise<void>;
  collectCash: (adminUid: string) => Promise<void>;
  assignDelivery: (deliveryBoy: DeliveryBoyOption | null, adminUid: string) => Promise<void>;
  /** Ready & dispatch (or send out) via the server; needs an assigned rider. */
  dispatch: (user: User | null) => Promise<void>;
};

export function useAdminOrderDetails(orderId: string): UseAdminOrderDetailsValue {
  const isConfigured = db !== null;
  const normalizedOrderId = orderId.trim();

  const [order, setOrder] = useState<AdminOrderDetails | null>(null);
  const [loading, setLoading] = useState(isConfigured && normalizedOrderId.length > 0);
  const [runtimeError, setRuntimeError] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    if (!db || !normalizedOrderId) {
      return;
    }

    const orderRef = doc(db, "orders", normalizedOrderId);

    const unsubscribe = onSnapshot(
      orderRef,
      (snapshot) => {
        if (!snapshot.exists()) {
          setOrder(null);
          setRuntimeError("Order not found.");
          setLoading(false);
          return;
        }

        const data = snapshot.data() as Record<string, unknown>;
        setOrder(mapAdminOrderDetails(snapshot.id, data));
        setRuntimeError(null);
        setLoading(false);
      },
      () => {
        setRuntimeError("Unable to load order details right now.");
        setLoading(false);
      }
    );

    return unsubscribe;
  }, [normalizedOrderId]);

  const error = useMemo(() => {
    if (!isConfigured) {
      return "Firestore is not configured.";
    }

    if (!normalizedOrderId) {
      return "Order id is missing.";
    }

    return runtimeError;
  }, [isConfigured, normalizedOrderId, runtimeError]);

  const updateStatus = useCallback(
    async (nextStatus: OrderStatus, adminUid: string, options?: { cancellationReason?: string }) => {
      if (!db) {
        throw new Error("Firestore is not configured.");
      }

      if (!order) {
        throw new Error("Order not found.");
      }

      if (!adminUid) {
        throw new Error("Admin session is invalid.");
      }

      setUpdating(true);

      try {
        await updateOrderLifecycleStatus({
          firestore: db,
          orderId: order.id,
          orderNumber: order.orderNumber,
          customerUid: order.customerUid,
          adminUid,
          currentStatus: order.orderStatus,
          nextStatus,
          orderType: order.fulfilment,
          paymentMethod: order.paymentMethod,
          paymentStatus: order.paymentStatus,
          cancellationReason: options?.cancellationReason,
        });
      } finally {
        setUpdating(false);
      }
    },
    [order]
  );

  const collectCash = useCallback(
    async (adminUid: string) => {
      if (!db || !order) {
        throw new Error("Order not found.");
      }

      if (!adminUid) {
        throw new Error("Admin session is invalid.");
      }

      setUpdating(true);

      try {
        await markCashCollected({
          firestore: db,
          orderId: order.id,
          adminUid,
          paymentMethod: order.paymentMethod,
          paymentStatus: order.paymentStatus,
          orderStatus: order.orderStatus,
        });
      } finally {
        setUpdating(false);
      }
    },
    [order]
  );

  const assignDelivery = useCallback(
    async (deliveryBoy: DeliveryBoyOption | null, adminUid: string) => {
      if (!db || !order) {
        throw new Error("Order not found.");
      }

      if (!adminUid) {
        throw new Error("Admin session is invalid.");
      }

      setUpdating(true);

      try {
        await assignDeliveryBoy({
          firestore: db,
          orderId: order.id,
          adminUid,
          orderStatus: order.orderStatus,
          orderType: order.fulfilment,
          deliveryBoy,
        });
      } finally {
        setUpdating(false);
      }
    },
    [order]
  );

  const dispatch = useCallback(
    async (user: User | null) => {
      if (!order) {
        throw new Error("Order not found.");
      }

      setUpdating(true);

      try {
        await requestDispatch(user, order.id);
      } finally {
        setUpdating(false);
      }
    },
    [order]
  );

  return {
    order,
    loading,
    error,
    isConfigured,
    updating,
    updateStatus,
    collectCash,
    assignDelivery,
    dispatch,
  };
}

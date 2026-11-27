"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { db } from "../lib/firebase";
import {
  subscribeKitchenOrders,
  updateKitchenOrderStatus,
  type KitchenOrder,
} from "../lib/admin/kitchen";

type KitchenFilterStatus = "all" | "Accepted" | "Preparing" | "Ready";

type UseKitchenOrdersValue = {
  orders: KitchenOrder[];
  loading: boolean;
  error: string | null;
  isConfigured: boolean;
  updatingOrderId: string | null;
  newAcceptedSignal: number;
  searchValue: string;
  statusFilter: KitchenFilterStatus;
  filteredOrders: KitchenOrder[];
  setSearchValue: (value: string) => void;
  setStatusFilter: (value: KitchenFilterStatus) => void;
  moveToNextKitchenStatus: (
    order: KitchenOrder,
    adminUid: string
  ) => Promise<void>;
};

function matchesSearch(order: KitchenOrder, searchValue: string): boolean {
  const query = searchValue.trim().toLowerCase();

  if (!query) {
    return true;
  }

  return (
    order.orderNumber.toLowerCase().includes(query) ||
    order.customerName.toLowerCase().includes(query)
  );
}

function matchesFilter(order: KitchenOrder, filter: KitchenFilterStatus): boolean {
  if (filter === "all") {
    return true;
  }

  return order.orderStatus === filter;
}

export function useKitchenOrders(): UseKitchenOrdersValue {
  const isConfigured = db !== null;
  const [orders, setOrders] = useState<KitchenOrder[]>([]);
  const [loading, setLoading] = useState(isConfigured);
  const [runtimeError, setRuntimeError] = useState<string | null>(null);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [newAcceptedSignal, setNewAcceptedSignal] = useState(0);
  const [searchValue, setSearchValue] = useState("");
  const [statusFilter, setStatusFilter] = useState<KitchenFilterStatus>("all");

  const initializedRef = useRef(false);
  const knownStatusRef = useRef<Map<string, KitchenOrder["orderStatus"]>>(new Map());

  useEffect(() => {
    if (!db) {
      return;
    }

    const unsubscribe = subscribeKitchenOrders(
      db,
      (nextOrders) => {
        if (!initializedRef.current) {
          initializedRef.current = true;
          knownStatusRef.current = new Map(
            nextOrders.map((order) => [order.id, order.orderStatus])
          );
        } else {
          let acceptedArrivals = 0;
          const nextStatusMap = new Map<string, KitchenOrder["orderStatus"]>();

          for (const order of nextOrders) {
            const previousStatus = knownStatusRef.current.get(order.id);

            if (order.orderStatus === "Accepted") {
              if (!previousStatus || previousStatus !== "Accepted") {
                acceptedArrivals += 1;
              }
            }

            nextStatusMap.set(order.id, order.orderStatus);
          }

          knownStatusRef.current = nextStatusMap;

          if (acceptedArrivals > 0) {
            setNewAcceptedSignal((current) => current + acceptedArrivals);
          }
        }

        setOrders(nextOrders);
        setRuntimeError(null);
        setLoading(false);
      },
      () => {
        setRuntimeError("Unable to load kitchen orders right now.");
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

  const filteredOrders = useMemo(
    () =>
      orders.filter(
        (order) =>
          matchesSearch(order, searchValue) && matchesFilter(order, statusFilter)
      ),
    [orders, searchValue, statusFilter]
  );

  const moveToNextKitchenStatus = useCallback(
    async (order: KitchenOrder, adminUid: string) => {
      if (!db) {
        throw new Error("Firestore is not configured.");
      }

      if (!adminUid) {
        throw new Error("Admin session is invalid. Please sign in again.");
      }

      setUpdatingOrderId(order.id);

      try {
        await updateKitchenOrderStatus({
          firestore: db,
          orderId: order.id,
          orderNumber: order.orderNumber,
          customerUid: order.customerUid,
          adminUid,
          currentStatus: order.orderStatus,
          orderType: order.fulfilment,
        });
      } finally {
        setUpdatingOrderId(null);
      }
    },
    []
  );

  return {
    orders,
    loading,
    error,
    isConfigured,
    updatingOrderId,
    newAcceptedSignal,
    searchValue,
    statusFilter,
    filteredOrders,
    setSearchValue,
    setStatusFilter,
    moveToNextKitchenStatus,
  };
}

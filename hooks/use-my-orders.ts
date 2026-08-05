"use client";

import { useEffect, useMemo, useState } from "react";
import {
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import { useCart } from "./use-cart";
import { db } from "../lib/firebase";
import {
  getMyOrdersErrorMessage,
  isPendingOrder,
  mapCustomerOrder,
  sortOrdersNewestFirst,
} from "../lib/my-orders";
import { type CustomerOrder } from "../types/my-order";

type UseMyOrdersResult = {
  orders: CustomerOrder[];
  loading: boolean;
  error: string | null;
  actionError: string | null;
  actionMessage: string | null;
  cancellingOrderId: string | null;
  reorderingOrderId: string | null;
  cancelOrder: (order: CustomerOrder) => Promise<void>;
  reorder: (order: CustomerOrder) => Promise<void>;
  clearActionFeedback: () => void;
};

export function useMyOrders(uid: string | null): UseMyOrdersResult {
  const { addItem, clearCart } = useCart();
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const isActiveSession = Boolean(uid) && Boolean(db);
  const [loadedUid, setLoadedUid] = useState<string | null>(null);
  const [errorState, setErrorState] = useState<{ uid: string; message: string } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [cancellingOrderId, setCancellingOrderId] = useState<string | null>(null);
  const [reorderingOrderId, setReorderingOrderId] = useState<string | null>(null);

  useEffect(() => {
    if (!uid || !db) {
      return;
    }

    const firestore = db;
    const byNestedCustomerQuery = query(collection(firestore, "orders"), where("customer.uid", "==", uid));
    const byCustomerUidQuery = query(collection(firestore, "orders"), where("customerUid", "==", uid));

    let nestedOrders: CustomerOrder[] = [];
    let uidOrders: CustomerOrder[] = [];

    const applyMerged = () => {
      const map = new Map<string, CustomerOrder>();

      for (const order of [...nestedOrders, ...uidOrders]) {
        if (order.customerUid === uid) {
          map.set(order.id, order);
        }
      }

      setOrders(sortOrdersNewestFirst(Array.from(map.values())));
      setErrorState(null);
      setLoadedUid(uid);
    };

    const unsubNested = onSnapshot(
      byNestedCustomerQuery,
      (snapshot) => {
        nestedOrders = snapshot.docs.map(mapCustomerOrder);
        applyMerged();
      },
      (nextError) => {
        setErrorState({ uid, message: getMyOrdersErrorMessage(nextError) });
        setLoadedUid(uid);
      }
    );

    const unsubUid = onSnapshot(
      byCustomerUidQuery,
      (snapshot) => {
        uidOrders = snapshot.docs.map(mapCustomerOrder);
        applyMerged();
      },
      (nextError) => {
        setErrorState({ uid, message: getMyOrdersErrorMessage(nextError) });
        setLoadedUid(uid);
      }
    );

    return () => {
      unsubNested();
      unsubUid();
    };
  }, [uid]);

  const clearActionFeedback = () => {
    setActionError(null);
    setActionMessage(null);
  };

  const cancelOrder = async (order: CustomerOrder) => {
    if (!db || cancellingOrderId || !isPendingOrder(order.orderStatus)) {
      return;
    }

    try {
      setActionError(null);
      setActionMessage(null);
      setCancellingOrderId(order.id);

      await updateDoc(doc(db, "orders", order.id), {
        orderStatus: "Cancelled",
        updatedAt: serverTimestamp(),
      });

      setActionMessage(`Order ${order.orderNumber} was cancelled successfully.`);
    } catch (nextError) {
      setActionError(getMyOrdersErrorMessage(nextError));
    } finally {
      setCancellingOrderId(null);
    }
  };

  const reorder = async (order: CustomerOrder) => {
    if (reorderingOrderId) {
      return;
    }

    try {
      setActionError(null);
      setActionMessage(null);
      setReorderingOrderId(order.id);
      clearCart();

      for (const item of order.items) {
        for (let quantity = 0; quantity < item.quantity; quantity += 1) {
          addItem({
            id: item.id,
            name: item.name,
            image: item.image,
            category: item.category,
            price: item.price,
          });
        }
      }

      setActionMessage(`Items from order ${order.orderNumber} were added to your cart.`);
    } catch (nextError) {
      setActionError(getMyOrdersErrorMessage(nextError));
    } finally {
      setReorderingOrderId(null);
    }
  };

  const sortedOrders = useMemo(() => sortOrdersNewestFirst(orders), [orders]);
  const isLoadedForActiveUid = loadedUid === uid;

  return {
    orders: isActiveSession && isLoadedForActiveUid ? sortedOrders : [],
    loading: isActiveSession ? !isLoadedForActiveUid : false,
    error: isActiveSession && errorState?.uid === uid ? errorState.message : null,
    actionError,
    actionMessage,
    cancellingOrderId,
    reorderingOrderId,
    cancelOrder,
    reorder,
    clearActionFeedback,
  };
}

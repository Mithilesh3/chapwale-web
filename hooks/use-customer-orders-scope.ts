"use client";

import { collection, query, where, type Query } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useCustomerAuth } from "./use-customer-auth";

export function useCustomerOrdersScope(): {
  customerUid: string | null;
  scopedOrdersQuery: Query | null;
} {
  const { user, isAuthenticated } = useCustomerAuth();

  if (!db || !isAuthenticated || !user) {
    return {
      customerUid: null,
      scopedOrdersQuery: null,
    };
  }

  return {
    customerUid: user.uid,
    scopedOrdersQuery: query(collection(db, "orders"), where("customerUid", "==", user.uid)),
  };
}

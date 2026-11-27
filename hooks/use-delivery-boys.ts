"use client";

import { useEffect, useState } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import { db } from "../lib/firebase";
import { type DeliveryBoyOption } from "../lib/admin/order-details";

/** Active delivery partners from the existing `deliveryBoys` collection (admin use). */
export function useDeliveryBoys(): { deliveryBoys: DeliveryBoyOption[]; loading: boolean } {
  const [deliveryBoys, setDeliveryBoys] = useState<DeliveryBoyOption[]>([]);
  const [loading, setLoading] = useState(db !== null);

  useEffect(() => {
    if (!db) {
      return;
    }

    return onSnapshot(
      collection(db, "deliveryBoys"),
      (snapshot) => {
        const text = (value: unknown) => (typeof value === "string" ? value : "");
        setDeliveryBoys(
          snapshot.docs
            .map((row) => ({ id: row.id, data: row.data() as Record<string, unknown> }))
            .filter(({ data }) => data.role === "delivery_boy" && data.active === true)
            .map(({ id, data }) => ({ uid: text(data.uid) || id, name: text(data.name) || "Delivery partner", phone: text(data.phone), email: text(data.email) }))
            .sort((left, right) => left.name.localeCompare(right.name, "en-IN"))
        );
        setLoading(false);
      },
      () => setLoading(false)
    );
  }, []);

  return { deliveryBoys, loading };
}

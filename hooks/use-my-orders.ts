"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  collection,
  documentId,
  doc,
  getDocs,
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
  reorder: (order: CustomerOrder) => Promise<{ addedItems: number; skippedItems: number }>;
  clearActionFeedback: () => void;
};

const MENU_COLLECTION = "menuItems";
const FIRESTORE_IN_QUERY_LIMIT = 30;

type MenuLookupItem = {
  id: string;
  name: string;
  image: string;
  categoryId: string;
  category: string;
  pricingModel: "single" | "half_full";
  variants: Array<{
    id: "single" | "half" | "full";
    label: string;
    price: number;
    isDefault: boolean;
  }>;
  offerPrice: number;
  gstRate: number;
  price: number;
  isAvailable: boolean;
  isDeleted: boolean;
};

function parseMenuLookupItem(id: string, data: Record<string, unknown>): MenuLookupItem {
  const isAvailable =
    typeof data.isAvailable === "boolean"
      ? data.isAvailable
      : typeof data.available === "boolean"
        ? data.available
        : typeof data.availability === "boolean"
          ? data.availability
          : true;

  const isHidden =
    typeof data.isHidden === "boolean"
      ? data.isHidden
      : typeof data.hidden === "boolean"
        ? data.hidden
        : false;

  const isActive = typeof data.active === "boolean" ? data.active : true;
  const isDeleted =
    Boolean(data.isDeleted) ||
    Boolean(data.deleted) ||
    Boolean(data.deletedAt) ||
    isHidden ||
    isActive === false;

  const priceCandidate = Number(data.discountPrice ?? data.price);
  const pricingModel = data.pricingModel === "half_full" ? "half_full" : "single";
  const variantsRaw = Array.isArray(data.variants) ? data.variants : [];
  const variants = variantsRaw
    .map((entry) => {
      if (typeof entry !== "object" || entry === null) {
        return null;
      }

      const candidate = entry as Record<string, unknown>;
      if (
        candidate.id !== "single" &&
        candidate.id !== "half" &&
        candidate.id !== "full"
      ) {
        return null;
      }

      const nextPrice = Number(candidate.price);
      if (!Number.isFinite(nextPrice) || nextPrice <= 0) {
        return null;
      }

      return {
        id: candidate.id,
        label: typeof candidate.label === "string" ? candidate.label : String(candidate.id),
        price: nextPrice,
        isDefault: Boolean(candidate.isDefault),
      };
    })
    .filter(
      (
        entry
      ): entry is { id: "single" | "half" | "full"; label: string; price: number; isDefault: boolean } =>
        entry !== null
    );

  return {
    id,
    name: typeof data.name === "string" ? data.name : "Item",
    image: typeof data.image === "string" ? data.image : "",
    categoryId: typeof data.categoryId === "string" ? data.categoryId : "",
    category: typeof data.category === "string" ? data.category : "",
    pricingModel,
    variants,
    offerPrice: Number(data.offerPrice ?? data.discountPrice ?? 0) || 0,
    gstRate: Number(data.gstRate ?? 5) || 5,
    price: Number.isFinite(priceCandidate) ? priceCandidate : 0,
    isAvailable,
    isDeleted,
  };
}

function chunkIds(ids: string[], size: number): string[][] {
  const chunks: string[][] = [];

  for (let index = 0; index < ids.length; index += size) {
    chunks.push(ids.slice(index, index + size));
  }

  return chunks;
}

export function useMyOrders(uid: string | null): UseMyOrdersResult {
  const { addItem } = useCart();
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const menuCacheRef = useRef<Map<string, MenuLookupItem>>(new Map());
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

  const reorder = async (order: CustomerOrder): Promise<{ addedItems: number; skippedItems: number }> => {
    if (reorderingOrderId) {
      return { addedItems: 0, skippedItems: 0 };
    }

    if (!db) {
      throw new Error("Firestore is not configured.");
    }

    const firestore = db;

    try {
      setActionError(null);
      setActionMessage(null);
      setReorderingOrderId(order.id);

      const ids = Array.from(
        new Set(order.items.map((item) => item.menuItemId ?? item.id).filter((id) => id.length > 0))
      );
      const menuById = new Map<string, MenuLookupItem>();
      const missingIds: string[] = [];

      for (const id of ids) {
        const cached = menuCacheRef.current.get(id);
        if (cached) {
          menuById.set(id, cached);
        } else {
          missingIds.push(id);
        }
      }

      const chunks = chunkIds(missingIds, FIRESTORE_IN_QUERY_LIMIT);
      const lookups = await Promise.all(
        chunks.map((idChunk) =>
          getDocs(query(collection(firestore, MENU_COLLECTION), where(documentId(), "in", idChunk)))
        )
      );

      for (const snapshot of lookups) {
        for (const docSnapshot of snapshot.docs) {
          const parsed = parseMenuLookupItem(docSnapshot.id, docSnapshot.data() as Record<string, unknown>);
          menuById.set(docSnapshot.id, parsed);
          menuCacheRef.current.set(docSnapshot.id, parsed);
        }
      }

      let addedItems = 0;
      let skippedItems = 0;

      for (const item of order.items) {
        const menuItem = menuById.get(item.menuItemId ?? item.id);

        if (!menuItem || !menuItem.isAvailable || menuItem.isDeleted) {
          skippedItems += 1;
          continue;
        }

        const desiredVariantId = item.variantId ?? "single";
        const matchedVariant =
          menuItem.variants.find((variant) => variant.id === desiredVariantId) ??
          menuItem.variants.find((variant) => variant.isDefault) ??
          menuItem.variants[0];

        const unitPrice =
          menuItem.offerPrice > 0
            ? menuItem.offerPrice
            : matchedVariant?.price && matchedVariant.price > 0
              ? matchedVariant.price
              : menuItem.price > 0
                ? menuItem.price
                : (item.unitPrice ?? item.price);

        for (let quantity = 0; quantity < item.quantity; quantity += 1) {
          addItem({
            id: `${menuItem.id}-${(matchedVariant?.id ?? desiredVariantId)}`,
            menuItemId: menuItem.id,
            name: menuItem.name || item.name,
            image: menuItem.image || item.image,
            categoryId: menuItem.categoryId || item.categoryId || "",
            category: menuItem.category || item.category,
            pricingModel: menuItem.pricingModel,
            variantId: matchedVariant?.id ?? desiredVariantId,
            variantLabel: matchedVariant?.label ?? item.variantLabel ?? "Single",
            gstRate: menuItem.gstRate || item.gstRate || 5,
            offerPrice: menuItem.offerPrice,
            unitPrice,
            price: unitPrice,
          });
          addedItems += 1;
        }
      }

      if (addedItems === 0) {
        throw new Error("All items from this order are unavailable right now.");
      }

      return { addedItems, skippedItems };
    } catch (nextError) {
      setActionError(getMyOrdersErrorMessage(nextError));
      return { addedItems: 0, skippedItems: 0 };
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

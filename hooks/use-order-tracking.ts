"use client";

import { useEffect, useMemo, useReducer, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "../lib/firebase";
import {
  mapTrackedOrder,
  normalizePhone,
  type CustomerTrackedOrder,
} from "../lib/order-tracking";

type RestaurantTrackingSettings = {
  supportPhone: string;
  whatsappNumber: string;
  estimatedDeliveryMinutes: number;
  estimatedPreparationMinutes: number;
};

type UseOrderTrackingValue = {
  order: CustomerTrackedOrder | null;
  loading: boolean;
  error: string | null;
  notFound: boolean;
  phoneMismatch: boolean;
  isConfigured: boolean;
  settings: RestaurantTrackingSettings;
};

type TrackingState = {
  order: CustomerTrackedOrder | null;
  loading: boolean;
  error: string | null;
  documentExists: boolean;
};

type TrackingAction =
  | {
      type: "idle";
      payload: {
        loading: boolean;
      };
    }
  | {
      type: "order";
      payload: {
        order: CustomerTrackedOrder;
      };
    }
  | {
      type: "missing";
    }
  | {
      type: "error";
      payload: {
        error: string;
      };
    };

const initialTrackingState: TrackingState = {
  order: null,
  loading: false,
  error: null,
  documentExists: false,
};

function trackingReducer(state: TrackingState, action: TrackingAction): TrackingState {
  if (action.type === "idle") {
    return {
      order: null,
      loading: action.payload.loading,
      error: null,
      documentExists: false,
    };
  }

  if (action.type === "order") {
    return {
      order: action.payload.order,
      loading: false,
      error: null,
      documentExists: true,
    };
  }

  if (action.type === "missing") {
    return {
      order: null,
      loading: false,
      error: null,
      documentExists: false,
    };
  }

  return {
    order: null,
    loading: false,
    error: action.payload.error,
    documentExists: false,
  };
}

const DEFAULT_ESTIMATED_DELIVERY_MINUTES = 40;
const DEFAULT_ESTIMATED_PREPARATION_MINUTES = 20;

function readPositiveMinutes(value: unknown, fallback: number): number {
  const parsed = typeof value === "number" ? value : typeof value === "string" ? Number(value) : Number.NaN;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function useOrderTracking(
  orderNumber: string,
  customerPhoneFilter?: string,
  searchNonce = 0
): UseOrderTrackingValue {
  const normalizedOrderNumber = useMemo(() => orderNumber.trim().toUpperCase(), [orderNumber]);
  const normalizedFilter = useMemo(() => normalizePhone(customerPhoneFilter ?? ""), [customerPhoneFilter]);
  const hasOrderNumber = normalizedOrderNumber.length > 0;
  const isConfigured = db !== null;
  const [trackingState, dispatch] = useReducer(trackingReducer, {
    ...initialTrackingState,
    loading: Boolean(isConfigured && hasOrderNumber),
  });
  const [settings, setSettings] = useState<RestaurantTrackingSettings>({
    supportPhone: "",
    whatsappNumber: "",
    estimatedDeliveryMinutes: DEFAULT_ESTIMATED_DELIVERY_MINUTES,
    estimatedPreparationMinutes: DEFAULT_ESTIMATED_PREPARATION_MINUTES,
  });

  useEffect(() => {
    if (!isConfigured || !db) {
      return;
    }

    const settingsRef = doc(db, "settings", "restaurant");
    const unsubscribeSettings = onSnapshot(settingsRef, (snapshot) => {
      const data = snapshot.data() as Record<string, unknown> | undefined;
      const general =
        data && typeof data.general === "object" && data.general !== null
          ? (data.general as Record<string, unknown>)
          : null;
      const orderSettings =
        data && typeof data.orderSettings === "object" && data.orderSettings !== null
          ? (data.orderSettings as Record<string, unknown>)
          : null;

      setSettings({
        supportPhone: typeof general?.supportPhone === "string" ? general.supportPhone : "",
        whatsappNumber: typeof general?.whatsappNumber === "string" ? general.whatsappNumber : "",
        estimatedDeliveryMinutes: readPositiveMinutes(
          orderSettings?.estimatedDeliveryTime ?? data?.estimatedDeliveryTime,
          DEFAULT_ESTIMATED_DELIVERY_MINUTES
        ),
        estimatedPreparationMinutes: readPositiveMinutes(
          orderSettings?.estimatedPreparationTime ?? data?.estimatedPreparationTime,
          DEFAULT_ESTIMATED_PREPARATION_MINUTES
        ),
      });
    });

    return unsubscribeSettings;
  }, [isConfigured]);

  useEffect(() => {
    if (!isConfigured || !db) {
      dispatch({
        type: "idle",
        payload: {
          loading: false,
        },
      });
      return;
    }

    if (!normalizedOrderNumber) {
      dispatch({
        type: "idle",
        payload: {
          loading: false,
        },
      });
      return;
    }

    dispatch({
      type: "idle",
      payload: {
        loading: true,
      },
    });

    const orderRef = doc(db, "orders", normalizedOrderNumber);

    const unsubscribe = onSnapshot(
      orderRef,
      (snapshot) => {
        if (!snapshot.exists()) {
          dispatch({ type: "missing" });
          return;
        }

        const mapped = mapTrackedOrder(snapshot.id, snapshot.data() as Record<string, unknown>);
        dispatch({
          type: "order",
          payload: {
            order: mapped,
          },
        });
      },
      () => {
        dispatch({
          type: "error",
          payload: {
            error: "Unable to track this order right now.",
          },
        });
      }
    );

    return unsubscribe;
  }, [hasOrderNumber, isConfigured, normalizedOrderNumber, searchNonce]);

  const phoneMismatch = useMemo(() => {
    if (!trackingState.order || !normalizedFilter) {
      return false;
    }

    return normalizePhone(trackingState.order.phone) !== normalizedFilter;
  }, [normalizedFilter, trackingState.order]);

  const notFound =
    !hasOrderNumber ||
    (!trackingState.loading && !trackingState.documentExists && !trackingState.error);

  return {
    order: trackingState.order,
    loading: trackingState.loading,
    error: trackingState.error,
    notFound,
    phoneMismatch,
    isConfigured,
    settings,
  };
}

"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { db } from "../lib/firebase";
import { useCustomerAuth } from "./use-customer-auth";
import {
  deleteNotification,
  getNotifications,
  markAllRead,
  markAsRead,
  type CustomerNotification,
} from "../lib/notifications";

type NotificationToastState = {
  id: string;
  message: string;
};

type UseNotificationsValue = {
  notifications: CustomerNotification[];
  unreadCount: number;
  loading: boolean;
  error: string | null;
  isConfigured: boolean;
  toast: NotificationToastState | null;
  clearToast: () => void;
  markNotificationRead: (id: string) => Promise<void>;
  markNotificationsRead: () => Promise<void>;
  removeNotification: (id: string) => Promise<void>;
};

export function useNotifications(): UseNotificationsValue {
  const { user, isAuthenticated } = useCustomerAuth();
  const isConfigured = db !== null;
  const hasActiveSession = Boolean(db && isAuthenticated && user?.uid);
  const [notifications, setNotifications] = useState<CustomerNotification[]>([]);
  const [loading, setLoading] = useState(isConfigured);
  const [runtimeError, setRuntimeError] = useState<string | null>(null);
  const [toast, setToast] = useState<NotificationToastState | null>(null);
  const knownIdsRef = useRef<Set<string>>(new Set());
  const initializedRef = useRef(false);

  useEffect(() => {
    if (!db || !isAuthenticated || !user?.uid) {
      return;
    }

    initializedRef.current = false;
    knownIdsRef.current = new Set();

    const unsubscribe = getNotifications(
      db,
      user.uid,
      (nextNotifications) => {
        if (!initializedRef.current) {
          initializedRef.current = true;
          knownIdsRef.current = new Set(nextNotifications.map((entry) => entry.id));
        } else {
          for (const notification of nextNotifications) {
            const isNew = !knownIdsRef.current.has(notification.id);
            if (isNew) {
              knownIdsRef.current.add(notification.id);
              if (!notification.read) {
                setToast({
                  id: notification.id,
                  message: notification.message,
                });
              }
            }
          }
        }

        setNotifications(nextNotifications);
        setRuntimeError(null);
        setLoading(false);
      },
      () => {
        setRuntimeError("Unable to load notifications right now.");
        setLoading(false);
      }
    );

    return unsubscribe;
  }, [isAuthenticated, user?.uid]);

  const visibleNotifications = useMemo(
    () => (hasActiveSession ? notifications : []),
    [hasActiveSession, notifications]
  );

  const unreadCount = useMemo(
    () => visibleNotifications.filter((entry) => !entry.read).length,
    [visibleNotifications]
  );

  const markNotificationRead = useCallback(async (id: string) => {
    if (!db) {
      throw new Error("Firestore is not configured.");
    }

    await markAsRead(db, id);
  }, []);

  const markNotificationsRead = useCallback(async () => {
    if (!db) {
      throw new Error("Firestore is not configured.");
    }

    const unreadIds = notifications
      .filter((entry) => !entry.read)
      .map((entry) => entry.id);

    await markAllRead(db, unreadIds);
  }, [notifications]);

  const removeNotification = useCallback(async (id: string) => {
    if (!db) {
      throw new Error("Firestore is not configured.");
    }

    await deleteNotification(db, id);
  }, []);

  const error = useMemo(() => {
    if (!isConfigured) {
      return "Firestore is not configured.";
    }

    if (!hasActiveSession) {
      return null;
    }

    return runtimeError;
  }, [hasActiveSession, isConfigured, runtimeError]);

  return {
    notifications: visibleNotifications,
    unreadCount,
    loading: hasActiveSession ? loading : false,
    error,
    isConfigured,
    toast,
    clearToast: () => setToast(null),
    markNotificationRead,
    markNotificationsRead,
    removeNotification,
  };
}

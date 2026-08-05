"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  writeBatch,
  type DocumentData,
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import { db } from "../lib/firebase";

export type AdminNotificationType = "new_order" | "status_update" | "general";

export type AdminNotification = {
  id: string;
  type: AdminNotificationType;
  title: string;
  message: string;
  orderId: string;
  orderNumber: string;
  orderStatus: string;
  customerName: string;
  grandTotal: number;
  isRead: boolean;
  createdAt: Date | null;
  readAt: Date | null;
};

type BrowserPermission = NotificationPermission | "unsupported";

type UseAdminNotificationsValue = {
  notifications: AdminNotification[];
  unreadCount: number;
  loading: boolean;
  error: string | null;
  isConfigured: boolean;
  browserPermission: BrowserPermission;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  requestBrowserPermission: () => Promise<BrowserPermission>;
};

function parseDate(value: unknown): Date | null {
  if (value instanceof Timestamp) {
    return value.toDate();
  }

  if (value instanceof Date) {
    return value;
  }

  return null;
}

function parseNumber(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function parseType(value: unknown): AdminNotificationType {
  if (value === "new_order" || value === "status_update" || value === "general") {
    return value;
  }

  return "general";
}

function mapNotification(snapshot: QueryDocumentSnapshot<DocumentData>): AdminNotification {
  const data = snapshot.data();

  return {
    id: snapshot.id,
    type: parseType(data.type),
    title: typeof data.title === "string" ? data.title : "Notification",
    message: typeof data.message === "string" ? data.message : "",
    orderId: typeof data.orderId === "string" ? data.orderId : "",
    orderNumber: typeof data.orderNumber === "string" ? data.orderNumber : "",
    orderStatus: typeof data.orderStatus === "string" ? data.orderStatus : "",
    customerName: typeof data.customerName === "string" ? data.customerName : "",
    grandTotal: parseNumber(data.grandTotal),
    isRead: Boolean(data.isRead),
    createdAt: parseDate(data.createdAt),
    readAt: parseDate(data.readAt),
  };
}

function canUseBrowserNotification(): boolean {
  return typeof window !== "undefined" && typeof Notification !== "undefined";
}

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === "undefined") {
    return null;
  }

  const maybeWindow = window as typeof window & {
    webkitAudioContext?: typeof AudioContext;
  };

  return maybeWindow.AudioContext ?? maybeWindow.webkitAudioContext ?? null;
}

function playNotificationSound() {
  const AudioContextConstructor = getAudioContextConstructor();
  if (!AudioContextConstructor) {
    return;
  }

  const context = new AudioContextConstructor();
  const oscillator = context.createOscillator();
  const gainNode = context.createGain();

  oscillator.type = "triangle";
  oscillator.frequency.setValueAtTime(880, context.currentTime);
  oscillator.frequency.exponentialRampToValueAtTime(660, context.currentTime + 0.18);

  gainNode.gain.setValueAtTime(0.0001, context.currentTime);
  gainNode.gain.exponentialRampToValueAtTime(0.13, context.currentTime + 0.02);
  gainNode.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.2);

  oscillator.connect(gainNode);
  gainNode.connect(context.destination);

  oscillator.start();
  oscillator.stop(context.currentTime + 0.22);
  void context.close();
}

function showBrowserNotifications(notifications: AdminNotification[]) {
  if (!canUseBrowserNotification() || Notification.permission !== "granted") {
    return;
  }

  notifications.slice(0, 2).forEach((notification) => {
    const browserNotification = new Notification(notification.title, {
      body: notification.message,
      tag: notification.id,
      silent: true,
    });

    window.setTimeout(() => browserNotification.close(), 6000);
  });
}

export function useAdminNotifications(): UseAdminNotificationsValue {
  const isConfigured = db !== null;
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [loading, setLoading] = useState(isConfigured);
  const [runtimeError, setRuntimeError] = useState<string | null>(null);
  const [browserPermission, setBrowserPermission] = useState<BrowserPermission>(() => {
    if (!canUseBrowserNotification()) {
      return "unsupported";
    }

    return Notification.permission;
  });
  const initializedRef = useRef(false);
  const knownIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!db) {
      return;
    }

    const notificationsQuery = query(
      collection(db, "adminNotifications"),
      orderBy("createdAt", "desc"),
      limit(20)
    );

    const unsubscribe = onSnapshot(
      notificationsQuery,
      (snapshot) => {
        const nextNotifications = snapshot.docs.map(mapNotification);

        if (!initializedRef.current) {
          nextNotifications.forEach((item) => knownIdsRef.current.add(item.id));
          initializedRef.current = true;
        } else {
          const newUnread = nextNotifications.filter(
            (item) => !knownIdsRef.current.has(item.id) && !item.isRead
          );

          nextNotifications.forEach((item) => knownIdsRef.current.add(item.id));

          if (newUnread.length > 0) {
            playNotificationSound();
            showBrowserNotifications(newUnread);
          }
        }

        setNotifications(nextNotifications);
        setRuntimeError(null);
        setLoading(false);
      },
      () => {
        setRuntimeError("Unable to load notifications.");
        setLoading(false);
      }
    );

    return unsubscribe;
  }, []);

  const unreadCount = useMemo(
    () => notifications.filter((item) => !item.isRead).length,
    [notifications]
  );

  const error = useMemo(() => {
    if (!isConfigured) {
      return "Firestore is not configured.";
    }

    return runtimeError;
  }, [isConfigured, runtimeError]);

  const requestBrowserPermission = useCallback(async (): Promise<BrowserPermission> => {
    if (!canUseBrowserNotification()) {
      setBrowserPermission("unsupported");
      return "unsupported";
    }

    const permission = await Notification.requestPermission();
    setBrowserPermission(permission);
    return permission;
  }, []);

  const markAsRead = useCallback(async (id: string) => {
    if (!db) {
      throw new Error("Firestore is not configured.");
    }

    const firestore = db;

    const target = notifications.find((item) => item.id === id);
    if (!target || target.isRead) {
      return;
    }

    await updateDoc(doc(firestore, "adminNotifications", id), {
      isRead: true,
      readAt: serverTimestamp(),
    });
  }, [notifications]);

  const markAllAsRead = useCallback(async () => {
    if (!db) {
      throw new Error("Firestore is not configured.");
    }

    const firestore = db;

    const unread = notifications.filter((item) => !item.isRead);
    if (unread.length === 0) {
      return;
    }

    const batch = writeBatch(firestore);
    unread.forEach((item) => {
      batch.update(doc(firestore, "adminNotifications", item.id), {
        isRead: true,
        readAt: serverTimestamp(),
      });
    });

    await batch.commit();
  }, [notifications]);

  return {
    notifications,
    unreadCount,
    loading,
    error,
    isConfigured,
    browserPermission,
    markAsRead,
    markAllAsRead,
    requestBrowserPermission,
  };
}

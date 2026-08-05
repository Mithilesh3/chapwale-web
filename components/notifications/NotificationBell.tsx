"use client";

import { useEffect, useState } from "react";
import { useCustomerAuth } from "../../hooks/use-customer-auth";
import { useNotifications } from "../../hooks/use-notifications";
import NotificationBadge from "./NotificationBadge";
import NotificationDrawer from "./NotificationDrawer";
import NotificationToast from "./NotificationToast";

export default function NotificationBell() {
  const { isAuthenticated } = useCustomerAuth();
  const [open, setOpen] = useState(false);
  const {
    notifications,
    unreadCount,
    loading,
    error,
    toast,
    clearToast,
    markNotificationRead,
    markNotificationsRead,
    removeNotification,
  } = useNotifications();

  useEffect(() => {
    if (!toast) {
      return;
    }

    const timeout = window.setTimeout(() => {
      clearToast();
    }, 3500);

    return () => {
      window.clearTimeout(timeout);
    };
  }, [clearToast, toast]);

  if (!isAuthenticated) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        aria-label="Open notifications"
        onClick={() => setOpen(true)}
        className="inline-flex h-11 min-w-11 items-center justify-center gap-1 rounded-full border border-white/20 bg-white/5 px-2 text-sm font-semibold text-white transition hover:bg-white/10"
      >
        <span aria-hidden="true">🔔</span>
        <NotificationBadge count={unreadCount} />
      </button>

      <NotificationDrawer
        open={open}
        loading={loading}
        error={error}
        notifications={notifications}
        unreadCount={unreadCount}
        onClose={() => setOpen(false)}
        onRead={markNotificationRead}
        onDelete={removeNotification}
        onMarkAllRead={markNotificationsRead}
      />

      {toast ? <NotificationToast message={toast.message} onClose={clearToast} /> : null}
    </>
  );
}

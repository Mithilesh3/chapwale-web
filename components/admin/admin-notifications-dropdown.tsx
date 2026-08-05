"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Bell } from "lucide-react";
import { useAdminNotifications } from "../../hooks/use-admin-notifications";

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatTime(date: Date | null): string {
  if (!date) {
    return "Now";
  }

  const diffMs = Date.now() - date.getTime();
  const diffMinutes = Math.floor(diffMs / 60000);

  if (diffMinutes < 1) {
    return "Just now";
  }

  if (diffMinutes < 60) {
    return `${diffMinutes}m ago`;
  }

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) {
    return `${diffHours}h ago`;
  }

  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export default function AdminNotificationsDropdown() {
  const {
    notifications,
    unreadCount,
    loading,
    error,
    browserPermission,
    markAsRead,
    markAllAsRead,
    requestBrowserPermission,
  } = useAdminNotifications();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    const onDocumentClick = (event: MouseEvent) => {
      if (!rootRef.current) {
        return;
      }

      const target = event.target;
      if (target instanceof Node && !rootRef.current.contains(target)) {
        setOpen(false);
      }
    };

    const onEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", onDocumentClick);
    document.addEventListener("keydown", onEscape);

    return () => {
      document.removeEventListener("mousedown", onDocumentClick);
      document.removeEventListener("keydown", onEscape);
    };
  }, [open]);

  const permissionLabel = useMemo(() => {
    if (browserPermission === "unsupported") {
      return "Browser alerts unavailable";
    }

    if (browserPermission === "granted") {
      return "Browser alerts enabled";
    }

    if (browserPermission === "denied") {
      return "Browser alerts blocked";
    }

    return "Enable browser alerts";
  }, [browserPermission]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white transition hover:border-[#FF6B00]"
        aria-label="Open notifications"
      >
        <Bell className="h-5 w-5" />
        {unreadCount > 0 ? (
          <span className="absolute -right-1 -top-1 inline-flex min-w-5 items-center justify-center rounded-full bg-[#FF6B00] px-1.5 text-[10px] font-semibold text-white">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="absolute right-0 top-12 z-50 w-[min(92vw,380px)] overflow-hidden rounded-2xl border border-white/10 bg-[#111111] shadow-[0_24px_50px_rgba(0,0,0,0.5)]">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-white">Notifications</p>
              <p className="text-xs text-white/60">Unread: {unreadCount}</p>
            </div>
            <button
              type="button"
              onClick={() => void markAllAsRead()}
              className="text-xs font-semibold text-[#FFB07A] transition hover:text-[#FF6B00]"
            >
              Mark all read
            </button>
          </div>

          <div className="border-b border-white/10 px-4 py-2">
            {browserPermission === "default" ? (
              <button
                type="button"
                onClick={() => void requestBrowserPermission()}
                className="text-xs font-semibold text-[#FFB07A] transition hover:text-[#FF6B00]"
              >
                {permissionLabel}
              </button>
            ) : (
              <p className="text-xs text-white/60">{permissionLabel}</p>
            )}
          </div>

          <div className="max-h-[420px] overflow-y-auto">
            {loading ? (
              <p className="px-4 py-5 text-sm text-white/65">Loading notifications...</p>
            ) : null}

            {error ? <p className="px-4 py-5 text-sm text-red-200">{error}</p> : null}

            {!loading && !error && notifications.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-white/60">No notifications yet.</p>
            ) : null}

            {!loading && !error
              ? notifications.map((notification) => (
                  <div
                    key={notification.id}
                    className={`border-b border-white/10 px-4 py-3 transition ${
                      notification.isRead ? "bg-transparent" : "bg-[#FF6B00]/8"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white">{notification.title}</p>
                        <p className="mt-1 text-xs text-white/70">{notification.message}</p>
                        {notification.orderNumber ? (
                          <p className="mt-1 text-xs text-white/60">
                            {notification.orderNumber}
                            {notification.grandTotal > 0 ? ` • ${formatCurrency(notification.grandTotal)}` : ""}
                          </p>
                        ) : null}
                      </div>
                      <p className="shrink-0 text-[11px] text-white/55">{formatTime(notification.createdAt)}</p>
                    </div>

                    <div className="mt-2 flex items-center justify-between gap-3">
                      {notification.orderNumber ? (
                        <Link
                          href="/admin/orders"
                          onClick={() => {
                            void markAsRead(notification.id);
                            setOpen(false);
                          }}
                          className="text-xs font-semibold text-[#FFB07A] transition hover:text-[#FF6B00]"
                        >
                          View order
                        </Link>
                      ) : <span />}

                      {!notification.isRead ? (
                        <button
                          type="button"
                          onClick={() => void markAsRead(notification.id)}
                          className="text-xs font-semibold text-[#FFB07A] transition hover:text-[#FF6B00]"
                        >
                          Mark read
                        </button>
                      ) : null}
                    </div>
                  </div>
                ))
              : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

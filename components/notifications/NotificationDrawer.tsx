"use client";

import { useEffect } from "react";
import { type CustomerNotification } from "../../lib/notifications";
import EmptyNotifications from "./EmptyNotifications";
import NotificationCard from "./NotificationCard";

type NotificationDrawerProps = {
  open: boolean;
  loading: boolean;
  error: string | null;
  notifications: CustomerNotification[];
  unreadCount: number;
  onClose: () => void;
  onRead: (id: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onMarkAllRead: () => Promise<void>;
};

export default function NotificationDrawer({
  open,
  loading,
  error,
  notifications,
  unreadCount,
  onClose,
  onRead,
  onDelete,
  onMarkAllRead,
}: NotificationDrawerProps) {
  useEffect(() => {
    if (!open) {
      return;
    }

    const onEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onEscape);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onEscape);
    };
  }, [onClose, open]);

  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-[160]">
      <button
        type="button"
        aria-label="Close notifications"
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={onClose}
      />

      <section
        role="dialog"
        aria-modal="true"
        aria-label="Notifications"
        className="absolute bottom-0 left-0 right-0 max-h-[82vh] rounded-t-3xl border border-white/10 bg-[#0f0f0f] p-4 shadow-[0_-16px_38px_rgba(0,0,0,0.5)] md:bottom-auto md:left-auto md:right-0 md:top-0 md:h-full md:w-full md:max-w-md md:max-h-none md:rounded-none md:rounded-l-2xl md:border-l"
      >
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-white/10 pb-3">
          <div>
            <p className="text-base font-semibold text-white">Notifications</p>
            <p className="text-xs text-white/60">Unread: {unreadCount}</p>
          </div>

          <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
            <button
              type="button"
              onClick={() => {
                void onMarkAllRead();
              }}
              disabled={unreadCount === 0}
              className="min-h-10 rounded-lg border border-white/20 px-3 py-1.5 text-xs font-semibold text-white transition hover:border-[#FF6B00] disabled:cursor-not-allowed disabled:opacity-60"
            >
              Mark All Read
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-10 rounded-lg border border-white/20 px-3 py-1.5 text-xs font-semibold text-white transition hover:border-[#FF6B00]"
            >
              Close
            </button>
          </div>
        </div>

        <div className="mt-4 space-y-3 overflow-y-auto pb-3 md:h-[calc(100%-64px)]">
          {loading ? <p className="text-sm text-white/70">Loading notifications...</p> : null}
          {error ? (
            <p className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-100">
              {error}
            </p>
          ) : null}

          {!loading && !error && notifications.length === 0 ? <EmptyNotifications /> : null}

          {!loading && !error
            ? notifications.map((notification) => (
                <NotificationCard
                  key={notification.id}
                  notification={notification}
                  onRead={onRead}
                  onDelete={onDelete}
                />
              ))
            : null}
        </div>
      </section>
    </div>
  );
}

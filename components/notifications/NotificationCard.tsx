import { formatNotificationTime, type CustomerNotification } from "../../lib/notifications";

type NotificationCardProps = {
  notification: CustomerNotification;
  onRead: (id: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
};

export default function NotificationCard({
  notification,
  onRead,
  onDelete,
}: NotificationCardProps) {
  return (
    <article
      className={`rounded-xl border p-3 transition ${
        notification.read
          ? "border-white/10 bg-white/[0.02]"
          : "border-[#FF6B00]/40 bg-[#FF6B00]/10"
      }`}
    >
      <button
        type="button"
        onClick={() => {
          void onRead(notification.id);
        }}
        className="w-full text-left"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-white">{notification.title}</p>
            <p className="mt-1 text-sm text-white/75">{notification.message}</p>
          </div>
          {!notification.read ? (
            <span className="mt-1 inline-flex h-2.5 w-2.5 rounded-full bg-[#FF6B00]" aria-hidden="true" />
          ) : null}
        </div>
      </button>

      <div className="mt-3 flex items-center justify-between gap-3">
        <p className="text-xs text-white/55">{formatNotificationTime(notification.createdAt)}</p>
        <button
          type="button"
          onClick={() => {
            void onDelete(notification.id);
          }}
          className="rounded-md border border-white/20 px-2 py-1 text-xs font-semibold text-white/85 transition hover:border-red-300 hover:text-red-200"
        >
          Delete
        </button>
      </div>
    </article>
  );
}

type NotificationToastProps = {
  message: string;
  onClose: () => void;
  offsetPx?: number;
};

export default function NotificationToast({ message, onClose, offsetPx = 20 }: NotificationToastProps) {
  return (
    <div className="pointer-events-none fixed right-5 z-[170] max-w-sm" style={{ bottom: `${offsetPx}px` }}>
      <div
        className="pointer-events-auto rounded-2xl border border-[#FF6B00]/45 bg-[#FF6B00]/12 px-4 py-3 text-sm text-white shadow-[0_16px_34px_rgba(0,0,0,0.45)]"
        role="status"
        aria-live="polite"
      >
        <div className="flex items-start gap-3">
          <span className="text-base" aria-hidden="true">
            🍽️
          </span>
          <p className="flex-1">{message}</p>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-white/20 px-2 py-0.5 text-xs text-white/85 transition hover:border-white/40"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

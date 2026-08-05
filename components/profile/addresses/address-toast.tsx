type AddressToastProps = {
  message: string;
  kind: "success" | "error";
  onClose: () => void;
};

export default function AddressToast({ message, kind, onClose }: AddressToastProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-4 right-4 z-[70] max-w-sm rounded-2xl border px-4 py-3 text-sm shadow-[0_14px_26px_rgba(0,0,0,0.38)] backdrop-blur ${
        kind === "success"
          ? "border-emerald-300/40 bg-emerald-500/15 text-emerald-100"
          : "border-rose-300/40 bg-rose-500/15 text-rose-100"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <p>{message}</p>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-white/20 px-2 py-0.5 text-xs text-white/85 transition hover:border-white/40"
        >
          Close
        </button>
      </div>
    </div>
  );
}

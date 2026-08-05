"use client";

import { useEffect } from "react";

type AddressDeleteDialogProps = {
  open: boolean;
  deleting: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
};

export default function AddressDeleteDialog({
  open,
  deleting,
  onClose,
  onConfirm,
}: AddressDeleteDialogProps) {
  useEffect(() => {
    if (!open) {
      return;
    }

    const onEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !deleting) {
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
  }, [deleting, onClose, open]);

  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-[130] flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close delete confirmation dialog"
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={onClose}
        disabled={deleting}
      />
      <div role="dialog" aria-modal="true" aria-label="Delete address confirmation" className="relative z-10 w-full max-w-md rounded-2xl border border-white/10 bg-[#121212] p-5 shadow-[0_18px_40px_rgba(0,0,0,0.45)]">
        <h2 className="text-lg font-semibold text-white">Delete Address?</h2>
        <p className="mt-2 text-sm text-white/70">This action cannot be undone.</p>

        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              void onConfirm();
            }}
            disabled={deleting}
            className="inline-flex h-10 items-center justify-center rounded-xl border border-rose-300/40 px-4 text-sm font-semibold text-rose-100 transition hover:border-rose-200 disabled:opacity-60"
          >
            {deleting ? "Deleting..." : "Delete"}
          </button>
          <button
            type="button"
            onClick={onClose}
            disabled={deleting}
            className="inline-flex h-10 items-center justify-center rounded-xl border border-white/20 px-4 text-sm font-semibold text-white transition hover:border-[#FF6B00] disabled:opacity-60"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

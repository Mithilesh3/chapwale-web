"use client";

import { useEffect, useId, useRef, useState } from "react";

type ConfirmDialogProps = {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  tone?: "danger" | "primary";
  /** Show an optional free-text reason field (e.g. why an order is rejected). */
  reasonLabel?: string;
  /** Placeholder for the reason box (who will see it). */
  reasonPlaceholder?: string;
  busy?: boolean;
  onConfirm: (reason: string) => void;
  onCancel: () => void;
};

export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  tone = "primary",
  reasonLabel,
  reasonPlaceholder = "Optional — shown to the customer",
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const titleId = useId();
  const messageId = useId();
  const [reason, setReason] = useState("");
  const cancelButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    // Safer default: focus "Go back", not the destructive action.
    cancelButtonRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) {
        onCancel();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [busy, onCancel, open]);

  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-[120] flex items-end justify-center bg-black/70 p-4 backdrop-blur-sm sm:items-center">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={messageId}
        className="w-full max-w-md rounded-2xl border border-white/10 bg-[#161616] p-5 shadow-[0_24px_60px_rgba(0,0,0,0.6)]"
      >
        <h2 id={titleId} className="text-lg font-semibold text-white">
          {title}
        </h2>
        <p id={messageId} className="mt-2 text-sm leading-relaxed text-white/70">
          {message}
        </p>

        {reasonLabel ? (
          <label className="mt-4 block space-y-1.5">
            <span className="text-xs font-semibold uppercase tracking-[0.12em] text-white/55">{reasonLabel}</span>
            <textarea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              maxLength={300}
              rows={2}
              placeholder={reasonPlaceholder}
              className="w-full rounded-xl border border-white/15 bg-[#0f0f0f] px-3 py-2 text-sm text-white outline-none placeholder:text-white/35 focus:border-[#FF6B00]"
            />
          </label>
        ) : null}

        <div className="mt-5 grid grid-cols-2 gap-2">
          <button
            ref={cancelButtonRef}
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="inline-flex h-11 items-center justify-center rounded-xl border border-white/20 px-4 text-sm font-semibold text-white transition hover:border-white/40 disabled:opacity-60"
          >
            Go back
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => onConfirm(reason)}
            className={`inline-flex h-11 items-center justify-center rounded-xl px-4 text-sm font-semibold text-white transition disabled:opacity-60 ${
              tone === "danger"
                ? "bg-red-600 hover:bg-red-500"
                : "bg-gradient-to-r from-[#FF6B00] to-[#E53935] hover:brightness-110"
            }`}
          >
            {busy ? "Please wait…" : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

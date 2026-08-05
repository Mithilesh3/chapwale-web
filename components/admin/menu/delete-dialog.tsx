"use client";

type DeleteDialogProps = {
  open: boolean;
  itemName: string;
  isDeleting: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
};

export default function DeleteDialog({
  open,
  itemName,
  isDeleting,
  onClose,
  onConfirm,
}: DeleteDialogProps) {
  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#121212] p-5 shadow-[0_24px_70px_rgba(0,0,0,0.45)]">
        <h3 className="text-lg font-semibold text-white">Delete Menu Item</h3>
        <p className="mt-2 text-sm text-white/70">
          Are you sure you want to remove {itemName}? This will soft delete the item.
        </p>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/20 px-3 py-2 text-sm font-semibold text-white transition hover:border-white/35"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isDeleting}
            onClick={() => void onConfirm()}
            className="rounded-lg border border-red-400/60 bg-red-500/20 px-3 py-2 text-sm font-semibold text-red-100 transition hover:bg-red-500/30 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isDeleting ? "Deleting..." : "Delete"}
          </button>
        </div>
      </div>
    </div>
  );
}
